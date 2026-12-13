import type { Provenance } from '../provenance';

export type SizePct = 10 | 25 | 50 | 100;

export interface WalletSummary {
  totalValueUsd: number | null;
  totalHoldings: number | null;
}

export interface WalletHolding {
  mint: string;
  symbol: string;
  name: string | null;
  decimals: number;
  balanceRaw: string;
  balance: number | null;
  priceUsd: number | null;
  valueUsd: number | null;
  change24hPct: number | null;
  mostLiquidPoolReserveUsd: number | null;
  provenance: Provenance;
}

export interface TokenContext {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  holdersCount: number | null;
  top10HolderPct: number | null;
  gtScore: number | null;
  gtVerified: boolean | null;
}

export type HoldingRow = WalletHolding & { context: TokenContext | null };

export interface PoolInfo {
  address: string;
  name: string | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  createdAt: string | null;
  dex: string | null;
}

export interface TokenSnapshot {
  mint: string;
  name: string | null;
  symbol: string | null;
  image: string | null;
  decimals: number | null;
  priceUsd: number | null;
  change24hPct: number | null;
  marketCapUsd: number | null;
  fdvUsd: number | null;
  volume24hUsd: number | null;
  totalReserveUsd: number | null;
  pools: PoolInfo[];
  context: TokenContext;
}

export interface ExitCapacityRow {
  sizePct: SizePct;
  sellTokens: number;
  sellValueUsd: number;
  estImpactPct: number | null;
  estNetUsd: number | null;
  label: 'estimate' | 'quoted';
}

export interface QuoteCard {
  inputMint: string;
  outputMint: string;
  amountRaw: string;
  outAmountRaw: string;
  outAmountUsd: number | null;
  markValueUsd: number | null;
  gapPct: number | null;
  priceImpactPct: number | null;
  feeBps: number | null;
  router: string | null;
  quoteId: string;
  expiresAt: string | null;
  provenance: Provenance;
}

export type RiskFlagId =
  | 'mint-authority'
  | 'freeze-authority'
  | 'holder-concentration'
  | 'thin-liquidity'
  | 'new-pool'
  | 'stale-quote'
  | 'no-price'
  | 'no-route';

export interface RiskFlag {
  id: RiskFlagId;
  severity: 'info' | 'warn' | 'block';
  title: string;
  detail: string;
  source: string;
}

export interface RiskContext {
  priceUsd: number | null;
  totalReserveUsd: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  top10HolderPct: number | null;
  poolCreatedAt: string | null;
  quoteExpired: boolean;
  routeFound: boolean | null;
  stale: boolean;
}

export interface ExecutionReceipt {
  mode: 'paper' | 'live';
  signature: string | null;
  explorerUrl: string | null;
  confirmed: boolean;
  predictedOutRaw: string;
  predictedOutUsd: number | null;
  actualOutRaw: string | null;
  markValueUsd: number | null;
  note: string;
}
