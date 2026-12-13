# ExitCheck — TEST_PLAN.md

> Companion to `BUILD_SPEC.md`. Test pyramid: **unit** (pure logic) → **integration** (live CoinGecko/Jupiter, marked `@live`) → **E2E** (Playwright, paper mode) → **judge dry-run** (manual, <90 s). Deadline context: submission Dec 15, 23:59 UTC.

---

## 1. Testing Strategy & Acceptance Gates

### Definition of Done

1. The core loop works on the deployed URL with a real Solana address: **address → holdings → size ladder → quote → receipt** (live signature *or* paper receipt).
2. Every displayed number carries provenance (provider + endpoint + as-of); estimates are labelled **ESTIMATE**, quotes labelled **QUOTE**.
3. Zero fabricated data: no fixture/mock value can render without a `MOCK DATA` badge; nulls render as "no data", never `0`.
4. Zero secrets anywhere (tree, history, bundle, logs).
5. A judge can run the project from the README cold in ≤ 10 minutes (paper mode, no wallet needed).
6. Demo dry-run completes the full story in **< 90 seconds**.

### Release Blockers (P0 — submission stops until fixed)

| ID | Blocker |
|---|---|
| B1 | Core loop broken on the live URL (any step of DoD #1) |
| B2 | Any leaked API key (DoD #4) |
| B3 | Fabricated or mislabelled data (fixture shown as live; estimate shown as quote) |
| B4 | Dead submission links (app, repo, video) or video > 3 min / private |
| B5 | README missing a required track section (setup, `.env.example`, "How Coingecko API is used", "How Solana is used", screenshots, new-work note) |
| B6 | Missing attribution on any data surface |
| B7 | Execute path requests a signature in paper mode (or vice versa without a label) |

### Test Environment Matrix

| Env | DATA_MODE | EXECUTION_MODE | Purpose |
|---|---|---|---|
| local dev | live | paper | default development |
| local test | fixture | paper | deterministic unit/E2E runs |
| preview (Netlify) | live | paper | judge-faithful rehearsal |
| production | live | paper *(or live for the recorded demo)* | judging |

---

## 2. CoinGecko Analyst API & Data Integrity Tests

### 2.1 Authentication smoke (run first, every session)

```bash
# A) Auth + liveness — expect HTTP 200
curl -sS -w "\nHTTP %{http_code}\n" "https://pro-api.coingecko.com/api/v3/ping" \
  -H "x-cg-pro-api-key: $COINGECKO_API_KEY"

# B) Usage guard — expect JSON with rate_limit_request_per_minute >= 500
#    (event keys may report plan:"Other" — assert capabilities, not the plan string)
curl -sS "https://pro-api.coingecko.com/api/v3/key" \
  -H "x-cg-pro-api-key: $COINGECKO_API_KEY" \
  | jq '{plan, rate_limit_request_per_minute, current_remaining_monthly_calls}'
```

**Pass criteria:** both 200; `current_remaining_monthly_calls` > 0. Log the counters at session start (budget tracking).

### 2.2 Negative auth tests (key/host pairing)

```bash
# Pro key against the demo root → expect 401 with Coingecko error 10010/10011
curl -sS -w "\nHTTP %{http_code}\n" "https://api.coingecko.com/api/v3/ping" \
  -H "x-cg-pro-api-key: $COINGECKO_API_KEY"

# Missing key → expect 401 with error code 10002
curl -sS -w "\nHTTP %{http_code}\n" "https://pro-api.coingecko.com/api/v3/ping"
```

**Pass criteria:** non-200 with a typed Coingecko error code; our client maps these to a clean UI error (never a crash, never silent fallback to fixtures).

### 2.3 Endpoint battery (live, `@live` integration tests)

```bash
WALLET=<SOLANA_ADDRESS_32B_B58>   # use a wallet with several SPL holdings
MINT=<SPL_MINT>                    # a long-tail token from the wallet
POOL=<POOL_ADDRESS>                # top pool returned for the mint

# 1 — wallet balances (Analyst+, Solana)
curl -sS "https://pro-api.coingecko.com/api/v3/onchain/wallets/$WALLET/balances?networks=solana" \
  -H "x-cg-pro-api-key: $COINGECKO_API_KEY"

# 2 — token snapshot
curl -sS "https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/$MINT" \
  -H "x-cg-pro-api-key: $COINGECKO_API_KEY"

# 3 — token info / authorities / holder distribution
curl -sS "https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/$MINT/info" \
  -H "x-cg-pro-api-key: $COINGECKO_API_KEY"

# 4 — top pools (exit venues)
curl -sS "https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/$MINT/pools" \
  -H "x-cg-pro-api-key: $COINGECKO_API_KEY"

# 5 — recent trades of the top pool (Analyst+ trading_period)
curl -sS "https://pro-api.coingecko.com/api/v3/onchain/networks/solana/pools/$POOL/trades?trading_period=24h" \
  -H "x-cg-pro-api-key: $COINGECKO_API_KEY"
```

**Pass criteria per response:**

- Schema assertions on required fields (e.g. `balances[].balance_raw`, `price_usd`, `value_usd`, `total_reserve_in_usd`).
- **Null preservation:** if upstream returns `price_usd: null`, domain type keeps `null`; unit test asserts the UI maps it to "no price".
- **Arithmetic sanity:** `balance * price_usd ≈ value_usd` within rounding tolerance (0.5%); failures logged as data-quality warnings, never silently corrected.
- **Consistency:** `mostLiquidPoolReserveUsd` from #1 matches the max reserve from #4 within tolerance when both exist.

### 2.4 Rate-limit, caching & stale-data behavior

| Test | Method | Pass criteria |
|---|---|---|
| Cache hit | Two identical `/api/wallet/{a}` calls within 15 s | second response `meta.mode="cached"`; upstream call counter increments once |
| Coalescing | 10 concurrent identical requests | exactly one upstream call (single-flight) |
| RPM guard | Burst 100 mixed requests in 5 s against app routes | zero upstream 429s (token bucket ≤ 400 RPM absorbs it); app stays 200 |
| 429 handling | Mock upstream 429 (test harness) | client backs off exponentially; UI shows stale banner with data age; **no invented numbers** |
| Stale-if-error | Mock upstream 5xx/timeout after a successful call | last cached snapshot served with `meta.mode="stale"` + `asOf` age label |
| No-cache miss | Cache empty + upstream down | explicit error state ("data unavailable, retry") — never an empty table pretending to be data |
| Credit accounting | Compare `/key` deltas across a scripted flow | happy path costs ≈6–12 credits as budgeted in BUILD_SPEC §2 |

### 2.5 Malformed / empty / adversarial payloads

- Empty wallet (valid address, zero holdings) → empty state, not an error.
- Token with no pools → `no-route` flag; ladder renders "no route data", not zeros.
- Truncated JSON / HTML error body from upstream → typed `UpstreamError`, safe UI error state.
- Huge `balance_raw` strings → never passed through `Number()` before formatting (use decimal-safe helpers).
- Fixture leakage guard: production build with `DATA_MODE=live` must fail to import `tests/fixtures/*` (unit test on the module graph) and the `MOCK DATA` badge component test must assert the badge renders **iff** `DATA_MODE=fixture`.

---

## 3. Solana Onchain & Wallet Integration Tests

### 3.1 Wallet lifecycle

| Case | Given | When | Then |
|---|---|---|---|
| Connect | Landing page | user clicks Connect → Phantom | address shown in `WalletBar`; portfolio loads |
| Account switch | connected | user switches account in wallet | app re-scopes to new address |
| Disconnect | connected | user disconnects | app returns to paste-address mode; cache for old wallet dropped |
| No extension | browser without wallet | user pastes address | **full read-only flow works** (judges may have no wallet) |
| Invalid input | landing | user pastes garbage | inline validation error (base58, 32 bytes) before any API call |

### 3.2 Network guardrails

- Expected network: `mainnet-beta` (`NEXT_PUBLIC_SOLANA_NETWORK`). If the wallet reports devnet/testnet → **blocking banner** and `ExecuteButton` disabled. No silent cross-network execution.
- Quote and execute routes reject mints that fail base58/32-byte validation server-side (defense in depth).

### 3.3 Transaction pipeline (execute route)

| Step | Test | Pass criteria |
|---|---|---|
| Quote build | `GET /order` with `taker` | serialized tx + `quoteId` + expiry (`lastValidBlockHeight` or `expireAt`) returned |
| Simulation | decode tx → `simulateTransaction` | `err === null`; units consumed logged; failure aborts before any signature request |
| Signing | hand base64 tx to wallet | wallet popup appears once; user-reject → "signature rejected" state, quote preserved |
| Confirmation | after signature | status polled to `confirmed/finalized`; receipt shows **predicted out vs actual out**, fee, `signature`, `https://solscan.io/tx/{sig}` link (manual click test) |
| Slippage/expiry | sign after quote expiry | clean requote flow, no stuck spinner; message: "quote expired — refreshed" |
| Fee failure | wallet with ~0 SOL | clear "insufficient SOL for fees" message; no partial state |
| Paper parity | `EXECUTION_MODE=paper` | identical UI flow, receipt labelled `PAPER`, **zero** signature requests anywhere (B7) |

### 3.4 Explorer & receipt verification

- Every completed execution (live or paper) renders a receipt block; live receipts include a Solscan link that resolves to the exact signature (manual click test in dry-run).
- Receipt numbers come from chain/quote responses only; predicted vs actual divergence > 1% renders a warning chip.

---

## 4. Functional End-to-End User Flows (Playwright, paper mode)

Run with `DATA_MODE=fixture` for determinism; repeat once with `DATA_MODE=live` against the preview deployment before recording the demo.

| # | Flow | Given | When | Then |
|---|---|---|---|---|
| E1 | First run, paste path | landing page, no wallet | paste valid address, submit | portfolio table renders ≥ 1 holding with provenance + attribution; load < 3 s warm |
| E2 | Invalid address | landing | paste "not-an-address" | inline error; zero API calls fired |
| E3 | Capacity ladder | portfolio loaded | select a holding | ladder shows 10/25/50/100% rows; every row labelled ESTIMATE; gap headline renders |
| E4 | Quote flow | ladder visible | pick 25% size | QuoteCard renders out amount, gap%, fee, router, expiry countdown; row flips to QUOTE |
| E5 | Execute (paper) | QuoteCard visible | click Execute | simulated receipt with predicted out; PAPER label; no wallet popup |
| E6 | Execute (live, manual) | preview build, `EXECUTION_MODE=live` | click Execute | exactly one wallet popup → confirmation → receipt with real signature + Explorer link |
| E7 | Expired quote | QuoteCard aged past expiry | click Execute | requote CTA; never sends stale tx |
| E8 | Rate-limit resilience | upstream 429 mocked | browse portfolio | stale banner + retry; numbers remain last-known with age label |
| E9 | Empty wallet | valid address, zero holdings | load | friendly empty state + paste-another CTA |
| E10 | Risk flags | token with live mint authority + top-10 > 60% | open token panel | `mint-authority` + `holder-concentration` flags with source links; `block`-severity chip visible before Execute |
| E11 | No-route honesty | token with no Jupiter route | request quote | explicit "no route for this size" — estimate row remains labelled ESTIMATE |
| E12 | Attribution sweep | any data screen | inspect | every panel carries the correct CoinGecko/GeckoTerminal attribution |

**E2E exit code is a release gate:** `pnpm test:e2e` green is required before video recording.

---

## 5. Security, Key Hygiene & Performance Audit

### 5.1 Secret hygiene (automated + manual)

```bash
# 1) Full-tree + history scan
gitleaks detect -v --redact

# 2) Manual history sweep for header-style leaks
git log --all -p | grep -nE "x-cg-(pro|demo)-api-key[\"']?\s*[:=]\s*\S" || echo "clean"

# 3) Build-bundle scan — run AFTER pnpm build
grep -rF "$COINGECKO_API_KEY" .next/static .next/server 2>/dev/null && echo "LEAK IN BUNDLE" || echo "clean"
grep -rF "$JUPITER_API_KEY" .next/static 2>/dev/null && echo "LEAK IN BUNDLE" || echo "clean"

# 4) Client-visibility audit
grep -rn "NEXT_PUBLIC_" .env* | grep -viE "network|mode" && echo "REVIEW: possible secret in client env" || echo "clean"
grep -rn "COINGECKO_API_KEY" app/ components/ | grep -v "api/" && echo "REVIEW: key referenced in client code" || echo "clean"
```

**Pass criteria:** all clean. `lib/env.ts` and `lib/coingecko/client.ts` import `server-only` (assert in code review). RPC key and Jupiter key are equally protected. Netlify env vars set in the Netlify UI/CLI only; `netlify env:pull` output never committed.

### 5.2 Application security basics

- API routes validate all params (base58/32-byte mints and addresses, enum whitelists) — no open proxy to CoinGecko/Jupiter.
- Rate limiting on `/api/*` per IP (in addition to the upstream bucket) so the demo URL cannot be drained by a stranger.
- CSP: `connect-src 'self'` for the client (all third-party traffic is server-side); wallet adapters use injected providers, not network calls.
- No secrets in logs: the fetch wrapper redacts auth headers before any structured logging.

### 5.3 Performance & responsiveness budgets

| Metric | Budget | Measurement |
|---|---|---|
| Portfolio load (warm cache) | p95 ≤ 3.0 s | 3× `curl -w "%{time_total}"` on `/api/wallet/{a}` + Playwright trace |
| Quote latency | p95 ≤ 2.0 s | quote route timing in logs |
| Execute relay (ex-chain confirmation) | ≤ 2.0 s | server timing before confirmation polling |
| First contentful paint (mobile) | ≤ 2.5 s | Lighthouse mobile on the deployed URL |
| Lighthouse mobile score | ≥ 80 | pre-submission run |
| Layout shift on data load | CLS < 0.1 | skeletons sized before data arrives |

```bash
# quick latency probe (run against preview)
for i in 1 2 3; do
  curl -s -o /dev/null -w "portfolio: %{time_total}s\n" "$PREVIEW_URL/api/wallet/$WALLET"
done
```

**Mobile pass:** 390 px viewport; table becomes cards; Execute button in thumb reach; no horizontal scroll; tap targets ≥ 44 px.

### 5.4 Judge demo dry-run checklist (< 90 seconds)

| Time | Beat | Verify |
|---|---|---|
| 0:00–0:10 | One sentence over the running product: "ExitCheck shows what your Solana long-tail wallet can actually route at your exit size — then lets you execute it." | no logo intro, no slides |
| 0:10–0:30 | Paste wallet → holdings + the **mark-vs-routable gap** headline | the "aha" number is on screen within 15 s |
| 0:30–0:50 | Select holding → size ladder (ESTIMATE rows) → pick 25% | quote card renders with gap%, fee, expiry |
| 0:50–1:15 | Execute (paper receipt or tiny live mainnet swap) → receipt + Explorer link | exactly one signature popup in live mode; predicted vs actual shown |
| 1:15–1:25 | Risk flags + provenance ("every number is sourced; estimates labelled") | attribution visible in frame |
| 1:25–1:30 | Close: why Solana (wallet + SPL + route execution live here), what's next | under 90 s; video edit ≤ 3 min total |

**Final rehearsal protocol:** record twice, keep the second take (published Superteam guidance). Watch the uploaded version back with audio before submitting — private/unwatched videos are a recurring failure mode.

### 5.5 Pre-submission sign-off

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e` all green on the release commit.
- [ ] §5.1 secret scans clean on the release commit **and** its history.
- [ ] Preview deployment passes E1–E12 once more with `DATA_MODE=live`.
- [ ] README cold-run verified by someone outside the team in ≤ 10 minutes.
- [ ] Video ≤ 3 min, link-viewable, watched back after upload.
- [ ] Earn submission links (app, repo, video) opened logged-out from a phone; status = **submitted** before Dec 15, 23:59 UTC.
