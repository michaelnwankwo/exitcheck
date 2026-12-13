import 'server-only';

import { Connection, type Transaction, type VersionedTransaction } from '@solana/web3.js';

import { getEnv } from '../env';

let connection: Connection | null = null;

export function getConnection(): Connection {
  if (!connection) {
    connection = new Connection(getEnv().SOLANA_RPC_URL, 'confirmed');
  }
  return connection;
}

export type AnyTransaction = Transaction | VersionedTransaction;

export interface SimulationResult {
  ok: boolean;
  error: string | null;
  unitsConsumed: number | null;
}

export async function simulateTransaction(tx: AnyTransaction): Promise<SimulationResult> {
  const sim = await getConnection().simulateTransaction(tx as never);
  return {
    ok: sim.value.err === null,
    error: sim.value.err === null ? null : JSON.stringify(sim.value.err),
    unitsConsumed: sim.value.unitsConsumed ?? null,
  };
}

export interface RelayResult {
  signature: string;
  confirmed: boolean;
  error: string | null;
}

export async function relaySignedTransaction(base64SignedTx: string): Promise<RelayResult> {
  const conn = getConnection();
  const raw = Buffer.from(base64SignedTx, 'base64');
  const signature = await conn.sendRawTransaction(raw, {
    skipPreflight: false,
    preflightCommitment: 'confirmed',
  });
  const latest = await conn.getLatestBlockhash('confirmed');
  const confirmation = await conn.confirmTransaction({ signature, ...latest }, 'confirmed');
  return {
    signature,
    confirmed: confirmation.value.err === null,
    error: confirmation.value.err === null ? null : JSON.stringify(confirmation.value.err),
  };
}
