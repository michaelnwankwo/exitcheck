import { NextResponse } from 'next/server';

import { cgGet, CgError } from '@/lib/coingecko/client';
import { cgPaths } from '@/lib/coingecko/endpoints';
import { numOrNull, strOrNull } from '@/lib/coingecko/transform';
import { getEnv, isFixtureMode, isLiveExecution } from '@/lib/env';
import { getStore } from '@/lib/coingecko/cache';
import { cgBucket } from '@/lib/coingecko/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface UsageSnapshot {
  plan: string | null;
  rateLimitPerMinute: number | null;
  remainingMonthlyCalls: number | null;
  observedAt: string | null;
  error: string | null;
}

export async function GET() {
  const env = getEnv();
  let usage: UsageSnapshot = {
    plan: null,
    rateLimitPerMinute: null,
    remainingMonthlyCalls: null,
    observedAt: null,
    error: null,
  };

  try {
    const key = await cgGet<Record<string, unknown>>(cgPaths.keyUsage(), 60);
    usage = {
      plan: strOrNull(key.data.plan),
      rateLimitPerMinute: numOrNull(key.data.rate_limit_request_per_minute),
      remainingMonthlyCalls: numOrNull(key.data.current_remaining_monthly_calls),
      observedAt: key.asOf,
      error: null,
    };
  } catch (err) {
    usage = {
      ...usage,
      error: err instanceof CgError ? `CoinGecko /key unreachable (HTTP ${err.status})` : 'CoinGecko /key unreachable',
    };
  }

  return NextResponse.json({
    status: 'ok',
    time: new Date().toISOString(),
    dataMode: env.DATA_MODE,
    fixture: isFixtureMode(),
    executionMode: env.EXECUTION_MODE,
    liveExecution: isLiveExecution(),
    network: 'mainnet-beta',
    cacheStore: getStore().name,
    bucketTokensAvailable: cgBucket.available(),
    usage,
  });
}
