/** Tolerant mapping of Jupiter Swap V2 `/order` and `/execute` payloads. */
export interface JupiterOrder {
  swapMode?: string;
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold?: string;
  slippageBps?: number;
  priceImpactPct?: string;
  priceImpact?: number;
  routePlan?: Array<{
    percent?: number;
    bps?: number;
    usdValue?: number;
    swapInfo?: { label?: string; ammKey?: string; inputMint?: string; outputMint?: string };
  }>;
  feeMint?: string;
  feeBps?: number;
  platformFee?: { feeBps?: number; feeMint?: string };
  router?: string;
  transaction: string | null;
  requestId?: string;
  taker?: string | null;
  inUsdValue?: number | null;
  outUsdValue?: number | null;
  swapUsdValue?: number | null;
  mode?: string;
  swapType?: string;
  gasless?: boolean;
  lastValidBlockHeight?: number;
  expireAt?: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface JupiterExecuteResult {
  status?: string;
  signature?: string;
  totalOutputAmount?: string;
  outputAmountResult?: string;
  errorCode?: string;
  errorMessage?: string;
  [key: string]: unknown;
}
