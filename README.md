# ExitCheck

> **See what your Solana long-tail holdings can actually route at your exit size — then exit with one signed swap.**

Built for **Long Tail — a CoinGecko API Hackathon on Solana** (Superteam × CoinGecko API), **Trading & Financial Markets** track. Build window 1–15 Dec 2026.

## What it does

1. **Paste any Solana wallet address** (or connect Phantom/Solflare) — read-only, no funds, no signature.
2. **See every SPL holding** with its CoinGecko marked value, 24h change, most-liquid-pool reserve and risk chips.
3. **Pick a holding → exit-size ladder (10/25/50/100%)**. Rows are labelled `ESTIMATE` (constant-product heuristic on pool liquidity) — never mixed with real quotes.
4. **Get a live venue quote** (Jupiter Swap V2 `/order`) for your chosen size. The card is labelled `QUOTE` with a headline **mark-vs-routable gap**, fee bps, router and freshness countdown.
5. **Execute**: paper mode returns a `PAPER` receipt and signs nothing. Live mode (`EXECUTION_MODE=live`) runs simulate → wallet sign → submit → confirmed receipt with an Explorer link and predicted-vs-actual output.

Every number carries **provenance** (provider, endpoint, timestamp). Missing data renders as `No price` / `No route` — values are **never fabricated or coerced to zero**.

## Screenshots

![Landing — paste any public address, no wallet required](public/screenshots/01-landing.png)
![Portfolio — marked value vs estimated max routable, liquidity depth and risk chips](public/screenshots/02-portfolio.png)
![Exit plan — on-chain risk flags and the ESTIMATE size ladder](public/screenshots/03-exit-ladder.png)
![Live venue quote and execution panel — PAPER mode signs nothing](public/screenshots/04-quote.png)

## Quickstart

```bash
npm install                  # or pnpm install  (Node >= 20.9; unzip the project first)
cp .env.example .env         # then fill COINGECKO_API_KEY with your Analyst key
npm run dev                  # http://localhost:3000  (or pnpm dev)
```

Open http://localhost:3000, paste a Solana address that holds SPL tokens, and click **Analyze wallet**.

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | dev server |
| `pnpm build` / `pnpm start` | production build / serve |
| `pnpm lint` / `pnpm typecheck` | ESLint (`next/core-web-vitals`) / `tsc --noEmit` |
| `pnpm test` | unit tests (vitest) |
| `pnpm test:integration` | live CoinGecko tests (needs `COINGECKO_API_KEY` in `.env`) |
| `pnpm test:e2e` | Playwright paper-mode journey (`E2E_WALLET=<address>`) |
| `pnpm verify` | lint + typecheck + test + build |

## Deploy (Netlify)

1. Unzip the project, then push it to a public GitHub repo (or run `netlify init` locally).
2. `netlify.toml` pins Node 20 and `@netlify/plugin-nextjs` (v5) — Netlify compiles the App Router pages and `app/api/*` route handlers as serverless functions automatically.
3. Set environment variables in **Site settings → Environment variables** (or `netlify env:set …`): put **only real secrets** here — `COINGECKO_API_KEY` (required), optionally `JUPITER_API_KEY` and the two `UPSTASH_REDIS_*` values. Do **not** add `DATA_MODE`, `EXECUTION_MODE`, `SOLANA_RPC_URL` or `NEXT_PUBLIC_SOLANA_NETWORK`: they are public config with safe defaults in `lib/env.ts` (paper / live / public mainnet RPC), and Netlify’s secrets scanner greps every UI env var’s **value** against the repo — plain strings like `live` or `paper` would false-positive across source and docs. If such a var must live in the UI, add its name to `SECRETS_SCAN_OMIT_KEYS` in `netlify.toml`. Never disable secrets scanning globally.
4. Deploy with `netlify deploy --build --prod`, or connect the repo for Git-based deploys.
5. Verify the live build: open `https://<your-site>.netlify.app/api/health` and confirm `dataMode: "live"` and sane `/key` counters.

## `.env.example`

```bash
# ---- server-only ---- never NEXT_PUBLIC_ for any of these; never commit real values
COINGECKO_API_KEY=            # Analyst key; x-cg-pro-api-key against pro-api.coingecko.com
JUPITER_API_KEY=              # optional; keyless works at 0.5 RPS
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
EXECUTION_MODE=paper          # paper | live
DATA_MODE=live                # live | fixture  (fixture forces MOCK DATA badge in UI)
UPSTASH_REDIS_REST_URL=       # optional; falls back to in-memory LRU
UPSTASH_REDIS_REST_TOKEN=
# ---- client-visible (non-secret) ----
NEXT_PUBLIC_SOLANA_NETWORK=mainnet-beta
```

**Key hygiene (hard rule):** the API key lives only in `.env` (git-ignored) and deployment secrets. All external calls (CoinGecko, Jupiter, Solana RPC) run exclusively inside Next.js Node route handlers (`app/api/*`); `lib/env.ts` is `server-only`. The browser only talks to same-origin `/api/*`. Never commit keys — a leaked key is grounds for disqualification. Never capture or commit screenshots, demo recordings, or logs that show API keys, tokens, or private wallet details: redact before publishing, and scrub `public/screenshots/` before each commit.

## How Coingecko API is used

Base URL `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`, called server-side through `lib/coingecko/client.ts` with a 400-RPM token bucket (headroom under the Analyst 500 RPM), single-flight request coalescing, TTL cache (Upstash Redis or in-memory LRU) and stale-if-error.

| Endpoint | Used for | Plan tier |
|---|---|---|
| `GET /onchain/wallets/{address}/balances?networks=solana` | wallet holdings + per-holding USD value & pool liquidity | **Analyst+ (Solana support added 1 Dec 2026)** |
| `GET /onchain/networks/solana/tokens/{mint}` | price, 24h volume, mcap/FDV, total reserves | paid |
| `GET /onchain/networks/solana/tokens/{mint}/info` | mint/freeze authority, holder distribution, GT score | paid |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | exit venues: pool reserve, age, 24h volume, dex | paid |
| `GET /onchain/networks/solana/tokens/{mint}/top_holders` | holder-concentration enrichment (tier 2) | **Analyst+** |
| `GET /onchain/networks/solana/pools/{pool}/trades?trading_period=24h` | sell-pressure context (tier 2) | **Analyst+ params** |
| `GET /key` | `/api/health` usage monitor | paid |

The product's core feature — **wallet-level exit capacity** — is impossible on the free Demo plan: the wallet endpoints are Analyst-and-above only, and Solana wallet support shipped 1 Dec 2026. Analyst also unlocks full-history pool OHLCV and `/onchain/pools/megafilter` for venue discovery.

Attribution is rendered on every data surface per the CoinGecko attribution guide: *Data provided by CoinGecko Analyst API* and *On-chain pools via GeckoTerminal*.

## How Solana is used

- **Wallet Standard adapters (Phantom, Solflare)** via `@solana/wallet-adapter-react` for connect/sign — the user's keys never leave the wallet.
- **SPL mint and address validation** (`lib/solana/address.ts`, base58 → 32 bytes) on client and server before any call.
- **Network guard**: wallet-reported network is checked against `mainnet-beta`; mismatch blocks execution.
- **Execution loop** (live mode): fresh Jupiter `/order` quote with `taker` → serialized transaction → local `simulateTransaction` → wallet signature → Jupiter `/execute` with RPC `sendRawTransaction` fallback → `confirmed` receipt with Solscan link and predicted-vs-actual output. Paper mode shares the entire flow minus the signature and is the default.
- RPC key stays server-side; the client wallet stack uses Solana's public mainnet RPC only for adapter plumbing.

## Architecture

```
Browser (Next.js client) ── same-origin /api/* ──► Next.js route handlers (Node runtime)
                                                     ├─ rate-limit 400 RPM + single-flight
                                                     ├─ lib/exit (capacity · impact · risk flags)
                                                     ├─ lib/coingecko/client  → pro-api.coingecko.com
                                                     ├─ lib/jupiter/client    → api.jup.ag/swap/v2
                                                     ├─ lib/solana (simulate · relay · confirm)
                                                     └─ cache: Upstash Redis | in-memory LRU
Wallet (Phantom/Solflare) ◄── sign transaction ─────────────┘
```

See `BUILD_SPEC.md` for the full spec (schemas, endpoint budget, phases) and `TEST_PLAN.md` for the test suite and acceptance gates.

## Testing

- **Unit** (`pnpm test`): impact heuristic, transforms (null preservation is asserted explicitly), risk flags (all eight flag ids), exit ladder, base58 validation.
- **Integration** (`pnpm test:integration`): live Analyst API smoke with your key.
- **E2E** (`E2E_WALLET=... pnpm test:e2e`): landing → portfolio → exit → quote → paper receipt.

## Limitations (honesty section)

- Ladder rows are **heuristics**, not venue quotes; they are labelled `ESTIMATE` everywhere and superseded by live `QUOTE` rows.
- The most-liquid-pool reserve is used as the liquidity proxy for the heuristic; it is not a full order-book model.
- Jupiter quote-only responses do not always carry an expiry timestamp; the UI enforces a 30-second freshness window and offers **Requote** rather than guessing an expiry.
- CoinGecko holder data is in beta; unknown authority states render as `unknown` and are treated as warnings, never as safe.
- Native SOL transfers are not covered by the wallet-transfers endpoint (unused here); wallet balances include native SOL holdings when reported.
- Webhooks are not part of hackathon API access and are not used.

## New-work disclosure (hackathon compliance)

All code in this repository was written inside the Long Tail build window (Dec 2026), specifically for this submission. There is no pre-existing codebase, and this is **not** a reskin of any Builder Kit recipe — the recipes were used only to learn API shapes. One project, one track: **Trading & Financial Markets**.

## Submission checklist

- [ ] Live URL (Netlify) public, works logged-out and on mobile
- [ ] Public repo + this README (setup, `.env.example`, How Coingecko API is used, How Solana is used, screenshots, limitations, new-work note)
- [ ] Attribution visible on every data surface
- [ ] Secret audit clean (working tree, git history, build bundle)
- [ ] Demo video ≤ 3 min, link-viewable
- [ ] Submitted on Superteam Earn → Trading & Financial Markets before 15 Dec 2026, 23:59 UTC
