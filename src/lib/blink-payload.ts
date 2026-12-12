import { formatCompactUsd } from './risk-scoring.ts';

export const FALLBACK_BLINK_ICON =
  'https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/So11111111111111111111111111111111111111112/logo.png';

export function buildActionPayload(params: {
  mint: string;
  symbol: string;
  name: string;
  icon: string;
  priceUsd: number;
  reserveUsd: number;
  fdvUsd: number | null;
  volume24hUsd: number;
  gtScore: number | null;
  top10HoldersPct?: number | null;
}) {
  const riskNote =
    params.reserveUsd < 25_000
      ? '⚠️ Thin Liquidity (<$25K)'
      : params.reserveUsd < 100_000
        ? '🟡 Mid-Tail Liquidity'
        : '🟢 Deep Liquidity';

  const gtText =
    params.gtScore !== null ? `GT Score ${params.gtScore.toFixed(0)}/100` : 'GT Pending';

  const holderText =
    params.top10HoldersPct != null
      ? ` · Top-10 Hold ${params.top10HoldersPct}%`
      : '';

  return {
    type: 'action',
    icon: params.icon || FALLBACK_BLINK_ICON,
    title: `${params.symbol} (${params.name}) — ${formatCompactUsd(params.priceUsd)}`,
    description: `${riskNote} · Pool Liq: ${formatCompactUsd(params.reserveUsd)} · FDV: ${formatCompactUsd(params.fdvUsd)} · 24h Vol: ${formatCompactUsd(params.volume24hUsd)} · ${gtText}${holderText}. Powered by CoinGecko Analyst API.`,
    label: `Swap SOL → ${params.symbol}`,
    links: {
      actions: [
        {
          type: 'transaction',
          label: `Buy 0.1 SOL of ${params.symbol}`,
          href: `/api/actions/token/${params.mint}?amount=0.1`,
        },
        {
          type: 'transaction',
          label: `Buy 0.5 SOL of ${params.symbol}`,
          href: `/api/actions/token/${params.mint}?amount=0.5`,
        },
        {
          type: 'transaction',
          label: `Buy ${params.symbol}`,
          href: `/api/actions/token/${params.mint}?amount={amount}`,
          parameters: [
            {
              name: 'amount',
              label: 'SOL amount (e.g. 0.25)',
              required: true,
              type: 'number',
              min: 0.001,
            },
          ],
        },
      ],
    },
  };
}
