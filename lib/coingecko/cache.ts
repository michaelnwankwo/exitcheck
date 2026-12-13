import 'server-only';

import { getEnv } from '../env';

export interface CacheStore {
  readonly name: 'memory' | 'redis';
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

class MemoryStore implements CacheStore {
  readonly name = 'memory' as const;
  private map = new Map<string, { value: string; expiresAt: number }>();
  private readonly maxEntries = 500;

  async get(key: string): Promise<string | null> {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.map.size >= this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    this.map.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }
}

class UpstashStore implements CacheStore {
  readonly name = 'redis' as const;

  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  async get(key: string): Promise<string | null> {
    try {
      const res = await fetch(`${this.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${this.token}` },
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { result?: string | null };
      return typeof json.result === 'string' ? json.result : null;
    } catch {
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    try {
      await fetch(`${this.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(value)}/ex/${ttlSeconds}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.token}` },
        cache: 'no-store',
      });
    } catch {
      // cache write failures are non-fatal
    }
  }
}

let storeInstance: CacheStore | null = null;

export function getStore(): CacheStore {
  if (storeInstance) return storeInstance;
  const env = getEnv();
  storeInstance =
    env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
      ? new UpstashStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)
      : new MemoryStore();
  return storeInstance;
}

interface CacheEntry<T> {
  v: T;
  fetchedAt: number;
}

export const STALE_WINDOW_SECONDS = 600;

export interface CachedResult<T> {
  value: T;
  cached: boolean;
  mode: 'live' | 'cached' | 'stale';
  asOf: string;
}

export async function cachedFetch<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
): Promise<CachedResult<T>> {
  const store = getStore();
  const raw = await store.get(key);
  let entry: CacheEntry<T> | null = null;
  if (raw) {
    try {
      entry = JSON.parse(raw) as CacheEntry<T>;
    } catch {
      entry = null;
    }
  }

  if (entry && Date.now() - entry.fetchedAt < ttlSeconds * 1000) {
    return {
      value: entry.v,
      cached: true,
      mode: 'cached',
      asOf: new Date(entry.fetchedAt).toISOString(),
    };
  }

  try {
    const value = await fetcher();
    const fresh: CacheEntry<T> = { v: value, fetchedAt: Date.now() };
    await store.set(key, JSON.stringify(fresh), STALE_WINDOW_SECONDS);
    return {
      value,
      cached: false,
      mode: 'live',
      asOf: new Date(fresh.fetchedAt).toISOString(),
    };
  } catch (err) {
    if (entry && Date.now() - entry.fetchedAt < STALE_WINDOW_SECONDS * 1000) {
      return {
        value: entry.v,
        cached: true,
        mode: 'stale',
        asOf: new Date(entry.fetchedAt).toISOString(),
      };
    }
    throw err;
  }
}
