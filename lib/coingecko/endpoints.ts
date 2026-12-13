import 'server-only';

export const ALLOWED_PATH_PREFIXES = [
  '/onchain/',
  '/key',
  '/search',
  '/rwas/',
  '/coins/',
  '/simple/',
] as const;

export function assertAllowedPath(path: string): string {
  const bare = path.split('?')[0];
  const ok = ALLOWED_PATH_PREFIXES.some((prefix) => bare.startsWith(prefix));
  if (!ok) throw new Error(`CoinGecko path not allowlisted: ${bare}`);
  return path;
}

export const cgPaths = {
  walletBalances: (address: string) => `/onchain/wallets/${address}/balances?networks=solana`,
  walletPnl: (address: string) => `/onchain/wallets/${address}/pnl?networks=solana`,
  walletTrades: (address: string) =>
    `/onchain/networks/solana/wallets/${address}/trades?trading_period=24h`,
  tokenData: (mint: string) => `/onchain/networks/solana/tokens/${mint}`,
  tokenInfo: (mint: string) => `/onchain/networks/solana/tokens/${mint}/info`,
  tokenPools: (mint: string) => `/onchain/networks/solana/tokens/${mint}/pools`,
  topHolders: (mint: string, holders = 10) =>
    `/onchain/networks/solana/tokens/${mint}/top_holders?holders=${holders}`,
  poolTrades: (pool: string) => `/onchain/networks/solana/pools/${pool}/trades?trading_period=24h`,
  poolOhlcv: (pool: string, aggregate = 5, limit = 200) =>
    `/onchain/networks/solana/pools/${pool}/ohlcv/minute?aggregate=${aggregate}&limit=${limit}`,
  keyUsage: () => '/key',
  rwaList: () => '/rwas/list',
  rwaMarkets: () => '/rwas/markets',
  coinsMegafilter: (query: string) => `/coins/megafilter?${query}`,
  search: (query: string) => `/search?query=${encodeURIComponent(query)}`,
} as const;
