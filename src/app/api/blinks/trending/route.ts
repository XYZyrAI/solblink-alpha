import { NextRequest, NextResponse } from 'next/server';
import {
  CoinGeckoAnalystClient,
  CoinGeckoApiError,
} from '@/lib/coingecko-analyst';
import { computePoolSignal } from '@/lib/risk-scoring';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();

  const client = new CoinGeckoAnalystClient();
  try {
    const pools = q
      ? await client.searchSolanaPools(q, 1)
      : await client.getSolanaTrendingPools('1h', 1);
    const enriched = pools.slice(0, 18).map((pool) => ({
      ...pool,
      signal: computePoolSignal(pool),
    }));
    return NextResponse.json({
      query: q || null,
      fetchedAt: new Date().toISOString(),
      pools: enriched,
    });
  } catch (error) {
    if (error instanceof CoinGeckoApiError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: 'Failed to load trending Solana Blink targets.' },
      { status: 500 }
    );
  }
}
