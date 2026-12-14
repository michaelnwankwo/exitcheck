'use client';

import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';

import Attribution from '@/components/Attribution';
import { ErrorMessage, ModeBadge, Skeleton, StaleBanner } from '@/components/Badges';
import ExecuteButton from '@/components/ExecuteButton';
import ExitCapacityLadder from '@/components/ExitCapacityLadder';
import GeckoPulse, { GeckoDash } from '@/components/GeckoPulse';
import QuoteCardView from '@/components/QuoteCard';
import RiskFlags from '@/components/RiskFlags';
import Shell from '@/components/Shell';
import { rowToAmountRaw, buildExitRows } from '@/lib/exit/capacity';
import { isNativeSolMint, normalizeMint } from '@/lib/coingecko/mint';
import type {
  ExecutionReceipt,
  ExitCapacityRow,
  HoldingRow,
  QuoteCard,
  RiskFlag,
  SizePct,
  TokenSnapshot,
  WalletSummary,
} from '@/lib/exit/types';
import { fmtNum, fmtPct, fmtTokenAmount, fmtUsd, shortAddr } from '@/lib/format';
import type { ApiResponse } from '@/lib/provenance';
import { isSolanaAddress } from '@/lib/solana/address';
import { USDC_MINT } from '@/lib/constants';

interface TokenPayload {
  snapshot: TokenSnapshot;
  flags: RiskFlag[];
  unindexed?: boolean;
}

interface WalletPayload {
  address: string;
  summary: WalletSummary;
  holdings: HoldingRow[];
}

interface QuotePayload {
  card: QuoteCard;
  transaction: string | null;
  outAmountRaw: string;
}

function ExitInner() {
  const params = useParams<{ mint: string }>();
  const search = useSearchParams();
  const rawMint = params.mint;
  const mint = normalizeMint(rawMint);
  const address = search.get('address') ?? '';
  const hasWallet = isSolanaAddress(address);

  const [token, setToken] = useState<ApiResponse<TokenPayload> | null>(null);
  const [wallet, setWallet] = useState<ApiResponse<WalletPayload> | null>(null);
  const [liveEnabled, setLiveEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  const [selectedRow, setSelectedRow] = useState<ExitCapacityRow | null>(null);
  const [quotedRows, setQuotedRows] = useState<SizePct[]>([]);
  const [quote, setQuote] = useState<{ card: QuoteCard; transaction: string | null } | null>(null);
  const [quotedAtMs, setQuotedAtMs] = useState(0);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<{ code: string; message: string } | null>(null);
  const [receipt, setReceipt] = useState<ExecutionReceipt | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const calls: Promise<Response>[] = [
        fetch(`/api/token/${encodeURIComponent(mint)}`),
        fetch('/api/health'),
      ];
      if (hasWallet) calls.push(fetch(`/api/wallet/${encodeURIComponent(address)}`));
      const [tokenRes, healthRes, walletRes] = await Promise.all(calls);

      const tokenJson = (await tokenRes.json()) as ApiResponse<TokenPayload> & {
        error?: { code: string; message: string };
      };
      if (!tokenRes.ok || !tokenJson.data) {
        throw new Error(tokenJson.error?.message ?? `Token lookup failed (HTTP ${tokenRes.status})`);
      }
      setToken(tokenJson);

      try {
        const healthJson = (await healthRes.json()) as { liveExecution?: boolean };
        setLiveEnabled(Boolean(healthJson.liveExecution));
      } catch {
        setLiveEnabled(false);
      }

      if (walletRes) {
        const walletJson = (await walletRes.json()) as ApiResponse<WalletPayload> & {
          error?: { code: string; message: string };
        };
        if (walletRes.ok && walletJson.data) setWallet(walletJson);
        else setWallet(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lookup failed');
    } finally {
      setLoading(false);
    }
  }, [mint, address, hasWallet]);

  useEffect(() => {
    void load();
  }, [load, nonce]);

  const holding = useMemo(
    () => wallet?.data.holdings.find((h) => normalizeMint(h.mint) === mint) ?? null,
    [wallet, mint],
  );
  const rows = useMemo(() => (holding ? buildExitRows(holding) : []), [holding]);
  const snapshot = token?.data.snapshot ?? null;
  const quoteStale = quote !== null && Date.now() - quotedAtMs > 30_000;
  const unindexed = token?.data.unindexed === true;
  const displaySymbol = isNativeSolMint(rawMint) ? 'SOL' : (snapshot?.symbol ?? shortAddr(mint));

  const flags: RiskFlag[] = useMemo(() => {
    const base = token?.data.flags ?? [];
    return quoteStale
      ? [
          ...base,
          {
            id: 'stale-quote',
            severity: 'warn',
            title: 'Quote is stale',
            detail: 'The venue quote passed its freshness window. Requote before executing.',
            source: 'GET /swap/v2/order → quote age',
          },
        ]
      : base;
  }, [token, quoteStale]);

  async function onSelectRow(row: ExitCapacityRow) {
    if (!holding) return;
    setSelectedRow(row);
    setQuote(null);
    setQuoteError(null);
    setReceipt(null);
    setQuoteLoading(true);
    try {
      const res = await fetch('/api/exit/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputMint: mint,
          outputMint: USDC_MINT,
          amountRaw: rowToAmountRaw(row, holding.balanceRaw, holding.decimals),
          markValueUsd: row.sellValueUsd,
        }),
      });
      const json = (await res.json()) as (ApiResponse<QuotePayload | null> & {
        error?: { code: string; message: string };
      });
      if (json.data) {
        setQuote({ card: json.data.card, transaction: json.data.transaction });
        setQuotedAtMs(Date.now());
        setQuotedRows((prev) => (prev.includes(row.sizePct) ? prev : [...prev, row.sizePct]));
      } else {
        setQuoteError({
          code: json.error?.code ?? 'no_route',
          message: json.error?.message ?? 'No route found for this sell size.',
        });
      }
    } catch (err) {
      setQuoteError({ code: 'quote_failed', message: err instanceof Error ? err.message : 'Quote failed' });
    } finally {
      setQuoteLoading(false);
    }
  }

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <nav className="text-xs text-zinc-500">
            <Link href="/" className="hover:text-zinc-300">
              Home
            </Link>
            {' / '}
            <Link href={`/portfolio?address=${encodeURIComponent(address)}`} className="hover:text-zinc-300">
              Portfolio
            </Link>
            {' / '}
            <span className="text-zinc-400">{displaySymbol}</span>
          </nav>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <GeckoPulse size={26} title="Exit plan" />
            Exit plan — {displaySymbol}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {isNativeSolMint(rawMint) ? 'Native SOL' : (snapshot?.name ?? 'Token')} · mint{' '}
            <span className="font-mono">{shortAddr(mint, 6, 6)}</span>
            {isNativeSolMint(rawMint) ? ' — venue quotes route via wrapped SOL' : ''}
          </p>
        </div>
        {token ? <ModeBadge mode={token.meta.mode} /> : null}
      </div>

      {loading && !token ? (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : error ? (
        <div className="mt-6">
          <ErrorMessage message={error} onRetry={() => setNonce((n) => n + 1)} />
        </div>
      ) : snapshot ? (
        <>
          {token && token.meta.mode === 'stale' ? (
            <div className="mt-4">
              <StaleBanner onRetry={() => setNonce((n) => n + 1)} />
            </div>
          ) : null}

          {unindexed ? (
            <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm text-amber-200">
              Unindexed token metadata — CoinGecko has not indexed this mint yet. Figures below come only from the
              wallet report; venue quotes still come live from Jupiter.
            </div>
          ) : null}

          <div className="stagger mt-4 grid gap-3 sm:grid-cols-4">
            <div className="card">
              <div className="text-xs text-zinc-500">Price</div>
              <div className="num mt-1 text-xl font-semibold">{fmtUsd(snapshot.priceUsd)}</div>
              <div className={`num text-xs ${(snapshot.change24hPct ?? 0) >= 0 ? 'text-gecko-400' : 'text-red-300'}`}>
                24h {fmtPct(snapshot.change24hPct)}
              </div>
            </div>
            <div className="card">
              <div className="text-xs text-zinc-500">Total pool reserves</div>
              <div className="num mt-1 text-xl font-semibold">{fmtUsd(snapshot.totalReserveUsd)}</div>
            </div>
            <div className="card">
              <div className="text-xs text-zinc-500">24h volume</div>
              <div className="num mt-1 text-xl font-semibold">{fmtUsd(snapshot.volume24hUsd)}</div>
            </div>
            <div className="card">
              <div className="text-xs text-zinc-500">Market cap / FDV</div>
              <div className="num mt-1 text-sm font-semibold">
                {fmtUsd(snapshot.marketCapUsd)} / {fmtUsd(snapshot.fdvUsd)}
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="card">
              <h2 className="text-sm font-semibold text-zinc-200">Token context</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-zinc-500">Mint authority</dt>
                  <dd className={snapshot.context.mintAuthority === 'no' ? 'text-gecko-400' : 'text-amber-300'}>
                    {snapshot.context.mintAuthority ?? 'unknown'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Freeze authority</dt>
                  <dd className={snapshot.context.freezeAuthority === 'no' ? 'text-gecko-400' : 'text-amber-300'}>
                    {snapshot.context.freezeAuthority ?? 'unknown'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Holders</dt>
                  <dd>{snapshot.context.holdersCount === null ? '—' : fmtNum(snapshot.context.holdersCount, 0)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Top-10 share</dt>
                  <dd>{fmtPct(snapshot.context.top10HolderPct)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">GeckoTerminal score</dt>
                  <dd>{snapshot.context.gtScore === null ? '—' : fmtNum(snapshot.context.gtScore, 0)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">GT verified</dt>
                  <dd>{snapshot.context.gtVerified === null ? '—' : snapshot.context.gtVerified ? 'yes' : 'no'}</dd>
                </div>
              </dl>
              <Attribution compact />
            </div>
            <div className="card">
              <h2 className="text-sm font-semibold text-zinc-200">Top pools (exit venues)</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {snapshot.pools.slice(0, 4).map((pool) => (
                  <li key={pool.address} className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-zinc-100">{pool.name ?? shortAddr(pool.address)}</div>
                      <div className="text-xs text-zinc-500">
                        {pool.dex ?? 'unknown dex'} · created {pool.createdAt ? pool.createdAt.slice(0, 10) : '—'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div>{fmtUsd(pool.reserveUsd)}</div>
                      <div className="text-xs text-zinc-500">24h vol {fmtUsd(pool.volume24hUsd)}</div>
                    </div>
                  </li>
                ))}
                {snapshot.pools.length === 0 ? <li className="text-zinc-500">No pools found for this mint.</li> : null}
              </ul>
              <Attribution compact />
            </div>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <RiskFlags flags={flags} />
            <div className="card">
              <h2 className="text-sm font-semibold text-zinc-200">Your position</h2>
              {holding ? (
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Balance</dt>
                    <dd className="font-mono">{fmtTokenAmount(holding.balance)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Mark value</dt>
                    <dd>{fmtUsd(holding.valueUsd)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Mark price</dt>
                    <dd>{fmtUsd(holding.priceUsd)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-sm text-zinc-400">
                  {hasWallet
                    ? 'This wallet does not hold this token — no exit can be sized. Nothing is fabricated.'
                    : 'Paste a wallet address on the home page (or connect one) to size your exit.'}
                </p>
              )}
            </div>
          </div>

          {holding ? (
            rows.length > 0 ? (
              <div className="mt-6">
                <ExitCapacityLadder
                  rows={rows}
                  selected={selectedRow?.sizePct ?? null}
                  quoted={quotedRows}
                  onSelect={(row) => void onSelectRow(row)}
                  busy={quoteLoading}
                />
              </div>
            ) : (
              <div className="mt-6 card">
                <p className="text-sm text-amber-300">
                  No price data for this holding — exit sizing is impossible without a mark. The value is shown as
                  &quot;No price&quot; and nothing is estimated.
                </p>
              </div>
            )
          ) : null}

          {quoteLoading ? (
            <div className="mt-3">
              <GeckoDash label="Fetching venue quote" />
            </div>
          ) : null}

          {quoteError ? (
            <div className="mt-4 card border-amber-500/40">
              <p className="text-sm text-amber-300">
                {quoteError.code === 'no_route' ? 'No route for this size.' : 'Quote error:'} {quoteError.message}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                The ESTIMATE rows above remain heuristics — no venue quote exists for this size.
              </p>
            </div>
          ) : null}

          {quote && holding ? (
            <div className="mt-4">
              <QuoteCardView
                card={quote.card}
                quotedAtMs={quotedAtMs}
                outSymbol="USDC"
                outDecimals={6}
                onRequote={() => selectedRow && void onSelectRow(selectedRow)}
              >
                <ExecuteButton
                  quote={quote.card}
                  amountRaw={rowToAmountRaw(selectedRow ?? rows[0], holding.balanceRaw, holding.decimals)}
                  inputMint={mint}
                  outputMint={USDC_MINT}
                  liveEnabled={liveEnabled}
                  onReceipt={setReceipt}
                />
              </QuoteCardView>
            </div>
          ) : null}

          {receipt ? (
            <div className="mt-4 card border-gecko-600/50">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-200">Receipt</h2>
                <span
                  className={`chip ${
                    receipt.mode === 'live'
                      ? 'border-gecko-600/60 bg-gecko-500/10 text-gecko-400'
                      : 'border-zinc-600 bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {receipt.mode === 'live' ? 'LIVE' : 'PAPER'}
                </span>
              </div>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Predicted out</dt>
                  <dd>{fmtTokenAmount(Number(receipt.predictedOutRaw) / 1e6)} USDC</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Actual out</dt>
                  <dd>
                    {receipt.actualOutRaw
                      ? `${fmtTokenAmount(Number(receipt.actualOutRaw) / 1e6)} USDC`
                      : 'not reported'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Mark value sold</dt>
                  <dd>{fmtUsd(receipt.markValueUsd)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Signature</dt>
                  <dd className="font-mono text-xs">
                    {receipt.signature && receipt.explorerUrl ? (
                      <a
                        href={receipt.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-gecko-400 underline underline-offset-2"
                      >
                        {shortAddr(receipt.signature, 8, 8)}
                      </a>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-zinc-500">{receipt.note}</p>
            </div>
          ) : null}

          <div className="mt-6">
            <Attribution />
          </div>
        </>
      ) : null}
    </Shell>
  );
}

export default function ExitPage() {
  return (
    <Suspense
      fallback={
        <Shell>
          <Skeleton className="h-64 w-full" />
        </Shell>
      }
    >
      <ExitInner />
    </Suspense>
  );
}
