# SolBlink Alpha

**Turn any long-tail Solana token into a risk-aware, one-click swap Blink enriched by live CoinGecko Analyst API liquidity & GT Score telemetry and executed via Jupiter Swap V1.**

Built for the **Consumer Apps** track of the **Long Tail: CoinGecko x Superteam Solana Hackathon**.

---

## Why SolBlink Alpha?

Long-tail Solana tokens move fast across social feeds, group chats, and X/Twitter—but standard swap links drop users into blind trades without liquidity depth, FDV dilution context, or trust signals. **SolBlink Alpha** turns any SPL token mint into a spec-compliant **Solana Action / Blink** (`X-Action-Version: 2.1.3`) whose metadata card embeds live CoinGecko Analyst API risk telemetry right above the buy buttons, while compiling ready-to-sign **Jupiter Swap V1** transactions on click.

---

## Architecture & Spec Compliance

### 1. Solana Actions / Blinks Spec (`2.1.3`)

- **`GET /actions.json` & `OPTIONS /actions.json`** (`src/app/actions.json/route.ts`)
  - Publishes action discovery rules mapping `/token/*` → `/api/actions/token/*` and `/api/actions/**` → `/api/actions/**`.
  - Sets full Solana Actions CORS & spec headers:
    - `Access-Control-Allow-Origin: *`
    - `Access-Control-Allow-Methods: GET, POST, PUT, OPTIONS`
    - `Access-Control-Allow-Headers: Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids`
    - `Access-Control-Expose-Headers: X-Action-Version, X-Blockchain-Ids`
    - `X-Action-Version: 2.1.3`
    - `X-Blockchain-Ids: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp` (Solana Mainnet-Beta)

- **`GET /api/actions/token/[mint]`** (`src/app/api/actions/token/[mint]/route.ts`)
  - Validates the base58 SPL mint address (`isValidSolanaAddress`).
  - Queries the CoinGecko Analyst API concurrently via `CoinGeckoAnalystClient`:
    - `GET /onchain/networks/solana/tokens/multi/{mint}` (`getSolanaTokensMulti`) for USD price, `total_reserve_in_usd`, `fdv_usd`, 24h volume, symbol, name, and image.
    - `GET /onchain/networks/solana/tokens/{mint}/info` (`getSolanaTokenInfo`) for GeckoTerminal `gt_score` and metadata fallbacks.
  - Builds a spec-compliant `type: "action"` JSON payload (`buildActionPayload`) with inline liquidity tiering:
    - `⚠️ Thin Liquidity (<$25K)` when `reserveUsd < 25,000`
    - `🟡 Mid-Tail Liquidity` when `$25,000 ≤ reserveUsd < $100,000`
    - `🟢 Deep Liquidity` when `reserveUsd ≥ $100,000`
  - Formats description with `Pool Liq`, `FDV`, `24h Vol`, and `GT Score X/100` (or `GT Pending`).
  - Exposes three `type: "transaction"` action links:
    1. `Buy 0.1 SOL of {SYMBOL}` → `/api/actions/token/{mint}?amount=0.1`
    2. `Buy 0.5 SOL of {SYMBOL}` → `/api/actions/token/{mint}?amount=0.5`
    3. `Buy {SYMBOL}` → `/api/actions/token/{mint}?amount={amount}` with parameterized numeric input (`name: "amount"`, `min: 0.001`, `required: true`).

- **`POST /api/actions/token/[mint]?amount=...`** (`src/app/api/actions/token/[mint]/route.ts`)
  - Accepts `{ "account": "<base58_user_pubkey>" }` and validates both `mint` and `account`.
  - Validates `amount` in SOL (`> 0` and `<= 100`, defaulting to `0.1` SOL) and converts to lamports (`Math.round(amountSol * 1_000_000_000)`).
  - Builds a serialized swap transaction via **Jupiter Swap V1** (see below) and returns:
    ```json
    {
      "type": "transaction",
      "transaction": "<base64-serialized-jupiter-tx>",
      "message": "Swapping 0.1 SOL into ... via Jupiter"
    }
    ```

### 2. CoinGecko Analyst API Enrichment

All CoinGecko calls run server-side in `src/lib/coingecko-analyst.ts` (never exposed to `NEXT_PUBLIC_*` client variables) with in-memory TTL caching and 429 retry handling:

| Route / Helper | CoinGecko Endpoint | Purpose |
| --- | --- | --- |
| `GET /api/health` | `GET /key` | Verifies API key, plan tier, rate limit, and remaining monthly credits for the live header pill. |
| `GET /api/blinks/trending` | `GET /onchain/networks/solana/trending_pools` (`duration=1h`, `include=base_token,quote_token,dex`) | Streams top 16 trending Solana pools and scores each with `computePoolSignal()` (`0–100` Pulse Score, risk tier, Liq/FDV, Vol/Liq, 1h/24h buy pressure). |
| `GET /api/actions/token/[mint]` | `GET /onchain/networks/solana/tokens/multi/{mint}` + `GET /onchain/networks/solana/tokens/{mint}/info` | Enriches every shareable Blink card with real-time price, pool reserve, FDV, 24h volume, and GT Score. |

Supports both `COINGECKO_API_TIER=pro` (`https://pro-api.coingecko.com/api/v3` via `x-cg-pro-api-key`) and `COINGECKO_API_TIER=demo` (`https://api.coingecko.com/api/v3` via `x-cg-demo-api-key`).

### 3. Jupiter Swap V1 Transaction Builder

When a user triggers any preset or custom SOL button in `BlinkStudio` or an external Blink client (`dial.to`), `POST /api/actions/token/[mint]` performs a two-step **Jupiter Swap V1** flow (using `https://lite-api.jup.ag/swap/v1` by default, and automatically upgrading to `https://api.jup.ag/swap/v1` with `x-api-key` when `JUPITER_API_KEY` is set):
1. **Quote**: `GET https://lite-api.jup.ag/swap/v1/quote` (or `https://api.jup.ag/swap/v1/quote` with `JUPITER_API_KEY`) with `inputMint=So11111111111111111111111111111111111111112` (Wrapped SOL), `outputMint={mint}`, `amount={lamports}`, and `slippageBps=150` (1.5% slippage tolerance suited for long-tail pools).
2. **Swap Builder**: `POST https://lite-api.jup.ag/swap/v1/swap` (or `https://api.jup.ag/swap/v1/swap`) with `{ quoteResponse, userPublicKey: account, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true }`.
3. Returns the Base64-encoded `swapTransaction` ready for wallet signing—and in `BlinkStudio.tsx`, even if no browser wallet is connected, testing a button builds a live Jupiter transaction preview using a fallback public key so judges can verify end-to-end execution immediately.

---

## 60-Second Setup (Port 3003)

### Prerequisites
- **Node.js 22+** (required for `node --experimental-strip-types --test` in `npm test`)
- A **CoinGecko Analyst (Pro)** or Demo API key

### Steps

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local`:
   ```env
   COINGECKO_API_KEY=CG-YOUR-ANALYST-API-KEY-HERE
   COINGECKO_API_TIER=pro
   SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
   # Optional: upgrades Jupiter Swap V1 to https://api.jup.ag/swap/v1 with x-api-key
   # JUPITER_API_KEY=
   ```

3. **Run the Blink Studio on port `3003`**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3003](http://localhost:3003).

4. **Verify Solana Actions endpoints locally**
   - Action discovery: [http://localhost:3003/actions.json](http://localhost:3003/actions.json)
   - Sample Blink metadata (`JUP`): [http://localhost:3003/api/actions/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN](http://localhost:3003/api/actions/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN)
   - Health & credit telemetry: [http://localhost:3003/api/health](http://localhost:3003/api/health)

---

## Testing & Verification

Run the unit test suite (uses Node.js built-in test runner with TypeScript type stripping):

```bash
npm test
```

What `tests/blink.test.ts` verifies:
- `buildActionPayload` (`src/lib/blink-payload.ts`) emits a valid Solana Action v2 payload (`type: "action"`).
- Thin-liquidity warning (`Thin Liquidity`) triggers accurately for pools below `$25,000` reserve.
- CoinGecko `GT Score` formatting (`GT Score 78/100`) and all three transaction action links (`0.1 SOL`, `0.5 SOL`, and parameterized `{amount}`) are present.

Production build check (Next.js `15.5.7`, patched against CVE-2025-66478 for Vercel deployment):
```bash
npm run build && npm run start
```
(Serves on port `3003`.)
