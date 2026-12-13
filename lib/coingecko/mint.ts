import { WSOL_MINT } from '../constants';

/**
 * CoinGecko's wallet-balances endpoint reports native SOL with the Solana
 * System Program address as its `address`. The onchain token/pool endpoints
 * and Jupiter only know the wrapped-SOL mint, so every upstream lookup must
 * normalize before calling out. The UI keeps showing "SOL".
 */
export const NATIVE_SOL_SYSTEM_ADDRESS = '11111111111111111111111111111111';

export function normalizeMint(mint: string): string {
  return mint === NATIVE_SOL_SYSTEM_ADDRESS ? WSOL_MINT : mint;
}

export function isNativeSolMint(mint: string): boolean {
  return mint === NATIVE_SOL_SYSTEM_ADDRESS || mint === WSOL_MINT;
}
