import type { RiskFlag } from '@/lib/exit/types';

const SEVERITY_STYLES: Record<RiskFlag['severity'], string> = {
  block: 'border-red-500/60 bg-red-500/10 text-red-300',
  warn: 'border-amber-500/60 bg-amber-500/10 text-amber-300',
  info: 'border-ink-600 bg-ink-800 text-zinc-300',
};

export default function RiskFlags({ flags }: { flags: RiskFlag[] }) {
  if (flags.length === 0) {
    return (
      <div className="card">
        <h2 className="text-sm font-semibold text-zinc-200">Risk flags</h2>
        <p className="mt-1 text-sm text-zinc-400">No risk flags on the data currently available.</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2 className="text-sm font-semibold text-zinc-200">Risk flags</h2>
      <ul className="mt-3 space-y-2">
        {flags.map((flag, index) => (
          <li key={`${flag.id}-${index}`} className="flex items-start gap-3">
            <span
              className={`chip shrink-0 uppercase tracking-wider ${SEVERITY_STYLES[flag.severity]}`}
            >
              {flag.severity}
            </span>
            <div>
              <div className="text-sm font-medium text-zinc-100">{flag.title}</div>
              <div className="text-sm text-zinc-400">{flag.detail}</div>
              <div className="mt-0.5 font-mono text-[11px] text-zinc-600">{flag.source}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
