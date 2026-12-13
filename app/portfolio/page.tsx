'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import HoldingsTable from '@/components/HoldingsTable';
import { ErrorMessage, ModeBadge, Skeleton, StaleBanner } from '@/components/Badges';
import Shell from '@/components/Shell';
import { buildExitRows } from '@/lib/exit/capacity';
import type { HoldingRow, WalletSummary } from '@/lib/exit/types';
import { fmtUsd, shortAddr } from '@/lib/format';
import type { ApiResponse } from '@/lib/provenance';
import { isSolanaAddress } from '@/lib/solana/address';

interface WalletPayload {
  address: string;
  summary: WalletSummary;
  holdings: HoldingRow[];
}

function PortfolioInner() {
  const searchParams = useSearchParams();
  const address = searchParams.get('address') ?? '';
  const valid = isSolanaAddress(address);

  const [data, setData] = useState<ApiResponse<WalletPayload> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nonce, setNonce] = useState(0);

  const load = useCallback(async () => {
    if (!valid) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/wallet/${encodeURIComponent(address)}`);
      const json = (await res.json()) as ApiResponse<WalletPayload> & {
        error?: { code: string; message: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? `Wallet lookup failed (HTTP ${res.status})`);
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wallet lookup failed');
    } finally {
      setLoading(false);
    }
  }, [address, valid]);

  useEffect(() => {
    void load();
  }, [load, nonce]);

  const holdings = data?.data.holdings ?? [];
  const sizedHoldings = holdings.filter((h) => buildExitRows(h).length > 0);
  const maxRoutable = sizedHoldings.reduce((acc, h) => {
    const full = buildExitRows(h).find((r) => r.sizePct === 100);
    return acc + (full?.estNetUsd ?? 0);
  }, 0);
  const totalReserves = holdings.reduce((acc, h) => acc + (h.mostLiquidPoolReserveUsd ?? 0), 0);
  const totalMarkedNum = holdings.reduce((acc, h) => acc + (h.valueUsd ?? 0), 0);
  const liqRatio = totalMarkedNum > 0 ? totalReserves / totalMarkedNum : null;
  const liqHealth =
    liqRatio === null ? null : liqRatio >= 3 ? { label: 'HIGH', tone: 'text-gecko-300 border-gecko-500/50 bg-gecko-500/10' } : liqRatio >= 1 ? { label: 'MODERATE', tone: 'text-amber-300 border-amber-500/50 bg-amber-500/10' } : { label: 'THIN', tone: 'text-red-300 border-red-500/50 bg-red-500/10' };

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Portfolio</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {valid ? (
              <>
                Wallet <span className="font-mono text-zinc-200">{shortAddr(address, 8, 8)}</span> · Solana mainnet
              </>
            ) : (
              'No valid wallet address provided.'
            )}
          </p>
        </div>
        {data ? <ModeBadge mode={data.meta.mode} /> : null}
      </div>

      {!valid ? (
        <div className="mt-6 card">
          <p className="text-sm text-zinc-300">
            Paste a valid Solana wallet address on the{' '}
            <a href="/" className="text-gecko-400 underline underline-offset-2">
              home page
            </a>{' '}
            to analyze it. Nothing is fetched without a valid address.
          </p>
        </div>
      ) : loading && !data ? (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : error ? (
        <div className="mt-6">
          <ErrorMessage message={error} onRetry={() => setNonce((n) => n + 1)} />
        </div>
      ) : data ? (
        <>
          {data.meta.mode === 'stale' ? (
            <div className="mt-4">
              <StaleBanner onRetry={() => setNonce((n) => n + 1)} />
            </div>
          ) : null}

          <div className="stagger mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card">
              <div className="text-xs text-zinc-500">Total marked value</div>
              <div className="num mt-1 text-2xl font-semibold text-zinc-100">{fmtUsd(data.data.summary.totalValueUsd)}</div>
            </div>
            <div className="card">
              <div className="text-xs text-zinc-500" title="Sum of ESTIMATE net at 100% exit size across sized holdings — heuristic, labelled">
                Est. max routable
              </div>
              <div className="num mt-1 text-2xl font-semibold text-gecko-400">{fmtUsd(maxRoutable)}</div>
              <div className="text-[11px] text-zinc-500">
                ESTIMATE · {sizedHoldings.length}/{holdings.length} holdings sized
              </div>
            </div>
            <div className="card">
              <div className="text-xs text-zinc-500" title="Sum of most-liquid-pool reserves ÷ sum of marked values">
                Liquidity health
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="num text-2xl font-semibold text-zinc-100">
                  {liqRatio === null ? '—' : `${liqRatio.toFixed(1)}×`}
                </span>
                {liqHealth ? <span className={`chip ${liqHealth.tone}`}>{liqHealth.label}</span> : null}
              </div>
              <div className="text-[11px] text-zinc-500">reserves ÷ marked value</div>
            </div>
            <div className="card">
              <div className="text-xs text-zinc-500">Data as of</div>
              <div className="num mt-1 text-sm font-medium text-zinc-200">
                {new Date(data.meta.asOf).toLocaleString()}
              </div>
              <div className="mt-1">
                <ModeBadge mode={data.meta.mode} />
              </div>
            </div>
          </div>

          <div className="mt-6">
            <HoldingsTable
              address={address}
              holdings={data.data.holdings}
              totalValueUsd={data.data.summary.totalValueUsd}
            />
          </div>
        </>
      ) : null}
    </Shell>
  );
}

export default function PortfolioPage() {
  return (
    <Suspense
      fallback={
        <Shell>
          <Skeleton className="h-64 w-full" />
        </Shell>
      }
    >
      <PortfolioInner />
    </Suspense>
  );
}
