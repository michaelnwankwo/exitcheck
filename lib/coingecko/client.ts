import 'server-only';

import { getEnv } from '../env';
import { stamp, type Provenance, type ResponseMode } from '../provenance';
import { cachedFetch } from './cache';
import { assertAllowedPath } from './endpoints';
import { cgBucket, singleFlight } from './rate-limit';

const BASE_URL = 'https://pro-api.coingecko.com/api/v3';

export class CgError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'CgError';
  }
}

export interface CgResult<T> {
  data: T;
  provenance: Provenance;
  mode: ResponseMode;
  asOf: string;
}

export async function cgGet<T = unknown>(path: string, ttlSeconds = 30): Promise<CgResult<T>> {
  assertAllowedPath(path);
  const env = getEnv();
  const url = `${BASE_URL}${path}`;

  return singleFlight(`cg:${path}`, async () => {
    const result = await cachedFetch<T>(`cg:${path}`, ttlSeconds, async () => {
      await cgBucket.take();
      const res = await fetch(url, {
        headers: { 'x-cg-pro-api-key': env.COINGECKO_API_KEY },
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new CgError(`CoinGecko request failed with HTTP ${res.status}`, res.status);
      }
      return (await res.json()) as T;
    });

    return {
      data: result.value,
      provenance: stamp('coingecko', path, result.cached),
      mode: result.mode,
      asOf: result.asOf,
    };
  });
}
