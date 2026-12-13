/** Small real-data depth bar: value/max of the CURRENT dataset only — never invented. */
export default function LiquidityBar({
  value,
  max,
  tone = 'lime',
}: {
  value: number | null;
  max: number;
  tone?: 'lime' | 'amber' | 'coral';
}) {
  if (value === null || max <= 0) {
    return (
      <div className="mt-1 flex h-1.5 w-full justify-start">
        <span className="text-[10px] text-zinc-600">—</span>
      </div>
    );
  }
  const pct = Math.max(3, Math.min(100, (value / max) * 100));
  const tones = {
    lime: 'bg-gecko-500/70',
    amber: 'bg-amber-500/70',
    coral: 'bg-red-500/70',
  } as const;
  return (
    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-ink-700/80" aria-hidden="true">
      <div className={`h-full rounded-full transition-[width] duration-500 ${tones[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
