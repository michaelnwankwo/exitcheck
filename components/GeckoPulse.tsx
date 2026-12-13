/**
 * GeckoPulse — geometric CoinGecko-inspired gecko emblem with subtle
 * eye-blink (ambient), tail-sway (ambient) and tongue-flick (hover/active)
 * micro-motion. Pure inline SVG — no images, no dependencies.
 */

interface GeckoPulseProps {
  size?: number;
  /** Extra tongue-flick burst (e.g. on quote refresh). */
  active?: boolean;
  title?: string;
  className?: string;
}

export default function GeckoPulse({ size = 40, active = false, title = 'ExitCheck gecko', className = '' }: GeckoPulseProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={`gecko ${active ? 'gecko--flick' : ''} ${className}`}
    >
      <defs>
        <linearGradient id="gecko-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#A3E635" />
          <stop offset="100%" stopColor="#6FA82E" />
        </linearGradient>
      </defs>

      {/* tail */}
      <g className="gecko-tail">
        <path
          d="M20 38 C 10 40, 6 48, 12 52 C 16 55, 21 52, 19 48"
          fill="none"
          stroke="url(#gecko-body)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>

      {/* body + legs */}
      <path
        d="M22 24 C 32 18, 44 22, 47 32 C 49 39, 42 45, 33 44 C 25 43, 19 38, 19 32 Z"
        fill="url(#gecko-body)"
        opacity="0.9"
      />
      <path
        d="M27 43 L 24 50 M40 42 L 44 49 M25 25 L 18 21 M42 26 L 48 21"
        stroke="url(#gecko-body)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* head */}
      <circle cx="47" cy="27" r="9" fill="url(#gecko-body)" />

      {/* eyes */}
      <g className="gecko-eye">
        <circle cx="50.5" cy="24.5" r="3" fill="#0B0E11" />
        <circle cx="51.6" cy="23.6" r="1" fill="#C6F58A" />
      </g>
      <g className="gecko-eye" style={{ animationDelay: '0.12s' }}>
        <circle cx="44" cy="23.5" r="2.2" fill="#0B0E11" />
        <circle cx="44.8" cy="22.8" r="0.8" fill="#C6F58A" />
      </g>

      {/* tongue */}
      <path
        className="gecko-tongue"
        d="M55 28 C 58 28, 60 30, 61 31"
        fill="none"
        stroke="#EF4444"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * GeckoDash — the "gecko darting across the track" loading indicator used
 * while fetching wallet holdings or refreshing a Jupiter quote.
 */
export function GeckoDash({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="w-full" role="status" aria-label={label}>
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-ink-700/80">
        <span className="absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-gecko-400 animate-gecko-dash shadow-lime-glow" />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
