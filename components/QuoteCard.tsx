'use client';

import { useEffect, useState } from 'react';

import GeckoPulse from '@/components/GeckoPulse';
import type { QuoteCard as QuoteCardType } from '@/lib/exit/types';
import { fmtPct, fmtUsd, shortAddr } from '@/lib/format';

const FRESH_SECONDS = 30;

interface Props {
  card: QuoteCardType;
  quotedAtMs: number;
  outSymbol: string;
  outDecimals: number;
  onRequote: () => void;
  children?: React.ReactNode;
}

export default function QuoteCard({ card, quotedAtMs, outSymbol, outDecimals, onRequote, children }: Props) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const ageSeconds = Math.max(0, Math.floor((nowMs - quotedAtMs) / 1000));
  const expired = ageSeconds > FRESH_SECONDS;
  const outTokens = Number(card.outAmountRaw) / 10 ** outDecimals;
  const freshnessPct = Math.min(100, (ageSeconds / FRESH_SECONDS) * 100);
  const countdownTone = expired ? 'bg-red-500/80' : ageSeconds > 20 ? 'bg-amber-500/80' : 'bg-gecko-500/80';
  const gapTone =
    (card.gapPct ?? 0) > 10 ? 'text-red-300' : (card.gapPct ?? 0) > 0 ? 'text-amber-300' : 'text-gecko-400';

  return (
    <div className={`card ${expired ? 'border-amber-500/50' : 'border-gecko-500/40'}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GeckoPulse key={`${quotedAtMs}-${card.quoteId}`} size={22} active title="Quote refreshed" />
          <span className="chip border-gecko-500/60 bg-gecko-500/10 text-gecko-300">QUOTE</span>
          <span className="text-xs text-zinc-500">
            Jupiter route · {card.router ?? 'unknown venue'} · id {shortAddr(card.quoteId, 6, 4)}
          </span>
        </div>
        {expired ? (
          <span className="chip border-amber-500/60 bg-amber-500/10 text-amber-300">
            STALE — <span className="num">{ageSeconds}s</span> old
          </span>
        ) : (
          <span className="num text-xs text-zinc-500">{ageSeconds}s ago</span>
        )}
      </div>

      {/* live freshness countdown */}
      <div className="countdown-track mt-2" aria-hidden="true">
        <div className={`countdown-fill ${countdownTone}`} style={{ width: `${freshnessPct}%` }} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <div className="text-xs text-zinc-500">You receive (venue quote)</div>
          <div className="num mt-1 text-xl font-semibold text-gecko-400">
            {outTokens.toLocaleString('en-US', { maximumFractionDigits: 4 })} {outSymbol}
          </div>
          <div className="num text-xs text-zinc-500">{fmtUsd(card.outAmountUsd)}</div>
        </div>
        <div>
          <div className="text-xs text-zinc-500">Mark value of what you sell</div>
          <div className="num mt-1 text-xl font-semibold">{fmtUsd(card.markValueUsd)}</div>
          <div className="text-xs text-zinc-500">from CoinGecko mark</div>
        </div>
        <div>
          <div className="text-xs text-zinc-500">Gap (mark − quote)/mark</div>
          <div className={`num mt-1 text-xl font-semibold ${gapTone}`}>
            {card.gapPct === null ? '—' : `${card.gapPct > 0 ? '+' : ''}${fmtPct(card.gapPct, 2)}`}
          </div>
          <div className="text-xs text-zinc-500">
            headline mark-vs-routable gap{card.gapPct !== null && card.gapPct > 0 ? ' — venue pays less than mark' : ''}
          </div>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-zinc-400 sm:grid-cols-4">
        <div>
          <dt className="text-zinc-500">Price impact</dt>
          <dd className="num">{fmtPct(card.priceImpactPct, 3)}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Fee</dt>
          <dd className="num">{card.feeBps === null ? '—' : `${card.feeBps} bps`}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Input</dt>
          <dd className="num text-xs">{shortAddr(card.inputMint)}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Output</dt>
          <dd className="num text-xs">{shortAddr(card.outputMint)}</dd>
        </div>
      </dl>

      {expired ? (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          <span>This quote is past its freshness window — requote before executing.</span>
          <button type="button" onClick={onRequote} className="btn-secondary shrink-0">
            Requote
          </button>
        </div>
      ) : null}

      <div className="mt-4">{children}</div>

      <p className="mt-2 text-[11px] text-zinc-500">
        Venue quote, not a guarantee of execution. Data provided by Jupiter routing; token marks via CoinGecko Analyst
        API.
      </p>
    </div>
  );
}
