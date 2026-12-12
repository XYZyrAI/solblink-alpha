# SolBlink Alpha — Hackathon Submission Notes

**Track:** Consumer Apps — Long Tail: CoinGecko x Superteam Solana Hackathon  
**Project:** SolBlink Alpha (`solblink-alpha`)  
**Live Demo:** [https://solblink-alpha.vercel.app](https://solblink-alpha.vercel.app)  
**Blink Inspector (`dial.to`):** [https://dial.to/?action=solana-action%3Ahttps%3A%2F%2Fsolblink-alpha.vercel.app%2Fapi%2Factions%2Ftoken%2FJUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN](https://dial.to/?action=solana-action%3Ahttps%3A%2F%2Fsolblink-alpha.vercel.app%2Fapi%2Factions%2Ftoken%2FJUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN)  
**GitHub Repository:** [https://github.com/XYZyrAI/solblink-alpha](https://github.com/XYZyrAI/solblink-alpha)  
**One-Line Pitch:** Turn any long-tail Solana token into a risk-aware, one-click swap Blink featuring a dynamic Edge CoinGecko Risk Scorecard banner, Live Solana Mainnet RPC VM simulation, and native Phantom/Solflare `VersionedTransaction` execution via Jupiter Swap V1.

---

## Superteam Earn Form Answers

### 1. Project Name
`SolBlink Alpha`

### 2. Track
`Consumer Apps`

### 3. Short Description / Tagline (1–2 sentences)
`SolBlink Alpha turns any Solana SPL token into a shareable, risk-aware Solana Action (Blink) with a dynamic Edge-generated CoinGecko Risk Scorecard banner (/api/og/[mint]) and shareable OpenGraph page (/token/[mint]). Every Blink surfaces live CoinGecko Analyst liquidity depth, FDV, GT Trust Score, and Top-10 Holder concentration before compiling, simulating on Solana Mainnet RPC, and signing a Jupiter Swap V1 VersionedTransaction.`

### 4. Problem Statement
Long-tail Solana trading happens socially—in Telegram chats, Discord alpha channels, and X/Twitter feeds—yet traders who click swap links or paste contract addresses into DEX UIs are forced to context-switch and often trade blind into ultra-thin pools, concentrated holder traps, or failing transactions. Standard Blinks execute transactions, but they rarely carry live risk intelligence on the Action card itself or preflight-verify execution onchain.

### 5. Solution & How It Works
`SolBlink Alpha` bridges live CoinGecko Onchain intelligence with the Solana Actions (`v2.1.3`) Blink standard:
1. **Ticker Search & Trending Discovery (`GET /api/blinks/trending`)**: Streams the top 1h trending Solana pools (`/onchain/networks/solana/trending_pools`) or searches any Solana ticker/pool via `/onchain/search/pools` (`?q=...`), computing a deterministic `0–100` `pulseScore` (`computePoolSignal`) from reserve depth, Liq/FDV ratio, 24h/1h buy pressure, and Vol/Liq turnover.
2. **Dynamic Edge Risk Scorecard Banner (`GET /api/og/[mint]`)**: Generates a `600×600` PNG card via `next/og` (`ImageResponse`) displaying `$SYMBOL`, live price, risk tier badge (`DEEP LIQUIDITY`, `MID-TAIL POOL`, `THIN LIQUIDITY RISK`), Pool Liquidity, 24h Volume, GT Trust Score, Top-10 Holders %, FDV, and Jupiter Swap V1 router—serving as both the Blink `icon` and social OpenGraph image.
3. **Shareable OpenGraph Blink Pages (`/token/[mint]`) & Spec Compliance (`GET /api/actions/token/[mint]`)**: Dedicated `/token/[mint]` route with dynamic `generateMetadata` (`openGraph.images` + `twitter.card: summary_large_image`) and spec-compliant Solana Actions v2.1.3 endpoints (`/actions.json` + CORS + `X-Action-Version: 2.1.3`). Concurrently queries `tokens/multi/{mint}`, `tokens/{mint}/info`, and `tokens/{mint}/top_holders` to populate inline risk tiers, `GT Score`, `Top-10 Hold %`, and `0.1 SOL` / `0.5 SOL` / custom `{amount}` actions.
4. **Jupiter Swap V1 Builder, Mainnet RPC VM Simulation & Native Wallet Signing (`POST /api/actions/token/[mint]` + `POST /api/simulate`)**: Builds a serialized Jupiter Swap V1 transaction (`https://lite-api.jup.ag/swap/v1` default; `https://api.jup.ag/swap/v1` with `x-api-key` when `JUPITER_API_KEY` is set; `slippageBps=150`), runs `simulateTransaction` against Solana Mainnet RPC (`sigVerify: false`, `replaceRecentBlockhash: true`) to display real **Compute Units (`unitsConsumed`)** and **VM logs**, and enables direct Phantom/Solflare signing via `@solana/web3.js` `VersionedTransaction.deserialize()` + `signAndSendTransaction()` with a Solscan confirmation link.

### 6. How CoinGecko Analyst API Is Used
- `GET /key` (`/api/health`) — Verifies the CoinGecko Pro/Analyst API key and displays live plan & remaining monthly credits in the UI header.
- `GET /onchain/networks/solana/trending_pools` & `GET /onchain/search/pools` (`/api/blinks/trending`) — Discovers trending long-tail Solana pools and powers ticker/name search (`?q=...`) with `base_token`, `quote_token`, and `dex` relationships.
- `GET /onchain/networks/solana/tokens/multi/{addresses}` (`/api/actions/token/[mint]` & `/api/og/[mint]`) — Fetches real-time USD price, pool reserve liquidity, FDV, and 24h volume for any SPL mint.
- `GET /onchain/networks/solana/tokens/{address}/info` (`/api/actions/token/[mint]` & `/api/og/[mint]`) — Pulls GeckoTerminal `gt_score` and canonical token metadata for the Blink card and Edge scorecard.
- `GET /onchain/networks/solana/tokens/{address}/top_holders` (`/api/actions/token/[mint]` & `/api/og/[mint]`) — Surfaces `top10HoldersPct` concentration directly inside the Blink description and generated Scorecard banner.

### 7. Tech Stack
- **Framework:** Next.js `^15.5.9` (App Router + `next/og` `ImageResponse`), React `^19.3.1`, TypeScript `5.7.3`, Tailwind CSS `3.4.17`
- **Data & Intelligence:** CoinGecko Analyst (Pro) API (`/api/v3/onchain/networks/solana/...`), deterministic risk scoring (`src/lib/risk-scoring.ts`)
- **Solana Execution:** `@solana/web3.js` `^1.98.0` (`VersionedTransaction`), Solana Actions / Blinks spec (`X-Action-Version: 2.1.3`, CAIP-2 `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`), Solana Mainnet RPC `simulateTransaction` (`/api/simulate`), Jupiter Swap V1 APIs (`https://lite-api.jup.ag/swap/v1` default; `https://api.jup.ag/swap/v1` with `x-api-key` when `JUPITER_API_KEY` is set), Phantom/Solflare `signAndSendTransaction`
- **Testing:** Node.js built-in test runner (`node --experimental-strip-types --test tests/*.test.ts`)

### 8. Setup & Local Testing Instructions for Judges
1. Run `npm install` inside `entry-3-solblink-alpha`.
2. Copy `.env.example` to `.env.local` and set `COINGECKO_API_KEY` (with `COINGECKO_API_TIER=pro`).
3. Run `npm test` to verify Action payload, GT Score, Top-10 Holder formatting, and thin-liquidity warning generation.
4. Run `npm run dev` and open `http://localhost:3003` (or test the live deployment at `https://solblink-alpha.vercel.app`—works even without connecting a wallet; clicking any Buy button builds a Jupiter Swap V1 transaction and runs live Solana Mainnet RPC VM simulation).

---

## Timed Demo Video Script (2m 45s)

**Target Runtime:** `02:45` (165 seconds)  
**Resolution / Setup:** 1080p browser recording at `https://solblink-alpha.vercel.app` (or `http://localhost:3003`), plus a second browser tab ready for `/actions.json`, `/token/[mint]`, and `dial.to`.

| Timestamp | Section | Visuals / On-Screen Action | Spoken Script |
| --- | --- | --- | --- |
| **0:00 – 0:20** | **Hook & Problem** | Show `https://solblink-alpha.vercel.app` (`SolBlink Alpha` studio). Point to the CoinGecko Pro live credits badge in the top-right header. | *"Hey everyone—long-tail Solana tokens live and die in social feeds, but clicking a typical swap link sends traders in blind with zero context on liquidity depth, holder concentration, or transaction safety. Meet SolBlink Alpha: a consumer-ready Blink studio powered by CoinGecko Analyst API, Jupiter Swap V1, and live Solana Mainnet RPC simulation."* |
| **0:20 – 0:50** | **Ticker Search & Trending Discovery** | Type `BONK` or `WIF` into **Search Token Ticker or Paste SPL Mint** and click **Find**, then click a trending long-tail pool from **Solana Long-Tail Blink Targets**. | *"On the left, traders can search any Solana ticker via `/api/blinks/trending?q=...` or browse live 1-hour trending pools scored by our Pulse engine. Clicking any target immediately generates a full Solana Action card and Edge Risk Scorecard on the right."* |
| **0:50 – 1:25** | **Dynamic `/api/og/[mint]` Scorecard & `/token/[mint]` Sharing** | Point to the `600×600` Edge-generated **CoinGecko Risk Scorecard** image inside the Blink card (`DEEP LIQUIDITY` / `THIN LIQUIDITY RISK`, Pool Liq, 24h Vol, GT Trust Score, Top-10 Holders %, FDV). Click **Share /token Page** and **Inspect on dial.to**. | *"Every Blink icon is dynamically rendered at the edge via `/api/og/[mint]` using `next/og`, pulling live price, Pool Liquidity, GT Trust Score, and Top-10 Holder percentage directly from CoinGecko Analyst. Each token also gets a dedicated `/token/[mint]` OpenGraph page and one-click `dial.to` inspection under our `/actions.json` v2.1.3 spec."* |
| **1:25 – 2:20** | **Jupiter Swap V1 + Live RPC VM Simulation & Signing** | Click **Buy 0.1 SOL** (or enter `0.25` in the custom SOL input and submit). Highlight the green confirmation box showing Base64 transaction bytes, **Solana Mainnet VM Simulation (`PASS · ... CU`)** with execution logs, and the **Sign & Broadcast with Phantom / Solflare** button. | *"Clicking 0.1 SOL or entering a custom amount hits `POST /api/actions/token/[mint]` to compile a Jupiter Swap V1 transaction, then automatically runs `POST /api/simulate` against Solana Mainnet RPC—showing real Compute Units and VM logs before you ever sign. With Phantom or Solflare connected, `@solana/web3.js` `VersionedTransaction` signing broadcasts directly onchain with a Solscan receipt."* |
| **2:20 – 2:45** | **Wrap-Up & Tests** | Switch briefly to terminal running `npm test` showing the green pass (`✔ buildActionPayload formats valid Solana Action v2 payload with thin-liquidity and holder info`), then back to the live studio. | *"Verified unit tests for Action payloads, GT Score, and Top-10 Holder risk warnings, zero exposed API keys, and live on Vercel. That's SolBlink Alpha—safer, smarter Solana Blinks for the long tail. Thanks for watching!"* |
