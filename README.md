# SolBlink Alpha

**Turn any long-tail Solana token into a risk-aware, one-click swap Blink enriched by live CoinGecko Analyst API liquidity, GT Trust Score, and Top-10 Holder telemetry, executed via Jupiter Swap V1.**

- **Live Demo:** [https://solblink-alpha.vercel.app](https://solblink-alpha.vercel.app)
- **Blink Inspector (`dial.to`):** [Inspect Live JUP Blink on dial.to](https://dial.to/?action=solana-action%3Ahttps%3A%2F%2Fsolblink-alpha.vercel.app%2Fapi%2Factions%2Ftoken%2FJUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN)
- **GitHub Repository:** [https://github.com/XYZyrAI/solblink-alpha](https://github.com/XYZyrAI/solblink-alpha)

Built for the **Consumer Apps** track of the **Long Tail: CoinGecko x Superteam Solana Hackathon**.

---

## Why SolBlink Alpha?

Long-tail Solana tokens move fast across social feeds, group chats, and X/Twitter—but standard swap links drop users into blind trades without liquidity depth, FDV dilution context, holder concentration, or preflight verification. **SolBlink Alpha** turns any SPL token mint into a spec-compliant **Solana Action / Blink** (`X-Action-Version: 2.1.3`) with a dynamically generated **Edge CoinGecko Risk Scorecard Banner**, dedicated shareable **OpenGraph `/token/[mint]`** pages, **Live Solana Mainnet RPC VM Simulation**, and native **Phantom/Solflare `VersionedTransaction`** signing.

---

## Key Upgrades & Architecture

### 1. Dynamic Edge-Generated Risk Scorecard Banner (`/api/og/[mint]`)
- **`GET /api/og/[mint]`** (`src/app/api/og/[mint]/route.tsx`)
  - Uses `next/og` (`ImageResponse`, `600×600`) to render a real-time CoinGecko Analyst Risk Scorecard image for every Blink icon (`icon` in `GET /api/actions/token/[mint]`) and social preview card.
  - Concurrently fetches `getSolanaTokensMulti`, `getSolanaTokenInfo`, and `getSolanaTopHolders` to embed `$SYMBOL`, live USD price, risk badge (`DEEP LIQUIDITY` ≥ `$250K`, `MID-TAIL POOL` ≥ `$25K`, or `THIN LIQUIDITY RISK` < `$25K`), **Pool Liquidity**, **24h Volume**, **GT Trust Score**, **Top-10 Holders %**, **FDV**, and **Router (`Jupiter Swap V1`)**.

### 2. Dedicated Shareable OpenGraph Blink Pages (`/token/[mint]`)
- **`/token/[mint]`** (`src/app/token/[mint]/page.tsx`)
  - Server-rendered shareable Blink landing page with dynamic `generateMetadata` (`openGraph.images` and `twitter.card: summary_large_image` pointing directly to `/api/og/[mint]`) and full `<BlinkStudio initialMint={mint} />` interactivity.
  - Mapped in `/actions.json` (`/token/*` → `/api/actions/token/*`) and one-click shareable via **Share /token Page** in `BlinkStudio.tsx`.

### 3. Ticker Search & Long-Tail Discovery (`GET /api/blinks/trending`)
- **`GET /api/blinks/trending`** (`src/app/api/blinks/trending/route.ts`)
  - Streams top 1h trending Solana pools (`getSolanaTrendingPools('1h', 1)`) or runs live ticker/pool search (`GET /api/blinks/trending?q=...` → `searchSolanaPools` via CoinGecko `/onchain/search/pools`), scoring up to 18 pools with `computePoolSignal()` (`0–100` Pulse Score).
  - `BlinkStudio.tsx` supports both ticker/name search (`BONK`, `POPCAT`, `WIF`) and direct base58 SPL mint pasting.

### 4. Solana Actions / Blinks Spec (`2.1.3`)
- **`GET /actions.json` & `OPTIONS /actions.json`** (`src/app/actions.json/route.ts`)
  - Publishes action discovery rules mapping `/token/*` → `/api/actions/token/*` and `/api/actions/**` → `/api/actions/**`.
  - Sets full Solana Actions CORS & spec headers (`X-Action-Version: 2.1.3`, `X-Blockchain-Ids: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`).
- **`GET /api/actions/token/[mint]`** (`src/app/api/actions/token/[mint]/route.ts`)
  - Validates the base58 SPL mint (`isValidSolanaAddress`) and concurrently queries CoinGecko Analyst API:
    - `GET /onchain/networks/solana/tokens/multi/{mint}` (`getSolanaTokensMulti`)
    - `GET /onchain/networks/solana/tokens/{mint}/info` (`getSolanaTokenInfo`)
    - `GET /onchain/networks/solana/tokens/{mint}/top_holders` (`getSolanaTopHolders`)
  - Emits a spec-compliant `type: "action"` payload (`buildActionPayload`) with dynamic `/api/og/[mint]` icon, liquidity tiering (`⚠️ Thin Liquidity (<$25K)`, `🟡 Mid-Tail Liquidity`, `🟢 Deep Liquidity`), Pool Liq, FDV, 24h Vol, `GT Score`, `Top-10 Hold %`, and three `type: "transaction"` links (`0.1 SOL`, `0.5 SOL`, and parameterized `{amount}`).
- **`POST /api/actions/token/[mint]?amount=...`** (`src/app/api/actions/token/[mint]/route.ts`)
  - Validates `mint`, `account`, and `amount` (`0.001–100 SOL`), compiles a serialized **Jupiter Swap V1** transaction (`https://lite-api.jup.ag/swap/v1` default, or `https://api.jup.ag/swap/v1` with `x-api-key` when `JUPITER_API_KEY` is set; `slippageBps=150`, `wrapAndUnwrapSol: true`, `dynamicComputeUnitLimit: true`), and returns `{ type: "transaction", transaction, message }`.

### 5. Live Solana Mainnet RPC VM Simulation & Native Wallet Signing
- **`POST /api/simulate`** (`src/app/api/simulate/route.ts` + `simulateBase64Transaction` in `src/lib/solana-onchain.ts`)
  - Immediately simulates every built Base64 `VersionedTransaction` against Solana Mainnet RPC (`simulateTransaction` with `encoding: 'base64'`, `sigVerify: false`, `replaceRecentBlockhash: true`, `commitment: 'processed'`), returning execution status (`PASS` / `PREFLIGHT CHECKED`), **Compute Units (`unitsConsumed`)**, and the latest **VM logs** in `BlinkStudio.tsx`—even without a connected wallet (using a liquid SOL reference account for preflight preview).
- **Phantom / Solflare `VersionedTransaction` Signing** (`src/components/BlinkStudio.tsx`)
  - Deserializes the Base64 payload via `@solana/web3.js` `VersionedTransaction.deserialize(bytes)` and invokes `provider.signAndSendTransaction(versionedTx)` on Phantom, Solflare, or injected Solana wallets, surfacing a direct **Solscan** link (`https://solscan.io/tx/<signature>`) upon broadcast.

### 6. CoinGecko Analyst API Endpoints

All CoinGecko calls run server-side in `src/lib/coingecko-analyst.ts` (never exposed to `NEXT_PUBLIC_*` client variables) with in-memory TTL caching and 429 retry handling:

| Route / Helper | CoinGecko Endpoint | Purpose |
| --- | --- | --- |
| `GET /api/health` | `GET /key` | Verifies API key, plan tier, rate limit, and remaining monthly credits for the live header pill. |
| `GET /api/blinks/trending` | `GET /onchain/networks/solana/trending_pools` & `GET /onchain/search/pools` | Streams top 1h trending Solana pools or searches Solana pools by ticker/name, scored with `computePoolSignal()`. |
| `GET /api/actions/token/[mint]` & `GET /api/og/[mint]` | `GET /onchain/networks/solana/tokens/multi/{mint}` + `/tokens/{mint}/info` + `/tokens/{mint}/top_holders` | Enriches every Blink card and dynamic OG Risk Scorecard image with price, reserve, FDV, 24h volume, GT Score, and Top-10 Holder concentration. |

Supports both `COINGECKO_API_TIER=pro` (`https://pro-api.coingecko.com/api/v3` via `x-cg-pro-api-key`) and `COINGECKO_API_TIER=demo` (`https://api.coingecko.com/api/v3` via `x-cg-demo-api-key`).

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

4. **Verify Solana Actions & Scorecard endpoints locally**
   - Action discovery: [http://localhost:3003/actions.json](http://localhost:3003/actions.json)
   - Sample Blink metadata (`JUP`): [http://localhost:3003/api/actions/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN](http://localhost:3003/api/actions/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN)
   - Dynamic Risk Scorecard image (`JUP`): [http://localhost:3003/api/og/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN](http://localhost:3003/api/og/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN)
   - Shareable Blink page (`JUP`): [http://localhost:3003/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN](http://localhost:3003/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN)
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
- CoinGecko `GT Score` (`GT Score 78/100`), `Top-10 Hold 34.2%`, and all three transaction action links (`0.1 SOL`, `0.5 SOL`, and parameterized `{amount}`) are present.

Production build check (Next.js `^15.5.9`):
```bash
npm run build && npm run start
```
(Serves on port `3003`.)
