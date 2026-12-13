import 'server-only';

import { getEnv } from './env';
import type { HoldingRow, TokenSnapshot } from './exit/types';
import { envelope, stamp, type ApiResponse } from './provenance';

function assertFixture(): void {
  if (getEnv().DATA_MODE !== 'fixture') {
    throw new Error('Fixture data is only available when DATA_MODE=fixture');
  }
}

const FIXTURE_PROVENANCE = [stamp('coingecko', 'FIXTURE /onchain/wallets/{address}/balances', true)];

export function fixtureWalletResponse(address: string): ApiResponse<{
  address: string;
  summary: { totalValueUsd: number | null; totalHoldings: number | null };
  holdings: HoldingRow[];
}> {
  assertFixture();
  const context = {
    mintAuthority: 'no',
    freezeAuthority: 'no',
    holdersCount: 1420,
    top10HolderPct: 22.4,
    gtScore: 61,
    gtVerified: false,
  };
  return envelope(
    {
      address,
      summary: { totalValueUsd: 1234.56, totalHoldings: 2 },
      holdings: [
        {
          mint: 'MOCKMINT11111111111111111111111111111111111',
          symbol: 'MOCKB',
          name: 'Mock Bonk (fixture)',
          decimals: 5,
          balanceRaw: '500000000',
          balance: 5000,
          priceUsd: 0.00002,
          valueUsd: 0.1,
          change24hPct: -3.2,
          mostLiquidPoolReserveUsd: 25000,
          provenance: FIXTURE_PROVENANCE[0],
          context,
        },
        {
          mint: 'MOCKMINT22222222222222222222222222222222222',
          symbol: 'MOCKC',
          name: 'Mock Coin (fixture)',
          decimals: 9,
          balanceRaw: '10000000000',
          balance: 10,
          priceUsd: 42,
          valueUsd: 420,
          change24hPct: 8.9,
          mostLiquidPoolReserveUsd: 950000,
          provenance: FIXTURE_PROVENANCE[0],
          context,
        },
      ],
    },
    'fixture',
    FIXTURE_PROVENANCE,
  );
}

export function fixtureTokenResponse(mint: string): ApiResponse<TokenSnapshot> {
  assertFixture();
  return envelope(
    {
      mint,
      name: 'Mock Token (fixture)',
      symbol: 'MOCK',
      image: null,
      decimals: 6,
      priceUsd: 1.23,
      change24hPct: -1.1,
      marketCapUsd: 1_000_000,
      fdvUsd: 1_200_000,
      volume24hUsd: 45_000,
      totalReserveUsd: 120_000,
      pools: [
        {
          address: 'MOCKPOOL1111111111111111111111111111111111',
          name: 'MOCK / SOL',
          reserveUsd: 120_000,
          volume24hUsd: 45_000,
          createdAt: '2026-12-01T00:00:00Z',
          dex: 'mock-dex',
        },
      ],
      context: {
        mintAuthority: 'no',
        freezeAuthority: 'no',
        holdersCount: 890,
        top10HolderPct: 18.2,
        gtScore: 55,
        gtVerified: false,
      },
    },
    'fixture',
    [stamp('coingecko', 'FIXTURE /onchain/networks/solana/tokens/{mint}', true)],
  );
}
