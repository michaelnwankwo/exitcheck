export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';
export const EXPECTED_NETWORK = 'mainnet-beta';
export const SOLSCAN_TX_URL = (signature: string) => `https://solscan.io/tx/${signature}`;
export const ATTRIBUTION = {
  market: 'Data provided by CoinGecko Analyst API',
  marketUrl: 'https://www.coingecko.com/en/api',
  onchain: 'On-chain pools via GeckoTerminal',
  onchainUrl: 'https://www.geckoterminal.com',
} as const;
