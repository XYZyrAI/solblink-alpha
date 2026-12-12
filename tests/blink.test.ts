import assert from 'node:assert/strict';
import test from 'node:test';
import { buildActionPayload } from '../src/lib/blink-payload.ts';

test('buildActionPayload formats valid Solana Action v2 payload with thin-liquidity and holder info', () => {
  const payload = buildActionPayload({
    mint: 'So11111111111111111111111111111111111111112',
    symbol: 'TAIL',
    name: 'Tail Token',
    icon: 'https://solblink-alpha.vercel.app/api/og/So11111111111111111111111111111111111111112',
    priceUsd: 0.015,
    reserveUsd: 12_000,
    fdvUsd: 350_000,
    volume24hUsd: 45_000,
    gtScore: 78.4,
    top10HoldersPct: 34.2,
  });

  assert.equal(payload.type, 'action');
  assert.ok(payload.title.includes('TAIL'));
  assert.ok(payload.description.includes('Thin Liquidity'));
  assert.ok(payload.description.includes('GT Score 78/100'));
  assert.ok(payload.description.includes('Top-10 Hold 34.2%'));
  assert.equal(payload.links.actions.length, 3);
  assert.equal(
    payload.links.actions[0].href,
    '/api/actions/token/So11111111111111111111111111111111111111112?amount=0.1'
  );
});
