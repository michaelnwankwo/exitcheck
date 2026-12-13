'use client';

import { useEffect, useState } from 'react';

import GeckoPulse from '@/components/GeckoPulse';

/** Shape of /api/health — all real loaded state, zero fabricated figures. */
interface HealthState {
  status: string;
  dataMode: string;
  fixture: boolean;
  executionMode: string;
  liveExecution: boolean;
  network: string;
  cacheStore: string;
  bucketTokensAvailable: number;
  usage: {
    plan: string | null;
    rateLimitPerMinute: number | null;
    remainingMonthlyCalls: number | null;
    error: string | null;
  };
}

function Pill({ tone, children, title }: { tone: 'lime' | 'amber' | 'coral' | 'slate'; children: React.ReactNode; title?: string }) {
  const tones = {
    lime: 'border-gecko-500/50 bg-gecko-500/10 text-gecko-300',
    amber: 'border-amber-500/50 bg-amber-500/10 text-amber-300',
    coral: 'border-red-500/50 bg-red-500/10 text-red-300',
    slate: 'border-ink-700 bg-ink-800 text-zinc-400',
  } as const;
  return (
    <span className={`chip ${tones[tone]}`} title={title}>
      {children}
    </span>
  );
}

export default function MarketPulseStrip() {
  const [health, setHealth] = useState<HealthState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((res) => res.json())
      .then((json: HealthState) => {
        if (!cancelled) setHealth(json);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const tokens = health?.bucketTokensAvailable ?? null;
  const meterPct = tokens === null ? null : Math.max(4, Math.min(100, (tokens / 40) * 100));
  const remaining = health?.usage.remainingMonthlyCalls ?? null;

  return (
    <div className="border-b border-ink-800/80 bg-ink-900/60">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-1.5 text-[11px] sm:px-6">
        <span className="flex items-center gap-1.5 text-zinc-400">
          <GeckoPulse size={16} title="ExitCheck" />
          <span className="font-semibold tracking-wide text-zinc-200">MARKET PULSE</span>
        </span>

        <Pill tone="lime" title="Expected cluster: Solana mainnet-beta">
          <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-gecko-400 animate-pulse-soft" />
          SOLANA MAINNET
        </Pill>

        {health ? (
          <Pill tone={health.fixture ? 'coral' : 'lime'} title="DATA_MODE from /api/health">
            DATA {health.fixture ? 'FIXTURE' : health.dataMode.toUpperCase()}
          </Pill>
        ) : (
          <Pill tone="slate">DATA —</Pill>
        )}

        {health ? (
          <Pill tone={health.liveExecution ? 'lime' : 'slate'} title="EXECUTION_MODE from /api/health">
            EXEC {health.executionMode.toUpperCase()}
          </Pill>
        ) : (
          <Pill tone="slate">EXEC —</Pill>
        )}

        <span className="flex items-center gap-2 text-zinc-500" title="Server-side CoinGecko budget from /api/health">
          <span className="hidden sm:inline">API</span>
          <span className="relative h-1.5 w-20 overflow-hidden rounded-full bg-ink-700/80">
            {meterPct === null ? null : (
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-gecko-500/80 transition-[width] duration-700"
                style={{ width: `${meterPct}%` }}
              />
            )}
            <span className="telemetry-shimmer absolute inset-0" />
          </span>
          <span className="num text-zinc-400">
            {failed ? 'unreachable' : remaining !== null ? `${remaining.toLocaleString('en-US')} calls left` : '—'}
          </span>
        </span>

        <span className="ml-auto hidden items-center gap-2 text-zinc-600 md:flex">
          <span className="num">
            {health?.usage.rateLimitPerMinute ? `${health.usage.rateLimitPerMinute} RPM` : '—'}
          </span>
          <span>·</span>
          <span>{health ? (health.cacheStore === 'redis' ? 'redis cache' : 'memory cache') : '—'}</span>
        </span>
      </div>
    </div>
  );
}
