import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { CoinGeckoAnalystClient } from '@/lib/coingecko-analyst';
import { formatCompactUsd } from '@/lib/risk-scoring';
import { isValidSolanaAddress } from '@/lib/solana-onchain';

export const runtime = 'edge';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  let symbol = 'TOKEN';
  let name = isValidSolanaAddress(mint)
    ? `${mint.slice(0, 6)}...${mint.slice(-4)}`
    : 'Solana Asset';
  let priceText = '$0.00';
  let liqText = 'N/A';
  let fdvText = 'N/A';
  let volText = 'N/A';
  let gtText = 'Pending';
  let holderText = 'N/A';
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
      gtText =
        info?.gt_score != null ? `${info.gt_score.toFixed(0)} / 100` : 'Pending';
      holderText = holders ? `${holders.top10HoldersPct}%` : 'N/A';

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

  const metrics = [
    { label: 'POOL LIQUIDITY', val: liqText },
    { label: '24H VOLUME', val: volText },
    { label: 'GT TRUST SCORE', val: gtText },
    { label: 'TOP-10 HOLDERS', val: holderText },
    { label: 'FULLY DILUTED', val: fdvText },
    { label: 'ROUTER', val: 'Jupiter V1' },
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: '600px',
          height: '600px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '42px',
          background: 'linear-gradient(135deg, #0f172a 0%, #060910 55%, #071f1a 100%)',
          color: '#f8fafc',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: '20px',
              fontWeight: 700,
              color: '#8DC63F',
            }}
          >
            {`SOLBLINK ALPHA x CoinGecko Pro`}
          </div>
          <div
            style={{
              display: 'flex',
              padding: '6px 14px',
              borderRadius: '24px',
              border: `2px solid ${riskColor}`,
              color: riskColor,
              fontSize: '14px',
              fontWeight: 700,
            }}
          >
            {riskLabel}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              fontSize: '54px',
              fontWeight: 700,
              color: '#ffffff',
            }}
          >
            {`$${symbol}`}
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: '22px',
              color: '#94a3b8',
              marginTop: '6px',
            }}
          >
            {name.slice(0, 32)}
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: '14px',
              fontSize: '44px',
              fontWeight: 700,
              color: '#14F195',
            }}
          >
            {priceText}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          {metrics.map((m) => (
            <div
              key={m.label}
              style={{
                width: '164px',
                marginBottom: '12px',
                padding: '12px 14px',
                borderRadius: '14px',
                backgroundColor: '#0d1320',
                border: '1px solid #1f2b42',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', fontSize: '11px', color: '#94a3b8' }}>
                {m.label}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: '19px',
                  color: '#ffffff',
                  fontWeight: 700,
                  marginTop: '4px',
                }}
              >
                {m.val}
              </div>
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
