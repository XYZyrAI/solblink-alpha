import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { CoinGeckoAnalystClient } from '@/lib/coingecko-analyst';
import { formatCompactUsd } from '@/lib/risk-scoring';
import { isValidSolanaAddress } from '@/lib/solana-onchain';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  let symbol = 'TOKEN';
  let name = isValidSolanaAddress(mint) ? `${mint.slice(0, 6)}...${mint.slice(-4)}` : 'Solana Asset';
  let priceText = '$0.00';
  let liqText = '—';
  let fdvText = '—';
  let volText = '—';
  let gtText = 'Pending';
  let holderText = '—';
  let riskLabel = 'MODERATE LIQUIDITY';
  let riskColor = '#38bdf8';

  if (isValidSolanaAddress(mint)) {
    const client = new CoinGeckoAnalystClient();
    if (client.isConfigured()) {
      const [multi, info, holders] = await Promise.all([
        client.getSolanaTokensMulti([mint]).catch(() => []),
        client.getSolanaTokenInfo(mint).catch(() => null),
        client.getSolanaTopHolders(mint).catch(() => null),
      ]);
      const tok = multi[0];
      const reserve = Number(tok?.total_reserve_in_usd ?? 0);
      symbol = (tok?.symbol ?? info?.symbol ?? 'TOKEN').toUpperCase();
      name = tok?.name ?? info?.name ?? name;
      priceText = formatCompactUsd(Number(tok?.price_usd ?? 0));
      liqText = formatCompactUsd(reserve);
      fdvText = formatCompactUsd(tok?.fdv_usd ? Number(tok.fdv_usd) : null);
      volText = formatCompactUsd(Number(tok?.volume_usd?.h24 ?? 0));
      gtText = info?.gt_score != null ? `${info.gt_score.toFixed(0)} / 100` : 'Pending';
      holderText = holders ? `${holders.top10HoldersPct}%` : '—';

      if (reserve >= 250_000) {
        riskLabel = 'DEEP LIQUIDITY';
        riskColor = '#14F195';
      } else if (reserve >= 25_000) {
        riskLabel = 'MID-TAIL POOL';
        riskColor = '#38bdf8';
      } else {
        riskLabel = 'THIN LIQUIDITY RISK';
        riskColor = '#fb7185';
      }
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '600px',
          height: '600px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '44px',
          backgroundColor: '#060910',
          backgroundImage:
            'radial-gradient(circle at 10% 10%, rgba(153,69,255,0.28), transparent 45%), radial-gradient(circle at 90% 15%, rgba(20,241,149,0.22), transparent 45%)',
          color: '#f8fafc',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top Badge Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '20px',
              fontWeight: 800,
              color: '#8DC63F',
            }}
          >
            <span>SOLBLINK ALPHA</span>
            <span style={{ color: '#64748b', fontSize: '16px', fontWeight: 600 }}>
              × CoinGecko Analyst
            </span>
          </div>
          <div
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              border: `2px solid ${riskColor}`,
              color: riskColor,
              fontSize: '15px',
              fontWeight: 800,
            }}
          >
            {riskLabel}
          </div>
        </div>

        {/* Center Hero Token + Price */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '54px', fontWeight: 900, letterSpacing: '-1px' }}>
            ${symbol}
          </div>
          <div style={{ fontSize: '22px', color: '#94a3b8' }}>
            {name.slice(0, 34)}
          </div>
          <div
            style={{
              marginTop: '12px',
              fontSize: '46px',
              fontWeight: 800,
              color: '#14F195',
            }}
          >
            {priceText}
          </div>
        </div>

        {/* Metrics 2x2 Grid */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '14px',
          }}
        >
          {[
            { label: 'POOL LIQUIDITY', val: liqText },
            { label: '24H VOLUME', val: volText },
            { label: 'GT TRUST SCORE', val: gtText },
            { label: 'TOP-10 HOLDERS', val: holderText },
            { label: 'FULLY DILUTED', val: fdvText },
            { label: 'ROUTER', val: 'Jupiter Swap V1' },
          ].map((m) => (
            <div
              key={m.label}
              style={{
                width: '160px',
                padding: '14px 16px',
                borderRadius: '16px',
                backgroundColor: '#0d1320',
                border: '1px solid #1f2b42',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700 }}>
                {m.label}
              </span>
              <span style={{ fontSize: '20px', color: '#ffffff', fontWeight: 800 }}>
                {m.val}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      width: 600,
      height: 600,
    }
  );
}
