# SolBlink Alpha — Hackathon Submission Notes

**Track:** Consumer Apps — Long Tail: CoinGecko x Superteam Solana Hackathon  
**Project:** SolBlink Alpha (`solblink-alpha`)  
**One-Line Pitch:** Turn any long-tail Solana token into a risk-aware, one-click swap Blink enriched by CoinGecko Analyst API liquidity & GT Score telemetry and executed via Jupiter Swap V1.

---

## Superteam Earn Form Answers

### 1. Project Name
`SolBlink Alpha`

### 2. Track
`Consumer Apps`

### 3. Short Description / Tagline (1–2 sentences)
`SolBlink Alpha turns any Solana SPL token into a shareable, risk-aware Solana Action (Blink) in one click. Every Blink card surfaces live CoinGecko Analyst API liquidity depth, FDV, 24h volume, and GT Score before compiling a ready-to-sign Jupiter Swap V1 transaction.`

### 4. Problem Statement
Long-tail Solana trading happens socially—in Telegram chats, Discord alpha channels, and X/Twitter feeds—yet traders who click swap links or paste contract addresses into DEX UIs are forced to context-switch and often trade blind into ultra-thin pools or high-FDV dilution traps. Standard Blinks execute transactions, but they rarely carry live risk intelligence on the Action card itself.

### 5. Solution & How It Works
`SolBlink Alpha` bridges live CoinGecko Onchain intelligence with the Solana Actions (`v2.1.3`) Blink standard:
1. **Trending Long-Tail Discovery (`GET /api/blinks/trending`)**: Streams the top 16 1h trending Solana pools from CoinGecko Analyst API (`/onchain/networks/solana/trending_pools`) and computes a deterministic `0–100` `pulseScore` (`computePoolSignal`) from reserve depth, Liq/FDV ratio, 24h/1h buy pressure, and Vol/Liq turnover.
2. **Dynamic Blink Metadata (`GET /api/actions/token/[mint]`)**: For any trending token or pasted SPL mint address, queries `/onchain/networks/solana/tokens/multi/{mint}` and `/onchain/networks/solana/tokens/{mint}/info` concurrently to generate a spec-compliant Solana Action payload (`/actions.json` + CORS + `X-Action-Version: 2.1.3`). The card description embeds inline liquidity tier warnings (`⚠️ Thin Liquidity (<$25K)`, `🟡 Mid-Tail Liquidity`, `🟢 Deep Liquidity`), Pool Liq, FDV, 24h Vol, and CoinGecko GT Score alongside `0.1 SOL`, `0.5 SOL`, and custom SOL amount actions.
3. **One-Click Jupiter Swap V1 Execution (`POST /api/actions/token/[mint]`)**: Requests a live quote (`https://lite-api.jup.ag/swap/v1/quote` by default, automatically upgrading to `https://api.jup.ag/swap/v1/quote` with `x-api-key` when `JUPITER_API_KEY` is set; `slippageBps=150`, Wrapped SOL input) and builds a serialized transaction (`/swap` with `wrapAndUnwrapSol: true` and `dynamicComputeUnitLimit: true`), returning a Base64 transaction ready for Phantom, Solflare, or `dial.to`.

### 6. How CoinGecko Analyst API Is Used
- `GET /key` (`/api/health`) — Verifies the CoinGecko Pro/Analyst API key and displays live plan & remaining monthly credits in the UI header.
- `GET /onchain/networks/solana/trending_pools` (`/api/blinks/trending`) — Discovers active long-tail Solana pools with `base_token`, `quote_token`, and `dex` relationships.
- `GET /onchain/networks/solana/tokens/multi/{addresses}` (`/api/actions/token/[mint]`) — Fetches real-time USD price, pool reserve liquidity, FDV, and 24h volume for any SPL mint.
- `GET /onchain/networks/solana/tokens/{address}/info` (`/api/actions/token/[mint]`) — Pulls GeckoTerminal `gt_score` and canonical token metadata for the Blink card.

### 7. Tech Stack
- **Framework:** Next.js `15.5.7` (App Router, patched against CVE-2025-66478 for Vercel deployment), React `19.0.1`, TypeScript `5.7.3`, Tailwind CSS `3.4.17`
- **Data & Intelligence:** CoinGecko Analyst (Pro) API (`/api/v3/onchain/networks/solana/...`), deterministic risk scoring (`src/lib/risk-scoring.ts`)
- **Solana Execution:** Solana Actions / Blinks spec (`X-Action-Version: 2.1.3`, CAIP-2 `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`), Jupiter Swap V1 APIs (`https://lite-api.jup.ag/swap/v1` default; `https://api.jup.ag/swap/v1` with `x-api-key` when `JUPITER_API_KEY` is set), injected Phantom/Solflare wallet support
- **Testing:** Node.js built-in test runner (`node --experimental-strip-types --test tests/*.test.ts`)

### 8. Setup & Local Testing Instructions for Judges
1. Run `npm install` inside `entry-3-solblink-alpha`.
2. Copy `.env.example` to `.env.local` and set `COINGECKO_API_KEY` (with `COINGECKO_API_TIER=pro`).
3. Run `npm test` to verify Action payload & risk-warning generation.
4. Run `npm run dev` and open `http://localhost:3003` (works even without connecting a wallet—clicking any Buy button builds and previews the live Base64 Jupiter Swap V1 transaction).

---

## Timed Demo Video Script (2m 45s)

**Target Runtime:** `02:45` (165 seconds)  
**Resolution / Setup:** 1080p browser recording at `http://localhost:3003` with `.env.local` configured (`COINGECKO_API_TIER=pro`), plus a second browser tab ready for `/actions.json` and `dial.to`.

| Timestamp | Section | Visuals / On-Screen Action | Spoken Script |
| --- | --- | --- | --- |
| **0:00 – 0:20** | **Hook & Problem** | Show `http://localhost:3003` full-screen (`SolBlink Alpha` studio). Hover over the CoinGecko Pro live credits badge in the top-right header. | *"Hey everyone—long-tail Solana tokens live and die in social feeds, but clicking a typical swap link sends traders in blind with zero context on liquidity depth or FDV risk. Meet SolBlink Alpha: a consumer-ready Blink studio that turns any Solana mint into a risk-aware, one-click swap card powered by CoinGecko Analyst API and Jupiter Swap V1."* |
| **0:20 – 0:50** | **CoinGecko Analyst Discovery** | Scroll the left column (**Trending Long-Tail Blink Targets**). Highlight the DEX tags, Pool Liquidity, `Pulse /100` scores, and 24h % moves. Click a trending long-tail token to load its Blink card. | *"On the left, our `/api/blinks/trending` route streams live 1-hour trending Solana pools from CoinGecko's Analyst Onchain API and runs our deterministic Pulse Score engine—factoring in reserve depth, liquidity-to-FDV ratio, orderflow turnover, and buy pressure. Clicking any token immediately populates a live Solana Blink on the right."* |
| **0:50 – 1:25** | **Custom Mint & Risk-Enriched Blink Card** | Paste a custom SPL mint (e.g., `JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN` or a thin-liquidity long-tail mint) into **"Generate Blink for Any Solana Mint"** and click **Load Blink**. Point to the risk badge (`⚠️ Thin Liquidity`, `🟡 Mid-Tail`, or `🟢 Deep Liquidity`), Pool Liq, FDV, 24h Vol, and `GT Score`. | *"You're not limited to trending pools—paste any SPL mint address and click Load Blink. Behind the scenes, `GET /api/actions/token/[mint]` concurrently queries CoinGecko's `tokens/multi` and `tokens/{address}/info` endpoints. That injects real-time Pool Liquidity, FDV, 24-hour volume, a liquidity risk tier badge, and GeckoTerminal's GT Score directly into the Action card before a user ever signs."* |
| **1:25 – 2:00** | **Solana Actions Spec & `dial.to` Sharing** | Click **`/actions.json`** link to briefly show the discovery rules and CORS / `X-Action-Version: 2.1.3` headers, return to the studio, click **Copy Blink URL**, and click **Open in dial.to**. | *"SolBlink Alpha is 100% compliant with the Solana Actions v2.1.3 specification. Our `/actions.json` manifest maps `/token/*` and `/api/actions/**` with full Blink CORS and Solana mainnet CAIP-2 headers. From the preview header, any creator or trader can copy the Action URL or open it straight in `dial.to` to share across X and community channels."* |
| **2:00 – 2:30** | **Jupiter Swap V1 Transaction Builder** | Back in SolBlink Alpha, click **Buy 0.1 SOL** (or enter `0.25` in the custom SOL input and submit). Highlight the green confirmation box showing the Base64 Jupiter swap transaction length and message. | *"Let's execute an action. Clicking 0.1 SOL—or entering a custom amount like 0.25 SOL—sends a POST request to `/api/actions/token/[mint]`. Our backend fetches a live quote from Jupiter Swap V1 at 150 bps slippage, builds a serialized transaction with automatic SOL wrapping and dynamic compute unit limits, and returns the Base64 transaction ready for Phantom or Solflare—no wallet required just to verify the live tx builder."* |
| **2:30 – 2:45** | **Wrap-Up & Tests** | Switch briefly to terminal running `npm test` showing the green pass (`✔ buildActionPayload formats valid Solana Action v2 payload with thin-liquidity warning`), then back to the studio. | *"Zero external SDK bloat, verified unit tests for Action payloads and thin-liquidity warnings, and instant 60-second setup on port 3003. That's SolBlink Alpha—safer, smarter Solana Blinks for the long tail. Thanks for watching!"* |
