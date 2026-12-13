/**
 * Constant-product style impact heuristic for the ESTIMATE ladder rows.
 * Replaced by the live Jupiter quote's priceImpactPct once a quote exists.
 */
export function estimateImpactPct(sellUsd: number | null, reserveUsd: number | null): number | null {
  if (sellUsd === null || reserveUsd === null) return null;
  if (!Number.isFinite(sellUsd) || !Number.isFinite(reserveUsd)) return null;
  if (sellUsd < 0 || reserveUsd <= 0) return null;
  return (100 * sellUsd) / (reserveUsd + sellUsd);
}

export function estimateNetUsd(sellUsd: number, impactPct: number | null): number | null {
  if (impactPct === null) return null;
  return sellUsd * (1 - impactPct / 100);
}
