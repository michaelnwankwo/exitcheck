import type { ResponseMode } from '@/lib/provenance';

export function MockBadge() {
  return (
    <span
      className="chip animate-pulse-soft border-red-500/60 bg-red-500/10 text-red-300"
      title="DATA_MODE=fixture — all figures are sample data"
    >
      MOCK DATA
    </span>
  );
}

export function ModeBadge({ mode }: { mode: ResponseMode }) {
  if (mode === 'fixture') return <MockBadge />;
  if (mode === 'stale') {
    return (
      <span
        className="chip border-amber-500/60 bg-amber-500/10 text-amber-300"
        title="Upstream unreachable — showing last-known values"
      >
        STALE
      </span>
    );
  }
  if (mode === 'cached') {
    return (
      <span className="chip border-ink-600 bg-ink-800 text-zinc-400" title="Served from cache">
        CACHED
      </span>
    );
  }
  return (
    <span className="chip border-gecko-500/50 bg-gecko-500/10 text-gecko-300" title="Fresh upstream data">
      <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-gecko-400 animate-pulse-soft" />
      LIVE
    </span>
  );
}

export function StaleBanner({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm text-amber-200">
      <span>
        Upstream data source was unreachable. Showing last-known values with their original timestamps — nothing is
        estimated.
      </span>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="btn-secondary shrink-0">
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-ink-800 ${className}`} />;
}

export function ErrorMessage({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card border-red-500/40">
      <p className="text-sm text-red-300">{message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="btn-secondary mt-3">
          Retry
        </button>
      ) : null}
    </div>
  );
}
