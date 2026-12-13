export type Provider = 'coingecko' | 'geckoterminal' | 'jupiter' | 'solana-rpc';

export interface Provenance {
  provider: Provider;
  endpoint: string;
  fetchedAt: string;
  cached: boolean;
}

export type ResponseMode = 'live' | 'cached' | 'stale' | 'fixture';

export interface ApiResponse<T> {
  data: T;
  meta: {
    mode: ResponseMode;
    asOf: string;
    provenance: Provenance[];
  };
  error?: { code: string; message: string };
}

export function stamp(provider: Provider, endpoint: string, cached = false): Provenance {
  return { provider, endpoint, fetchedAt: new Date().toISOString(), cached };
}

export function envelope<T>(
  data: T,
  mode: ResponseMode,
  provenance: Provenance[],
  error?: { code: string; message: string },
): ApiResponse<T> {
  return {
    data,
    meta: { mode, asOf: new Date().toISOString(), provenance },
    ...(error ? { error } : {}),
  };
}

export function isoFromMs(ms: number): string {
  return new Date(ms).toISOString();
}
