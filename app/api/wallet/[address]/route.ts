import { NextRequest, NextResponse } from 'next/server';

import { cgGet, CgError } from '@/lib/coingecko/client';
import { cgPaths } from '@/lib/coingecko/endpoints';
import { toHoldings, toTokenContext, toWalletSummary } from '@/lib/coingecko/transform';
import { isFixtureMode } from '@/lib/env';
import type { HoldingRow, WalletHolding } from '@/lib/exit/types';
import { fixtureWalletResponse } from '@/lib/fixtures';
import { envelope, type Provenance } from '@/lib/provenance';
import { isSolanaAddress } from '@/lib/solana/address';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ENRICH_LIMIT = 8;
const BALANCES_TTL_SECONDS = 15;
const INFO_TTL_SECONDS = 120;

async function enrichHolding(holding: WalletHolding): Promise<HoldingRow> {
  try {
    const info = await cgGet<unknown>(cgPaths.tokenInfo(holding.mint), INFO_TTL_SECONDS);
    return { ...holding, context: toTokenContext(info.data) };
  } catch {
    return { ...holding, context: null };
  }
}

export async function GET(_req: NextRequest, { params }: { params: { address: string } }) {
  const address = params.address;
  if (!isSolanaAddress(address)) {
    return NextResponse.json(
      { error: { code: 'invalid_address', message: 'Not a valid Solana address (base58, 32 bytes).' } },
      { status: 400 },
    );
  }

  try {
    if (isFixtureMode()) {
      return NextResponse.json(fixtureWalletResponse(address));
    }

    const balances = await cgGet<unknown>(cgPaths.walletBalances(address), BALANCES_TTL_SECONDS);
    const holdings = toHoldings(balances.data).sort(
      (a, b) => (b.valueUsd ?? Number.NEGATIVE_INFINITY) - (a.valueUsd ?? Number.NEGATIVE_INFINITY),
    );

    const rows: HoldingRow[] = await Promise.all(
      holdings.map((h, index) => (index < ENRICH_LIMIT ? enrichHolding(h) : Promise.resolve({ ...h, context: null }))),
    );

    const provenance: Provenance[] = [balances.provenance];
    return NextResponse.json(
      envelope(
        { address, summary: toWalletSummary(balances.data), holdings: rows },
        balances.mode,
        provenance,
      ),
    );
  } catch (err) {
    return upstreamError(err);
  }
}

function upstreamError(err: unknown): NextResponse {
  const status = err instanceof CgError ? 502 : 500;
  const message = err instanceof Error ? err.message : 'Unexpected upstream failure';
  return NextResponse.json({ error: { code: 'upstream_error', message } }, { status });
}
