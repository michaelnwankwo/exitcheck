'use client';

import LiquidityBar from '@/components/LiquidityBar';
import type { ExitCapacityRow, SizePct } from '@/lib/exit/types';
import { fmtPct, fmtTokenAmount, fmtUsd } from '@/lib/format';

interface Props {
  rows: ExitCapacityRow[];
  selected: SizePct | null;
  quoted: SizePct[];
  onSelect: (row: ExitCapacityRow) => void;
  busy: boolean;
}

export default function ExitCapacityLadder({ rows, selected, quoted, onSelect, busy }: Props) {
  const maxNet = Math.max(...rows.map((r) => r.estNetUsd ?? 0), 0);

  return (
    <div className="card p-0">
      <div className="flex items-center justify-between border-b border-ink-700 px-4 py-3">
        <h2 className="text-sm font-semibold text-zinc-200">Exit-size ladder</h2>
        <span
          className="chip border-amber-500/60 bg-amber-500/10 text-amber-300"
          title="Constant-product heuristic on the most-liquid pool reserve. Live quotes replace these rows on selection."
        >
          ESTIMATE
        </span>
      </div>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-ink-800 text-xs uppercase tracking-wide text-zinc-500">
            <th className="px-4 py-2">Size</th>
            <th className="px-4 py-2 text-right">Sell amount</th>
            <th className="px-4 py-2 text-right">At mark</th>
            <th className="px-4 py-2 text-right">Est. impact</th>
            <th className="px-4 py-2 text-right">Est. net</th>
            <th className="px-4 py-2" />
          </tr>
        </thead>
        <tbody className="stagger">
          {rows.map((row) => {
            const isSelected = selected === row.sizePct;
            const isQuoted = quoted.includes(row.sizePct);
            return (
              <tr
                key={row.sizePct}
                className={`border-b border-ink-800/80 last:border-0 ${
                  isSelected ? 'bg-gecko-500/10' : 'hover:bg-gecko-500/5'
                }`}
              >
                <td className="px-4 py-2 font-medium">
                  <span className="num">{row.sizePct}%</span>
                  {isQuoted ? (
                    <span className="chip ml-2 border-gecko-500/60 bg-gecko-500/10 text-gecko-300">QUOTED</span>
                  ) : null}
                </td>
                <td className="num px-4 py-2 text-right text-xs">{fmtTokenAmount(row.sellTokens)}</td>
                <td className="num px-4 py-2 text-right">{fmtUsd(row.sellValueUsd)}</td>
                <td className="num px-4 py-2 text-right text-amber-300">{fmtPct(row.estImpactPct, 2)}</td>
                <td className="num px-4 py-2 text-right">
                  {fmtUsd(row.estNetUsd)}
                  <LiquidityBar value={row.estNetUsd} max={maxNet} tone={isQuoted ? 'lime' : 'amber'} />
                </td>
                <td className="px-4 py-2 text-right">
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => onSelect(row)}>
                    {busy && isSelected ? 'Quoting…' : 'Get quote'}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-ink-800 px-4 py-2 text-[11px] text-zinc-500">
        Impact heuristic: <span className="num">100·S/(R+S)</span> with S = sell size at mark and R = most-liquid
        pool reserve. Labeled ESTIMATE — a live venue quote (labeled QUOTE) supersedes it when you request one.
      </p>
    </div>
  );
}
