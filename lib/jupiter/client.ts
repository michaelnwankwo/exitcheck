import 'server-only';

import { getEnv } from '../env';
import type { JupiterExecuteResult, JupiterOrder } from './types';

const BASE_URL = 'https://api.jup.ag/swap/v2';

export class JupiterError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'JupiterError';
  }
}

function authHeaders(): Record<string, string> {
  const key = getEnv().JUPITER_API_KEY;
  return key ? { 'x-api-key': key } : {};
}

export interface GetOrderParams {
  inputMint: string;
  outputMint: string;
  amountRaw: string;
  taker?: string;
}

export async function getOrder(params: GetOrderParams): Promise<JupiterOrder> {
  const query = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amountRaw,
  });
  if (params.taker) query.set('taker', params.taker);

  const res = await fetch(`${BASE_URL}/order?${query.toString()}`, {
    headers: authHeaders(),
    cache: 'no-store',
  });
  const text = await res.text();

  if (!res.ok) {
    let code: string | undefined;
    try {
      const parsed = JSON.parse(text) as { errorCode?: string; error?: string };
      code = parsed.errorCode ?? parsed.error;
    } catch {
      // non-JSON error body
    }
    throw new JupiterError(`Jupiter /order failed with HTTP ${res.status}`, res.status, code);
  }

  let order: JupiterOrder;
  try {
    order = JSON.parse(text) as JupiterOrder;
  } catch {
    throw new JupiterError('Jupiter /order returned malformed JSON', 502);
  }
  if (typeof order.outAmount !== 'string') {
    throw new JupiterError('Jupiter /order response missing outAmount', 502, 'malformed');
  }
  return order;
}

export async function executeOrder(params: {
  requestId: string;
  signedTransaction: string;
}): Promise<JupiterExecuteResult> {
  const res = await fetch(`${BASE_URL}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(params),
    cache: 'no-store',
  });
  const text = await res.text();
  let parsed: JupiterExecuteResult = {};
  try {
    parsed = JSON.parse(text) as JupiterExecuteResult;
  } catch {
    // keep empty result; caller falls back to RPC relay
  }
  if (!res.ok) {
    throw new JupiterError(
      `Jupiter /execute failed with HTTP ${res.status}`,
      res.status,
      typeof parsed.errorCode === 'string' ? parsed.errorCode : undefined,
    );
  }
  return parsed;
}
