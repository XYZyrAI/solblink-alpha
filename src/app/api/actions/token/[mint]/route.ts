import { NextRequest, NextResponse } from 'next/server';
import {
  CoinGeckoAnalystClient,
  CoinGeckoApiError,
} from '@/lib/coingecko-analyst';
import { buildActionPayload, FALLBACK_BLINK_ICON } from '@/lib/blink-payload';
import { isValidSolanaAddress, WRAPPED_SOL_MINT } from '@/lib/solana-onchain';

export const dynamic = 'force-dynamic';

const ACTIONS_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
  'Access-Control-Expose-Headers': 'X-Action-Version, X-Blockchain-Ids',
  'X-Action-Version': '2.1.3',
  'X-Blockchain-Ids': 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
};

const FALLBACK_ICON = FALLBACK_BLINK_ICON;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTIONS_CORS_HEADERS });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { error: 'Invalid Solana token mint address.' },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  const client = new CoinGeckoAnalystClient();
  try {
    const [multi, info] = await Promise.all([
      client.getSolanaTokensMulti([mint]),
      client.getSolanaTokenInfo(mint).catch(() => null),
    ]);

    const token = multi[0];
    if (!token && !info) {
      return NextResponse.json(
        { error: 'Token not found on CoinGecko Solana Onchain index.' },
        { status: 404, headers: ACTIONS_CORS_HEADERS }
      );
    }

    const payload = buildActionPayload({
      mint,
      symbol: token?.symbol ?? info?.symbol ?? 'TOKEN',
      name: token?.name ?? info?.name ?? mint,
      icon: token?.image_url ?? info?.image_url ?? FALLBACK_ICON,
      priceUsd: Number(token?.price_usd ?? 0),
      reserveUsd: Number(token?.total_reserve_in_usd ?? 0),
      fdvUsd: token?.fdv_usd ? Number(token.fdv_usd) : null,
      volume24hUsd: Number(token?.volume_usd?.h24 ?? 0),
      gtScore: info?.gt_score ?? null,
    });

    return NextResponse.json(payload, { headers: ACTIONS_CORS_HEADERS });
  } catch (error) {
    if (error instanceof CoinGeckoApiError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status, headers: ACTIONS_CORS_HEADERS }
      );
    }
    return NextResponse.json(
      { error: 'Failed to build Solana Blink metadata.' },
      { status: 500, headers: ACTIONS_CORS_HEADERS }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json(
      { error: 'Invalid Solana token mint address.' },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  try {
    const body = (await request.json()) as { account?: string };
    const account = (body.account ?? '').trim();
    if (!isValidSolanaAddress(account)) {
      return NextResponse.json(
        { error: 'Invalid Solana account public key in request body.' },
        { status: 400, headers: ACTIONS_CORS_HEADERS }
      );
    }

    const { searchParams } = new URL(request.url);
    const amountSol = Number(searchParams.get('amount') ?? '0.1');
    if (!Number.isFinite(amountSol) || amountSol <= 0 || amountSol > 100) {
      return NextResponse.json(
        { error: 'SOL amount must be between 0.001 and 100.' },
        { status: 400, headers: ACTIONS_CORS_HEADERS }
      );
    }

    const lamports = Math.round(amountSol * 1_000_000_000);
    const jupApiKey = (process.env.JUPITER_API_KEY ?? '').trim();
    const jupBase = jupApiKey
      ? 'https://api.jup.ag/swap/v1'
      : 'https://lite-api.jup.ag/swap/v1';
    const jupHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(jupApiKey ? { 'x-api-key': jupApiKey } : {}),
    };

    // 1. Fetch live Jupiter Swap V1 quote
    const quoteUrl = `${jupBase}/quote?inputMint=${WRAPPED_SOL_MINT}&outputMint=${encodeURIComponent(mint)}&amount=${lamports}&slippageBps=150`;
    const quoteRes = await fetch(quoteUrl, {
      headers: jupApiKey ? { 'x-api-key': jupApiKey } : undefined,
      cache: 'no-store',
    });
    if (!quoteRes.ok) {
      const txt = await quoteRes.text().catch(() => '');
      return NextResponse.json(
        { error: `Jupiter quote unavailable for this mint (${quoteRes.status}): ${txt.slice(0, 120)}` },
        { status: 502, headers: ACTIONS_CORS_HEADERS }
      );
    }
    const quoteResponse = await quoteRes.json();

    // 2. Request serialized swap transaction from Jupiter Swap V1
    const swapRes = await fetch(`${jupBase}/swap`, {
      method: 'POST',
      headers: jupHeaders,
      body: JSON.stringify({
        quoteResponse,
        userPublicKey: account,
        wrapAndUnwrapSol: true,
        dynamicComputeUnitLimit: true,
      }),
      cache: 'no-store',
    });

    if (!swapRes.ok) {
      const txt = await swapRes.text().catch(() => '');
      return NextResponse.json(
        { error: `Jupiter swap builder failed (${swapRes.status}): ${txt.slice(0, 120)}` },
        { status: 502, headers: ACTIONS_CORS_HEADERS }
      );
    }

    const swapJson = (await swapRes.json()) as { swapTransaction?: string };
    if (!swapJson.swapTransaction) {
      return NextResponse.json(
        { error: 'Jupiter did not return a serialized swap transaction.' },
        { status: 502, headers: ACTIONS_CORS_HEADERS }
      );
    }

    return NextResponse.json(
      {
        type: 'transaction',
        transaction: swapJson.swapTransaction,
        message: `Swapping ${amountSol} SOL into ${mint.slice(0, 6)}... via Jupiter`,
      },
      { headers: ACTIONS_CORS_HEADERS }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to prepare Solana Blink transaction.',
      },
      { status: 500, headers: ACTIONS_CORS_HEADERS }
    );
  }
}
