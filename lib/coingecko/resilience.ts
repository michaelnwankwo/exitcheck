/**
 * Classifies the outcome of parallel upstream calls so partial data still
 * renders honestly instead of failing the whole request.
 *
 * - 'ok'        every call succeeded
 * - 'partial'   some succeeded (render what exists; missing parts stay null)
 * - 'unindexed' every call was 404 — the mint is not indexed yet
 * - 'upstream'  nothing succeeded and at least one failure was not 404
 *               (429/5xx/network) — the caller should surface an error
 */
export type UpstreamKind = 'ok' | 'partial' | 'unindexed' | 'upstream';

export interface UpstreamStatus {
  status: number | null;
}

export function classifyUpstream(results: UpstreamStatus[]): UpstreamKind {
  const fulfilled = results.filter((r) => r.status === 200).length;
  const notFound = results.filter((r) => r.status === 404).length;
  if (fulfilled === results.length) return 'ok';
  if (fulfilled > 0) return 'partial';
  if (notFound === results.length) return 'unindexed';
  return 'upstream';
}
