import { NextRequest, NextResponse } from 'next/server';

import { type CgResult, cgGet, CgError } from '@/lib/coingecko/client';
import { cgPaths } from '@/lib/coingecko/endpoints';
import { normalizeMint } from '@/lib/coingecko/mint';
import { classifyUpstream } from '@/lib/coingecko/resilience';
import { toTokenSnapshot } from '@/lib/coingecko/transform';
import { isFixtureMode } from '@/lib/env';
import { buildRiskFlags } from '@/lib/exit/risk-flags';
import type { RiskFlag, TokenSnapshot } from '@/lib/exit/types';
import { fixtureTokenResponse } from '@/lib/fixtures';
import { envelope, stamp, type Provenance, type ResponseMode } from '@/lib/provenance';
import { isSolanaAddress } from '@/lib/solana/address';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TOKEN_TTL_SECONDS = 30;
const INFO_TTL_SECONDS = 120;
const POOLS_TTL_SECONDS = 60;

type SettledResult = PromiseSettledResult<CgResult<unknown>>;

function statusOf(result: SettledResult): number | null {
  if (result.status === 'fulfilled') return 200;
  return result.reason instanceof CgError ? result.reason.status : null;
}

export async function GET(_req: NextRequest, { params }: { params: { mint: string } }) {
  const rawMint = params.mint;
  if (!isSolanaAddress(rawMint)) {
    return NextResponse.json(
      { error: { code: 'invalid_mint', message: 'Not a valid Solana mint (base58, 32 bytes).' } },
      { status: 400 },
    );
  }
  const mint = normalizeMint(rawMint);

  try {
    if (isFixtureMode()) {
      return NextResponse.json(fixtureTokenResponse(mint));
    }

    const settled = await Promise.allSettled([
      cgGet<unknown>(cgPaths.tokenData(mint), TOKEN_TTL_SECONDS),
      cgGet<unknown>(cgPaths.tokenInfo(mint), INFO_TTL_SECONDS),
      cgGet<unknown>(cgPaths.tokenPools(mint), POOLS_TTL_SECONDS),
    ]);

    const kind = classifyUpstream(settled.map((result) => ({ status: statusOf(result) })));
    if (kind === 'upstream') {
      return NextResponse.json(
        {
          error: {
            code: 'upstream_error',
            message: 'CoinGecko upstream unavailable — nothing was indexed for this request. Retry shortly.',
          },
        },
        { status: 502 },
      );
    }

    const [token, info, pools] = settled;
    const snapshot: TokenSnapshot = toTokenSnapshot({
      mint,
      tokenRaw: token.status === 'fulfilled' ? token.value.data : {},
      infoRaw: info.status === 'fulfilled' ? info.value.data : {},
      poolsRaw: pools.status === 'fulfilled' ? pools.value.data : {},
    });

    const fulfilled = settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    const provenance: Provenance[] = fulfilled.map((value) => value.provenance);
    if (provenance.length === 0) {
      provenance.push(stamp('coingecko', cgPaths.tokenData(mint)));
    }
    const modes = fulfilled.map((value) => value.mode);
    const mode: ResponseMode = modes.includes('stale')
      ? 'stale'
      : modes.includes('cached')
        ? 'cached'
        : 'live';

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
      envelope({ snapshot, flags, unindexed: kind === 'unindexed' }, mode, provenance),
    );
  } catch (err) {
    const status = err instanceof CgError ? 502 : 500;
    const message = err instanceof Error ? err.message : 'Unexpected upstream failure';
    return NextResponse.json({ error: { code: 'upstream_error', message } }, { status });
  }
}
