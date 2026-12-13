import type { RiskContext, RiskFlag } from './types';

const NEW_POOL_HOURS = 72;

export function buildRiskFlags(ctx: RiskContext): RiskFlag[] {
  const flags: RiskFlag[] = [];

  if (ctx.priceUsd === null) {
    flags.push({
      id: 'no-price',
      severity: 'warn',
      title: 'No price data',
      detail: 'CoinGecko has no USD price for this token. Values cannot be computed — nothing is guessed.',
      source: 'GET /onchain/networks/solana/tokens/{mint} → price_usd (null)',
    });
  }

  if (ctx.routeFound === false) {
    flags.push({
      id: 'no-route',
      severity: 'block',
      title: 'No swap route',
      detail: 'Jupiter returned no route for this sell size. The token may be untradeable at this size.',
      source: 'GET /swap/v2/order → no quote',
    });
  }

  if (ctx.mintAuthority === null) {
    flags.push({
      id: 'mint-authority',
      severity: 'info',
      title: 'Mint authority unknown',
      detail: 'Authority state is unknown — treated as a warning, never assumed safe.',
      source: 'GET /onchain/networks/solana/tokens/{mint}/info → mint_authority (null)',
    });
  } else if (ctx.mintAuthority !== 'no') {
    flags.push({
      id: 'mint-authority',
      severity: 'warn',
      title: 'Mint authority is live',
      detail: `New supply can still be minted (authority: ${ctx.mintAuthority}).`,
      source: 'GET /onchain/networks/solana/tokens/{mint}/info → mint_authority',
    });
  }

  if (ctx.freezeAuthority === null) {
    flags.push({
      id: 'freeze-authority',
      severity: 'info',
      title: 'Freeze authority unknown',
      detail: 'Freeze authority state is unknown — treated as a warning, never assumed safe.',
      source: 'GET /onchain/networks/solana/tokens/{mint}/info → freeze_authority (null)',
    });
  } else if (ctx.freezeAuthority !== 'no') {
    flags.push({
      id: 'freeze-authority',
      severity: 'warn',
      title: 'Freeze authority is live',
      detail: `Token accounts can be frozen (authority: ${ctx.freezeAuthority}).`,
      source: 'GET /onchain/networks/solana/tokens/{mint}/info → freeze_authority',
    });
  }

  if (ctx.top10HolderPct !== null) {
    if (ctx.top10HolderPct >= 60) {
      flags.push({
        id: 'holder-concentration',
        severity: 'block',
        title: 'Top-10 holder concentration',
        detail: `Top 10 wallets hold ${ctx.top10HolderPct.toFixed(1)}% of supply. Exits can be dominated by large holders.`,
        source: 'GET /onchain/networks/solana/tokens/{mint}/info → holders.distribution_percentage.top_10',
      });
    } else if (ctx.top10HolderPct >= 40) {
      flags.push({
        id: 'holder-concentration',
        severity: 'warn',
        title: 'Elevated holder concentration',
        detail: `Top 10 wallets hold ${ctx.top10HolderPct.toFixed(1)}% of supply.`,
        source: 'GET /onchain/networks/solana/tokens/{mint}/info → holders.distribution_percentage.top_10',
      });
    }
  }

  if (ctx.totalReserveUsd !== null) {
    if (ctx.totalReserveUsd < 10_000) {
      flags.push({
        id: 'thin-liquidity',
        severity: 'block',
        title: 'Very thin liquidity',
        detail: `Total pool reserves ≈ $${fmt(ctx.totalReserveUsd)}. Large exits will move the price hard.`,
        source: 'GET /onchain/networks/solana/tokens/{mint} → total_reserve_in_usd',
      });
    } else if (ctx.totalReserveUsd < 50_000) {
      flags.push({
        id: 'thin-liquidity',
        severity: 'warn',
        title: 'Thin liquidity',
        detail: `Total pool reserves ≈ $${fmt(ctx.totalReserveUsd)}. Size your exit carefully.`,
        source: 'GET /onchain/networks/solana/tokens/{mint} → total_reserve_in_usd',
      });
    }
  }

  if (ctx.poolCreatedAt) {
    const ageMs = Date.now() - new Date(ctx.poolCreatedAt).getTime();
    if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < NEW_POOL_HOURS * 3600 * 1000) {
      flags.push({
        id: 'new-pool',
        severity: 'warn',
        title: 'Pool is less than 72h old',
        detail: `Main pool created ${ctx.poolCreatedAt}. New pools carry elevated risk.`,
        source: 'GET /onchain/networks/solana/tokens/{mint}/pools → pool_created_at',
      });
    }
  }

  if (ctx.quoteExpired) {
    flags.push({
      id: 'stale-quote',
      severity: 'warn',
      title: 'Quote is stale',
      detail: 'The quote passed its freshness window. Requote before executing.',
      source: 'GET /swap/v2/order → quote age',
    });
  }

  if (ctx.stale) {
    flags.push({
      id: 'stale-quote',
      severity: 'info',
      title: 'Serving cached data',
      detail: 'Upstream was unreachable; figures are last-known values with their original timestamps.',
      source: 'app cache (stale-if-error)',
    });
  }

  return flags;
}

function fmt(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}
