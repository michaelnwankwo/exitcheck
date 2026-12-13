import { ATTRIBUTION } from '@/lib/constants';

export default function Attribution({ compact = false }: { compact?: boolean }) {
  return (
    <p className={compact ? 'text-[11px] text-zinc-500' : 'mt-2 text-xs text-zinc-500'}>
      <a
        href={ATTRIBUTION.marketUrl}
        target="_blank"
        rel="noreferrer"
        className="underline decoration-gecko-500/40 underline-offset-2 transition-colors hover:text-gecko-300"
      >
        {ATTRIBUTION.market}
      </a>
      {' · '}
      <a
        href={ATTRIBUTION.onchainUrl}
        target="_blank"
        rel="noreferrer"
        className="underline decoration-gecko-500/40 underline-offset-2 transition-colors hover:text-gecko-300"
      >
        {ATTRIBUTION.onchain}
      </a>
    </p>
  );
}
