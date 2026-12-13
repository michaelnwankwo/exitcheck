/**
 * Pure transforms from CoinGecko/GeckoTerminal JSON payloads to domain types.
 * Null-safe by contract: missing/unknown upstream values stay null — never 0.
 */
import { normalizeMint } from './mint';
import { stamp } from '../provenance';
import type {
  HoldingRow,
  PoolInfo,
  TokenContext,
  TokenSnapshot,
  WalletHolding,
  WalletSummary,
} from '../exit/types';

type Raw = Record<string, unknown>;

function asRecord(value: unknown): Raw | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function strOrNull(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value;
  return null;
}

function boolOrNull(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  return null;
}

function attributesOf(raw: unknown): Raw {
  const root = asRecord(raw);
  if (!root) return {};
  const direct = asRecord(root.attributes);
  if (direct) return direct;
  const nested = asRecord(root.data);
  return asRecord(nested?.attributes) ?? {};
}

const BALANCES_ENDPOINT = 'GET /onchain/wallets/{address}/balances';

export function toWalletSummary(raw: unknown): WalletSummary {
  const attrs = attributesOf(raw);
  return {
    totalValueUsd: numOrNull(attrs.total_value_usd),
    totalHoldings: numOrNull(attrs.total_holdings),
  };
}

export function toHoldings(raw: unknown): WalletHolding[] {
  const attrs = attributesOf(raw);
  return asArray(attrs.balances).flatMap((item) => {
    const b = asRecord(item);
    if (!b) return [];
    const mint = strOrNull(b.address);
    if (!mint) return [];
    return [
      {
        mint: normalizeMint(mint),
        symbol: strOrNull(b.symbol) ?? 'UNKNOWN',
        name: strOrNull(b.name),
        decimals: numOrNull(b.decimals) ?? 0,
        balanceRaw: strOrNull(b.balance_raw) ?? '0',
        balance: numOrNull(b.balance),
        priceUsd: numOrNull(b.price_usd),
        valueUsd: numOrNull(b.value_usd),
        change24hPct: numOrNull(b.h24_price_change_percentage),
        mostLiquidPoolReserveUsd: numOrNull(b.total_reserve_in_usd),
        provenance: stamp('coingecko', BALANCES_ENDPOINT),
      },
    ];
  });
}

export function toTokenContext(infoRaw: unknown): TokenContext {
  const attrs = attributesOf(infoRaw);
  const holders = asRecord(attrs.holders);
  const distribution = asRecord(holders?.distribution_percentage);
  return {
    mintAuthority: strOrNull(attrs.mint_authority),
    freezeAuthority: strOrNull(attrs.freeze_authority),
    holdersCount: numOrNull(holders?.count),
    top10HolderPct: numOrNull(distribution?.top_10),
    gtScore: numOrNull(attrs.gt_score),
    gtVerified: boolOrNull(attrs.gt_verified),
  };
}

export function toPoolInfos(poolsRaw: unknown): PoolInfo[] {
  return asArray(asRecord(poolsRaw)?.data).flatMap((item) => {
    const pool = asRecord(item);
    if (!pool) return [];
    const attrs = asRecord(pool.attributes) ?? {};
    const address = strOrNull(attrs.address);
    if (!address) return [];
    const volume = asRecord(attrs.volume_usd);
    const dexRel = asRecord(asRecord(pool.relationships)?.dex);
    const dexDataRaw = dexRel?.data;
    const dexData = Array.isArray(dexDataRaw) ? asRecord(dexDataRaw[0]) : asRecord(dexDataRaw);
    return [
      {
        address,
        name: strOrNull(attrs.name),
        reserveUsd: numOrNull(attrs.reserve_in_usd),
        volume24hUsd: numOrNull(volume?.h24),
        createdAt: strOrNull(attrs.pool_created_at),
        dex: strOrNull(dexData?.id),
      },
    ];
  });
}

export interface TokenSnapshotInput {
  mint: string;
  tokenRaw: unknown;
  infoRaw: unknown;
  poolsRaw: unknown;
}

export function toTokenSnapshot(input: TokenSnapshotInput): TokenSnapshot {
  const attrs = attributesOf(input.tokenRaw);
  const volume = asRecord(attrs.volume_usd);
  const change = asRecord(attrs.price_change_percentage);
  return {
    mint: input.mint,
    name: strOrNull(attrs.name),
    symbol: strOrNull(attrs.symbol),
    image: strOrNull(attrs.image_url),
    decimals: numOrNull(attrs.decimals),
    priceUsd: numOrNull(attrs.price_usd),
    change24hPct: numOrNull(change?.h24),
    marketCapUsd: numOrNull(attrs.market_cap_usd),
    fdvUsd: numOrNull(attrs.fdv_usd),
    volume24hUsd: numOrNull(volume?.h24),
    totalReserveUsd: numOrNull(attrs.total_reserve_in_usd),
    pools: toPoolInfos(input.poolsRaw),
    context: toTokenContext(input.infoRaw),
  };
}

export function toHoldingRow(holding: WalletHolding, infoRaw: unknown | null): HoldingRow {
  return {
    ...holding,
    context: infoRaw === null ? null : toTokenContext(infoRaw),
  };
}

export function toTopHolders(holdersRaw: unknown): Array<{
  rank: number | null;
  address: string | null;
  percentage: number | null;
  valueUsd: number | null;
}> {
  return asArray(attributesOf(holdersRaw).holders).flatMap((item) => {
    const h = asRecord(item);
    if (!h) return [];
    return [
      {
        rank: numOrNull(h.rank),
        address: strOrNull(h.address),
        percentage: numOrNull(h.percentage),
        valueUsd: numOrNull(h.value),
      },
    ];
  });
}
