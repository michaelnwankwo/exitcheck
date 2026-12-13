# ExitCheck — BUILD_SPEC.md

> **Event status.** Long Tail (CoinGecko API × Superteam, Solana). Build window Dec 1–15, 2026 · hard deadline **Dec 15, 23:59 UTC** · results Dec 22. This plan executes Dec 9–15. CoinGecko Analyst key already provisioned (500k credits/mo, 500 RPM, valid to Dec 31).

---

## 1. Executive Thesis & Track Alignment

| Field | Value |
|---|---|
| **Selected track** | **Trading & Financial Markets** |
| **Project name** | **ExitCheck** (working title) |
| **One-line pitch** | See what your Solana long-tail holdings can actually route at your chosen exit size — then execute the swap yourself with one signed transaction. |
| **Target user** | Solana long-tail holders, active traders, LPs and small DAO/treasury operators who must exit illiquid positions without getting run over by price impact. |

### Why This Wins (mapped to judge criteria)

| Judge criterion (verbatim from track pages) | How the product answers it |
|---|---|
| *Usefulness: a real problem for a specific user. Would someone use it next week?* | Marked portfolio value ≠ routable value for thin tokens. ExitCheck quantifies the mark-vs-route gap **per exit size** before the user sells — a recurring decision for anyone holding long-tail bags. |
| *Coingecko data at work: the data drives the product, and it is used well* | The core numbers come from **Analyst-exclusive** data: wallet balances with per-holding USD value and pool liquidity, token security/holder data, pool trades and OHLCV. The product literally cannot run on Demo tier. |
| *Execution: it works end to end, and a judge can run it from the README* | One loop: address → holdings → size ladder → quote → signed swap (or paper receipt). README documents paper mode so judges need zero funds and zero wallet setup. |
| *Solana integration: meaningful use of Solana — onchain data, wallets, payments, programs, Actions or Blinks* | Wallet Standard connect, SPL mint resolution, **simulated + signed mainnet transaction**, confirmation and Explorer receipt. The chain is load-bearing, not a badge. |
| *Design and demo: clear UX and a clear 3-minute story* | First screen shows the mark-vs-routable gap (the "aha" inside 15 s). Every number is provenance-stamped; estimates and quotes are visually distinct. |
| *Track lens: are the numbers right, and is the risk handled?* | Estimates labelled ESTIMATE; Jupiter quotes labelled QUOTE with timestamp and expiry; risk flags for mint/freeze authority, holder concentration, thin liquidity, stale quotes; explicit `no-route` / `no-price` states. Null never renders as zero. |

### Competitive Differentiation & Non-Copied Innovation Rationale

- **Structural patterns reused, ideas not.** One end-to-end flow, honest provenance, first-15-seconds "aha", strict key hygiene, 3-minute story. These come from published Superteam/Colosseum judge guidance and winner retrospectives — never from another project's product concept.
- **Category gap.** Public entries visible during the build window cluster in four categories: token health/scam scoring, static long-tail baskets, generic screener terminals, and read-only pool scanners. None pairs **wallet-level exit-at-size analysis with a real signed execution loop**. ExitCheck occupies the decision-and-action gap they leave open.
- **Builder Kit firewall.** The official kit ships one reference recipe per track (incl. a "screener with decision log"). Recipes are study material only: ExitCheck shares no UI, flow or data model with any recipe. Reskins are explicitly disqualified — the README will state this.
- **Non-copy rule enforced in planning.** No feature is justified with "project X has it". Every feature must trace to (a) a judge criterion, (b) a user pain, (c) a concrete endpoint.

---

## 2. CoinGecko Analyst API Integration Blueprint

### Authentication & base URL

- **Analyst/Pro root:** `https://pro-api.coingecko.com/api/v3`
- **Header:** `x-cg-pro-api-key: $COINGECKO_API_KEY` — server-side env only. Never in `NEXT_PUBLIC_*`, client bundles, URLs or logs. (Query-string auth exists but is banned in this codebase: it leaks into logs.)
- **Usage meter:** `GET /key` — poll at most 1/min; surface remaining credits in `/api/health`; warn below 5%.
- **Quota:** 500 RPM, 500k credits/month (event Analyst access, ends Dec 31). 1 successful call = 1 credit; failed 4xx/5xx consume no credits **but still count toward the per-minute limit**.

### Endpoint map (tier 1 = MVP, tier 2 = polish, tier 3 = stretch)

| # | Tier | Purpose | Request | Key params | Upstream cache | App TTL |
|---|---|---|---|---|---|---|
| 1 | 1 | Wallet holdings + per-holding USD value & liquidity | `GET /onchain/wallets/{address}/balances` | `networks=solana` | 10 s | 15 s |
| 2 | 1 | Token snapshot (price, 24h vol, mcap, reserves) | `GET /onchain/networks/solana/tokens/{mint}` | — | ~30 s | 30 s |
| 3 | 1 | Token security + holder distribution | `GET /onchain/networks/solana/tokens/{mint}/info` | — | ~30 s | 120 s |
| 4 | 1 | Top pools (exit venues, pool age) | `GET /onchain/networks/solana/tokens/{mint}/pools` | — | ~30 s | 60 s |
| 5 | 2 | Top holders (concentration flag) | `GET /onchain/networks/solana/tokens/{mint}/top_holders` | `holders=10` | beta | 300 s |
| 6 | 2 | Recent pool trades (sell-pressure context) | `GET /onchain/networks/solana/pools/{pool}/trades` | `trading_period=24h` (Analyst+) | real-time | 30 s |
| 7 | 2 | Pool OHLCV (impact calibration + sparkline) | `GET /onchain/networks/solana/pools/{pool}/ohlcv/minute` | `aggregate=5&limit=200` | 20–30 s | 60 s |
| 8 | 1 | Usage guard / ops dashboard | `GET /key` | — | — | 60 s |
| 9 | 3 | Alternative venue discovery | `GET /onchain/pools/megafilter` (Analyst+) | `networks=solana&reserve_in_usd_min=…` | — | 300 s |
| 10 | 3 | ID resolution for listed coins | `GET /search` | `query` | — | 86400 s |
| 11 | 3 | RWA context for tokenized-stock holdings | `GET /rwas/{id}` / `/rwas/markets` | — | — | 300 s |

**Analyst moat (state this in the README and demo):** endpoints 1, 5, 9 are Analyst-only; 6 and 7 gain history/granularity on Analyst; endpoint 1 gained **Solana wallet support on Dec 1, 2026** (CoinGecko changelog). A Demo-tier build cannot show wallet-level exit capacity at all. This is the "impossible on free tier" claim, and it is factual.

### Rate & credit budget (calibrated to 500 RPM / 500k credits)

| User flow | CoinGecko calls | Notes |
|---|---|---|
| Portfolio load | 1 + ≤8 | one balances call; lazy enrichment only for top 8 holdings by value |
| Token deep-dive | 3 | #2 #3 #4 fired in parallel, single-flight |
| Risk enrichment | 1–2 | #5 optional, #6 for the top pool |
| Health strip | ≤1/min | #8 |
| **Full happy path** | **≈6–12 credits** | ≈40k–80k full flows/month — comfortable headroom |

**Controls:** server token-bucket capped at **400 RPM** (20% headroom under 500), request coalescing keyed by `(endpoint, params)`, TTL cache (Upstash Redis in prod, in-memory LRU in dev), single-flight per wallet for 15 s, stale-if-error on 429/5xx, `GET /key` guard.

**Jupiter quote lane (separate budget):** keyless 0.5 RPS (free API key ≈1 RPS — request one on day 1). App-level dedupe 8 s per `(inputMint, outputMint, amountRaw)`. Never serve a quote past expiry (`lastValidBlockHeight` for aggregator routes, `expireAt` for RFQ routes).

**Explicit non-usage:** WebSockets (Analyst tier-3 stretch only, G1/G2 for the selected token), Webhooks (not part of event access — do not build on them), MCP (dev-time productivity only; the runtime product must call REST directly so judges can trace every call).

### Data transformation schemas

```ts
// lib/provenance.ts
export type Provenance = {
  provider: 'coingecko' | 'geckoterminal' | 'jupiter' | 'solana-rpc';
  endpoint: string;        // e.g. "GET /onchain/wallets/{a}/balances"
  fetchedAt: string;       // ISO-8601
  cached: boolean;
};

// lib/exit/types.ts
export type WalletHolding = {
  mint: string;
  symbol: string;
  name: string | null;
  decimals: number;
  balanceRaw: string;              // integer string, never float
  balance: number | null;          // null = unresolved, NOT zero
  priceUsd: number | null;
  valueUsd: number | null;
  change24hPct: number | null;
  mostLiquidPoolReserveUsd: number | null;
  provenance: Provenance;
};

export type ExitCapacityRow = {
  sizePct: 10 | 25 | 50 | 100;
  sellTokens: number;
  sellValueUsd: number;            // at mark
  estImpactPct: number | null;     // heuristic — UI labels "ESTIMATE"
  estNetUsd: number | null;
  label: 'estimate' | 'quoted';
};

export type QuoteCard = {
  inputMint: string;
  outputMint: string;              // USDC default; SOL toggle
  amountRaw: string;
  outAmountRaw: string;
  outAmountUsd: number | null;
  markValueUsd: number | null;
  gapPct: number | null;           // (mark - quote) / mark — the headline number
  priceImpactPct: number | null;
  feeBps: number | null;
  router: string | null;
  quoteId: string;
  expiresAtBlock: number | null;
  expiresAt: string | null;
  provenance: Provenance;
};

export type RiskFlag = {
  id: 'mint-authority' | 'freeze-authority' | 'holder-concentration'
    | 'thin-liquidity' | 'new-pool' | 'stale-quote' | 'no-price' | 'no-route';
  severity: 'info' | 'warn' | 'block';
  title: string;
  detail: string;
  source: string;                  // endpoint + field path
};

export type ApiResponse<T> = {
  data: T;
  meta: {
    mode: 'live' | 'cached' | 'stale' | 'fixture';
    asOf: string;
    provenance: Provenance[];
  };
};
```

**Impact heuristic** (`lib/exit/impact.ts`) — used only for the size ladder; always labelled ESTIMATE; replaced by the quote's `priceImpactPct` once a Jupiter quote exists:

```
impactEstimatePct = 100 * S / (R + S)
  S = sell notional in USD at mark
  R = most-liquid-pool reserve in USD (from endpoint #1 `total_reserve_in_usd`)
```

### Server-side proxy rules

1. All third-party traffic (CoinGecko, Jupiter, Solana RPC) leaves from Next.js route handlers (Node runtime). The browser only calls same-origin `/api/*`.
2. `COINGECKO_API_KEY`, `JUPITER_API_KEY`, RPC key live in server env; `lib/env.ts` is zod-validated and imports `server-only`.
3. Each route allowlists exact upstream paths/params (no open proxy). Mints/addresses validated as base58, 32 bytes, before use.
4. Every response is wrapped in `ApiResponse<T>` with provenance and mode. Fixtures are permitted only when `DATA_MODE=fixture` (tests/dev), and then the UI must render a `MOCK DATA` badge.
5. 429/5xx → exponential backoff + stale-if-error. Never synthesize numbers. Null stays null.

---

## 3. System Architecture & Tech Stack

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | Next.js 14 (App Router) + TypeScript + Tailwind CSS | One repo, one deploy, server routes included. Fastest path for a 2-person team. |
| Charts | One sparkline only (Recharts or plain SVG) | Judges reward clarity over dashboards. |
| Backend/API | Next route handlers (Node runtime), zod validation | Same-origin proxy keeps every secret server-side. |
| Cache/state | Upstash Redis (prod) / in-memory LRU (dev). **No database.** | All state is derivable; judges run the repo with zero infra. |
| Solana | `@solana/web3.js` (mainnet-beta) + Wallet Standard adapters (Phantom, Solflare) | Simulation and confirmation relayed via `/api` so the RPC key never reaches the browser. |
| Execution | Jupiter Swap V2 — `GET /order` (quote-only without `taker`; with `taker` returns a serialized tx) → wallet signs → `POST /execute` | Managed landing + realtime slippage; one integration replaces manual routing. **Day-1 spike: confirm exact paths/fields at developers.jup.ag/docs/swap (V1→V2 migration is recent).** |
| Paper mode | `EXECUTION_MODE=paper` returns a simulated receipt, never a signature request | Judges can run the full loop with no funds (explicitly allowed by the track FAQ). |

### Architecture diagram

```
                        ┌────────────────────────────────────────────┐
                        │  Browser (Next.js client)                  │
                        │  WalletBar · HoldingsTable · Ladder ·      │
                        │  QuoteCard · RiskFlags · ExecuteButton     │
                        │  Wallet Standard (Phantom/Solflare)        │
                        └───────┬──────────────────────────▲─────────┘
                   same-origin  │ fetch /api/*             │ signed tx status,
                   calls only   │                          │ receipt, provenance
                        ┌───────▼──────────────────────────┴─────────┐
                        │  Next.js route handlers (Node runtime)     │
                        │  ├─ rate-limit 400 RPM + coalescing        │
                        │  ├─ lib/exit  (capacity · impact · flags)  │
                        │  ├─ lib/coingecko/client (key header)      │
                        │  ├─ lib/jupiter/client  (quote · execute)  │
                        │  ├─ lib/solana/tx (simulate · confirm)     │
                        │  └─ cache: Upstash Redis | in-memory LRU   │
                        └───┬───────────────┬───────────────┬────────┘
                            │               │               │
              x-cg-pro-api-key│               │               │ (RPC key server-side)
                            ▼               ▼               ▼
                pro-api.coingecko.com   api.jup.ag/swap/v2   Solana mainnet RPC
                /onchain/… /key         /order  /execute     simulate · confirm
                        │
                        ▼
                Provenance layer stamps every figure with
                {provider, endpoint, asOf, cached} → UI renders
                "Data provided by CoinGecko" / "On-chain data provided by GeckoTerminal"

   Signing path (execute): /api/exit/execute returns base64 tx → wallet signs
   locally → signature POSTed back → Jupiter /execute (or RPC sendRawTransaction)
   → confirmation → receipt {predictedOut, actualOut, signature, explorerUrl}
```

**Trust boundary:** the client never holds a third-party key and never calls a third-party API. Signing happens client-side on a serialized transaction; everything else is server-side.

---

## 4. Repository Structure & Core Modules

```
exitcheck/
├── README.md                      # what/why/setup + required track sections (see §6)
├── BUILD_SPEC.md                  # this file
├── TEST_PLAN.md
├── .env.example                   # blank placeholders only
├── .gitignore                     # .env*, .next, node_modules, artifacts
├── .gitleaks.toml                 # secret-scan config
├── package.json                   # pnpm; node >= 20.9
├── tsconfig.json
├── next.config.mjs
├── tailwind.config.ts
├── netlify.toml
├── public/
│   └── screenshots/               # 2–4 stills for README/demo (track requirement)
├── app/
│   ├── layout.tsx                 # shell, wallet provider, attribution footer
│   ├── page.tsx                   # landing: paste address OR connect wallet
│   ├── globals.css
│   ├── portfolio/page.tsx         # holdings table + exit-capacity summary
│   ├── exit/[mint]/page.tsx       # size ladder · quote card · execute panel
│   └── api/
│       ├── wallet/[address]/route.ts   # GET  portfolio snapshot (#1 + lazy #2/#3)
│       ├── token/[mint]/route.ts       # GET  token context (#2 #3 #4, tier-2 #5 #6)
│       ├── exit/quote/route.ts         # POST quote (quote-only or taker build)
│       ├── exit/execute/route.ts       # POST signed-tx relay → receipt
│       └── health/route.ts             # GET  liveness + /key usage counters
├── lib/
│   ├── env.ts                     # zod-validated env; `import 'server-only'`
│   ├── provenance.ts              # Provenance type + stamping helpers
│   ├── coingecko/
│   │   ├── client.ts              # fetch wrapper: key header, retry, 429 backoff
│   │   ├── endpoints.ts           # typed path builders (single source of truth)
│   │   ├── cache.ts               # TTL adapter (Redis | memory)
│   │   ├── rate-limit.ts          # token bucket 400 RPM + single-flight
│   │   └── transform.ts           # upstream payloads → domain types
│   ├── jupiter/
│   │   ├── client.ts              # /order (quote|build) · /execute relay
│   │   └── types.ts
│   ├── solana/
│   │   ├── connection.ts          # RPC singleton (server-side)
│   │   ├── wallet.tsx             # Wallet Standard provider + network guard
│   │   └── tx.ts                  # decode · simulate · sign request · confirm
│   └── exit/
│       ├── capacity.ts            # size-ladder engine (estimate rows)
│       ├── impact.ts              # constant-product impact heuristic
│       └── risk-flags.ts          # authority · concentration · liquidity · staleness
├── components/
│   ├── WalletBar.tsx              # connect / paste-address toggle (read-only path first-class)
│   ├── HoldingsTable.tsx          # mark value · share · liquidity · 24h change
│   ├── ExitCapacityLadder.tsx     # 10/25/50/100% rows: ESTIMATE → QUOTE
│   ├── QuoteCard.tsx              # out amount · gap% · impact · fee · expiry
│   ├── RiskFlags.tsx              # severity chips with source links
│   ├── ExecuteButton.tsx          # simulate → sign → confirm → receipt
│   └── Attribution.tsx            # "Data provided by CoinGecko" + GeckoTerminal
└── tests/
    ├── unit/                      # impact.test.ts · transform.test.ts · risk-flags.test.ts
    ├── integration/               # coingecko.test.ts (@live, needs key)
    ├── e2e/                       # playwright: exit-flow.spec.ts (paper mode)
    └── fixtures/                  # recorded payloads — TEST-ONLY, labelled fixture
```

**Module responsibilities worth stating explicitly**

- `lib/coingecko/endpoints.ts` — the *only* place upstream paths exist. Unit-testable; prevents accidental key exposure via ad-hoc fetches.
- `lib/exit/capacity.ts` — pure functions: `(holding, sizePct) → ExitCapacityRow`. No I/O; unit tests cover null/zero/decimal edge cases.
- `lib/solana/tx.ts` — decode base64 tx → `simulateTransaction` → hand to wallet → poll confirmation → build receipt with predicted vs actual out.
- `components/Attribution.tsx` — rendered on **every** data surface. Non-negotiable for compliance.

---

## 5. Step-by-Step Build & Execution Plan

Timeline is compressed: kickoff Dec 9, submission Dec 15. Phases end with a **demoable artifact**, always.

### Phase 0 — Dec 9 (today): scaffold + de-risk spikes

- Repo, pnpm, Next skeleton, Tailwind, `.env.example`, `.gitignore`, gitleaks config, CI-less sanity (`pnpm lint && pnpm typecheck`).
- **Spike A (must pass):** `GET /onchain/wallets/{testAddress}/balances?networks=solana` returns 200 with the Analyst key. *Fallback if it fails:* Solana RPC `getTokenAccountsByOwner` for balances + CoinGecko endpoints #2/#3/#4 for price/liquidity — product survives, moat shifts to pool analytics.
- **Spike B (must pass):** Jupiter `GET /order` quote-only for one real mint, and `GET /order` with `taker` returning a buildable tx. Confirm V2 paths against current docs.
- Verify the exact Superteam Earn submission-form fields while logged in (public pages don't list field labels).

**Cut trigger:** either spike unresolved by end of Dec 9 → invoke fallback same day, do not carry the blocker into Phase 1.

### Phase 1 — Dec 9–10: Data proxy & core engine

- `lib/coingecko/*`: client, endpoints, cache, rate-limit; `lib/provenance.ts`; `ApiResponse` envelope.
- `/api/wallet/[address]` + `/api/health`; portfolio page with `HoldingsTable` (mark value, share, 24h change, most-liquid-pool reserve, provenance tooltips).
- Unit tests for `transform.ts` (null preservation: `priceUsd === null` renders "no price", never 0).

**Cut if behind:** enrichments (#2/#3 lazy-load), sparkline, sorting/filtering.

### Phase 2 — Dec 11–12: Solana action loop

- `/api/token/[mint]`, `/api/exit/quote`, `/api/exit/execute`; `capacity.ts` ladder (10/25/50/100%), `impact.ts`, `risk-flags.ts`.
- `QuoteCard` (gap% headline, expiry countdown), `ExecuteButton`: simulate → sign → Jupiter `/execute` → confirmation → receipt with predicted vs actual out + Solscan link.
- `EXECUTION_MODE=paper` parity: identical flow, receipt labelled PAPER, zero signature requests.

**Cut order if behind:** (1) live execute → paper-only (still compliant; track FAQ allows paper trading); (2) ladder 4 sizes → 3; (3) drop tier-2 enrichment (#5/#6).

### Phase 3 — Dec 13: UX polish & edge cases

- States: empty wallet, invalid address, no price, no route, 429 (stale banner + retry), expired quote (requote CTA), wallet reject, insufficient SOL for fees, network-mismatch block.
- Mobile pass (390 px), skeletons, `MOCK DATA` badge wired to `DATA_MODE`, screenshots into `public/screenshots/`.
- External tester pass: one person outside the team runs the README cold.

**Cut first:** charts, WebSocket tape (tier 3), RWA rows, `/coins/top_gainers_losers` strip. **Never cut:** provenance, attribution, honest null/`no-route` states.

### Phase 4 — Dec 14–15: Deployment & demo packaging

- Deploy to Netlify (env vars in Site settings → Environment variables; `@netlify/plugin-nextjs` compiles `app/api/*` as functions). Verify live URL logged-out + on mobile.
- README complete (§6), secret audit incl. git history, demo video ≤3 min (record twice, keep the second), dry-run checklist (<90 s).
- Submit on Superteam Earn → **Trading & Financial Markets**, target **Dec 15 12:00 UTC** (deadline 23:59 UTC). Confirm status = *submitted*, not draft.

**Hard freeze:** no new features after Dec 13 EOD. Dec 14–15 is correctness, security, docs, video only.

### Scope-cut guardrails (global)

| Trigger | Action |
|---|---|
| Core loop (address → quote) not green by Dec 11 EOD | Kill all tier-2 features; ship address → holdings → estimate-only ladder; execution becomes paper-only. |
| Live signature not green by Dec 12 EOD | Paper mode is the demo path; keep the code path documented as "ready, disabled in demo". |
| Any secret exposure at any time | Rotate key immediately, purge history, re-run full audit — this is a hard disqualifier. |
| Video or README not done by Dec 15 06:00 UTC | Ship video with raw screen recording + captions; skip editing polish. A rough video that shows the loop beats no video. |

---

## 6. Operational Runbook

### Prerequisites

- Node.js **≥ 20.9** (LTS), pnpm ≥ 9. Bun optional.
- A Solana wallet extension (Phantom or Solflare) on **mainnet-beta** for live testing; not required for paper mode.
- CoinGecko Analyst API key (have it), optional free Jupiter API key, optional Upstash Redis (falls back to in-memory).
- Accounts: GitHub (public repo), Netlify, Superteam Earn (both teammates).

### `.env.example`

```bash
# ---- server-only ---- never NEXT_PUBLIC_ for any of these; never commit real values
COINGECKO_API_KEY=            # Analyst key; x-cg-pro-api-key against pro-api.coingecko.com
JUPITER_API_KEY=              # optional; keyless works at 0.5 RPS
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com   # replace with a keyed RPC for reliability
EXECUTION_MODE=paper          # paper | live
DATA_MODE=live                # live | fixture  (fixture forces MOCK DATA badge in UI)
UPSTASH_REDIS_REST_URL=       # optional; falls back to in-memory LRU
UPSTASH_REDIS_REST_TOKEN=
# ---- client-visible (non-secret) ----
NEXT_PUBLIC_SOLANA_NETWORK=mainnet-beta
```

### Commands

```bash
pnpm install                       # install dependencies
pnpm dev                           # http://localhost:3000
pnpm lint && pnpm typecheck        # static gates
pnpm test                          # vitest: unit + integration (@live tests need COINGECKO_API_KEY)
pnpm test:e2e                      # playwright, paper mode
pnpm build && pnpm start           # production build locally
netlify deploy --build --prod   # deploy (env vars set in Netlify UI/CLI)
gitleaks detect -v                 # secret scan incl. history config
```

### Deployment notes

- Netlify project (via `netlify.toml` + `@netlify/plugin-nextjs`) → Node functions for all `app/api/*` routes; do not switch them to Edge — the cache/crypto path is Node-oriented.
- Env vars are set in the Netlify UI or `netlify env:set` only. After deploy, hit `/api/health` and confirm `mode: "live"` and sane `/key` counters.
- Keep the deployed build on `EXECUTION_MODE=paper` for judging unless you deliberately demo a tiny live mainnet swap; if live, the demo wallet must be the team's own.

### Submission & Compliance Checklist

- [ ] Live URL public; works logged-out and on mobile.
- [ ] Public GitHub repo; README contains: what it is · setup · `.env.example` · **"How Coingecko API is used"** · **"How Solana is used"** · 2–4 screenshots/GIFs · limitations · new-work disclosure ("all code written Dec 9–15, 2026, within the build window; no pre-existing code; not a Builder Kit reskin").
- [ ] Attribution visible on every data surface (`Attribution.tsx`), per CoinGecko attribution guide (market data → "Data provided by Coingecko"; onchain data → "On-chain data provided by GeckoTerminal").
- [ ] Secret audit clean: working tree **and** git history **and** build bundle.
- [ ] Demo video ≤ 3 min, viewable by anyone with the link (not private).
- [ ] One project, one track: **Trading & Financial Markets**.
- [ ] Earn submission fields prepared: project name · repo link · live link · video · role of the CoinGecko API · how it uses Solana · team X handles.
- [ ] Submission status confirmed = **submitted** before Dec 15, 23:59 UTC.
