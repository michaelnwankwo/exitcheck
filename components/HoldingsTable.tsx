import Link from 'next/link';

import LiquidityBar from '@/components/LiquidityBar';
import type { HoldingRow } from '@/lib/exit/types';
import { fmtPct, fmtTokenAmount, fmtUsd, shortAddr } from '@/lib/format';
import { ATTRIBUTION } from '@/lib/constants';

function quickRiskChips(holding: HoldingRow): React.ReactNode[] {
  const chips: React.ReactNode[] = [];
  const ctx = holding.context;
  if (holding.priceUsd === null) {
    chips.push(
      <span key="no-price" className="chip border-amber-500/50 bg-amber-500/10 text-amber-300">
        no price
      </span>,
    );
  }
  if (ctx) {
    if (ctx.mintAuthority !== null && ctx.mintAuthority !== 'no') {
      chips.push(
        <span key="mint" className="chip border-amber-500/50 bg-amber-500/10 text-amber-300">
          mint live
        </span>,
      );
    }
    if (ctx.freezeAuthority !== null && ctx.freezeAuthority !== 'no') {
      chips.push(
        <span key="freeze" className="chip border-amber-500/50 bg-amber-500/10 text-amber-300">
          freeze live
        </span>,
      );
    }
    if (ctx.top10HolderPct !== null && ctx.top10HolderPct >= 60) {
      chips.push(
        <span key="conc" className="chip border-red-500/50 bg-red-500/10 text-red-300">
          top10 {ctx.top10HolderPct.toFixed(0)}%
        </span>,
      );
    }
    if (ctx.top10HolderPct !== null && ctx.top10HolderPct >= 40 && ctx.top10HolderPct < 60) {
      chips.push(
        <span key="conc-warn" className="chip border-amber-500/50 bg-amber-500/10 text-amber-300">
          top10 {ctx.top10HolderPct.toFixed(0)}%
        </span>,
      );
    }
  }
  return chips;
}

interface Props {
  address: string;
  holdings: HoldingRow[];
  totalValueUsd: number | null;
}

export default function HoldingsTable({ address, holdings, totalValueUsd }: Props) {
  if (holdings.length === 0) {
    return (
      <div className="card">
        <p className="text-sm text-zinc-300">This wallet holds no tokens on Solana (or none with data).</p>
        <p className="mt-1 text-xs text-zinc-500">
          Nothing is fabricated: CoinGecko returned an empty balance list for {shortAddr(address, 6, 6)}.
        </p>
      </div>
    );
  }

  const maxReserve = Math.max(...holdings.map((h) => h.mostLiquidPoolReserveUsd ?? 0), 0);

  return (
    <div className="space-y-3">
      {/* desktop table */}
      <div className="card hidden overflow-x-auto p-0 md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-ink-700 text-xs uppercase tracking-wide text-zinc-500">
              <th className="px-4 py-3">Token</th>
              <th className="px-4 py-3 text-right">Balance</th>
              <th className="px-4 py-3 text-right">Mark value</th>
              <th className="px-4 py-3 text-right">Share</th>
              <th className="px-4 py-3 text-right">24h</th>
              <th className="px-4 py-3 text-right">Pool liquidity</th>
              <th className="px-4 py-3">Risk</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="stagger">
            {holdings.map((h) => {
              const share = h.valueUsd !== null && totalValueUsd ? (h.valueUsd / totalValueUsd) * 100 : null;
              return (
                <tr key={h.mint} className="border-b border-ink-800/80 last:border-0 hover:bg-gecko-500/5">
                  <td className="px-4 py-3">
                    <div className="font-medium text-zinc-100">{h.symbol}</div>
                    <div className="text-xs text-zinc-500" title={h.mint}>
                      {shortAddr(h.mint)}
                    </div>
                  </td>
                  <td className="num px-4 py-3 text-right text-xs">{fmtTokenAmount(h.balance)}</td>
                  <td className="num px-4 py-3 text-right">{fmtUsd(h.valueUsd)}</td>
                  <td className="num px-4 py-3 text-right">{fmtPct(share)}</td>
                  <td
                    className={`num px-4 py-3 text-right ${(h.change24hPct ?? 0) >= 0 ? 'text-gecko-400' : 'text-red-300'}`}
                  >
                    {fmtPct(h.change24hPct)}
                  </td>
                  <td className="px-4 py-3 text-right" title={`${ATTRIBUTION.onchain}`}>
                    <span className="num">{fmtUsd(h.mostLiquidPoolReserveUsd)}</span>
                    <LiquidityBar value={h.mostLiquidPoolReserveUsd} max={maxReserve} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">{quickRiskChips(h)}</div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/exit/${h.mint}?address=${encodeURIComponent(address)}`} className="btn-secondary">
                      Plan exit →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* mobile cards */}
      <div className="stagger space-y-3 md:hidden">
        {holdings.map((h) => {
          const share = h.valueUsd !== null && totalValueUsd ? (h.valueUsd / totalValueUsd) * 100 : null;
          return (
            <div key={h.mint} className="card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium">{h.symbol}</div>
                  <div className="text-xs text-zinc-500" title={h.mint}>
                    {shortAddr(h.mint)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="num">{fmtUsd(h.valueUsd)}</div>
                  <div className="num text-xs text-zinc-500">share {fmtPct(share)}</div>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-400">
                <div>
                  <dt className="text-zinc-500">Balance</dt>
                  <dd className="num">{fmtTokenAmount(h.balance)}</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">24h</dt>
                  <dd className={`num ${(h.change24hPct ?? 0) >= 0 ? 'text-gecko-400' : 'text-red-300'}`}>
                    {fmtPct(h.change24hPct)}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Pool liquidity</dt>
                  <dd className="num">{fmtUsd(h.mostLiquidPoolReserveUsd)}</dd>
                  <LiquidityBar value={h.mostLiquidPoolReserveUsd} max={maxReserve} />
                </div>
                <div>
                  <dt className="text-zinc-500">Risk</dt>
                  <dd className="flex flex-wrap gap-1">{quickRiskChips(h)}</dd>
                </div>
              </dl>
              <Link
                href={`/exit/${h.mint}?address=${encodeURIComponent(address)}`}
                className="btn-primary mt-3 w-full"
              >
                Plan exit →
              </Link>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-zinc-500">
        Prices and marked values: {ATTRIBUTION.market}. Liquidity reserves: {ATTRIBUTION.onchain}. Pool liquidity is the
        most-liquid-pool reserve reported per holding.
      </p>
    </div>
  );
}
