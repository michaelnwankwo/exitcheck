import { estimateImpactPct, estimateNetUsd } from './impact';
import type { ExitCapacityRow, SizePct, WalletHolding } from './types';

const DEFAULT_SIZES: SizePct[] = [10, 25, 50, 100];

/**
 * Builds the exit-size ladder. Returns [] when the holding cannot be sized
 * honestly (no price or no balance) — never fabricates numbers.
 */
export function buildExitRows(
  holding: Pick<WalletHolding, 'balance' | 'valueUsd' | 'mostLiquidPoolReserveUsd'>,
  sizes: SizePct[] = DEFAULT_SIZES,
): ExitCapacityRow[] {
  if (holding.balance === null || holding.valueUsd === null) return [];

  return sizes.map((sizePct) => {
    const fraction = sizePct / 100;
    const sellTokens = holding.balance === null ? 0 : holding.balance * fraction;
    const sellValueUsd = holding.valueUsd === null ? 0 : holding.valueUsd * fraction;
    const estImpactPct = estimateImpactPct(sellValueUsd, holding.mostLiquidPoolReserveUsd);
    return {
      sizePct,
      sellTokens,
      sellValueUsd,
      estImpactPct,
      estNetUsd: estimateNetUsd(sellValueUsd, estImpactPct),
      label: 'estimate',
    };
  });
}

export function rowToAmountRaw(row: ExitCapacityRow, balanceRaw: string, decimals: number): string {
  void decimals;
  const raw = BigInt(balanceRaw);
  return ((raw * BigInt(row.sizePct)) / 100n).toString();
}
