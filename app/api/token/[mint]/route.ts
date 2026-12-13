import { NextRequest, NextResponse } from 'next/server';

import { cgGet, CgError } from '@/lib/coingecko/client';
import { cgPaths } from '@/lib/coingecko/endpoints';
import { toTokenSnapshot } from '@/lib/coingecko/transform';
import { isFixtureMode } from '@/lib/env';
import { buildRiskFlags } from '@/lib/exit/risk-flags';
import type { RiskFlag, TokenSnapshot } from '@/lib/exit/types';
import { fixtureTokenResponse } from '@/lib/fixtures';
import { envelope, type Provenance } from '@/lib/provenance';
import { isSolanaAddress } from '@/lib/solana/address';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TOKEN_TTL_SECONDS = 30;
const INFO_TTL_SECONDS = 120;
const POOLS_TTL_SECONDS = 60;

export async function GET(_req: NextRequest, { params }: { params: { mint: string } }) {
  const mint = params.mint;
  if (!isSolanaAddress(mint)) {
    return NextResponse.json(
      { error: { code: 'invalid_mint', message: 'Not a valid Solana mint (base58, 32 bytes).' } },
      { status: 400 },
    );
  }

  try {
    if (isFixtureMode()) {
      return NextResponse.json(fixtureTokenResponse(mint));
    }

    const [token, info, pools] = await Promise.all([
      cgGet<unknown>(cgPaths.tokenData(mint), TOKEN_TTL_SECONDS),
      cgGet<unknown>(cgPaths.tokenInfo(mint), INFO_TTL_SECONDS),
      cgGet<unknown>(cgPaths.tokenPools(mint), POOLS_TTL_SECONDS),
    ]);

    const snapshot: TokenSnapshot = toTokenSnapshot({
      mint,
      tokenRaw: token.data,
      infoRaw: info.data,
      poolsRaw: pools.data,
    });

    const provenance: Provenance[] = [token.provenance, info.provenance, pools.provenance];
    const mode = [token.mode, info.mode, pools.mode].includes('stale')
      ? 'stale'
      : ([token.mode, info.mode, pools.mode].includes('cached') ? 'cached' : 'live');

    const flags: RiskFlag[] = buildRiskFlags({
      priceUsd: snapshot.priceUsd,
      totalReserveUsd: snapshot.totalReserveUsd,
      mintAuthority: snapshot.context.mintAuthority,
      freezeAuthority: snapshot.context.freezeAuthority,
      top10HolderPct: snapshot.context.top10HolderPct,
      poolCreatedAt: snapshot.pools[0]?.createdAt ?? null,
      quoteExpired: false,
      routeFound: null,
      stale: mode === 'stale',
    });

    return NextResponse.json(
      envelope({ snapshot, flags }, mode, provenance),
    );
  } catch (err) {
    const status = err instanceof CgError ? 502 : 500;
    const message = err instanceof Error ? err.message : 'Unexpected upstream failure';
    return NextResponse.json({ error: { code: 'upstream_error', message } }, { status });
  }
}
