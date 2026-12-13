/**
 * Pure transaction helpers — no environment access, safe for client and server.
 */
import { Transaction, VersionedTransaction } from '@solana/web3.js';

export type AnyTransaction = Transaction | VersionedTransaction;

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function deserializeTransaction(base64: string): AnyTransaction {
  const bytes = base64ToBytes(base64);
  try {
    return VersionedTransaction.deserialize(bytes);
  } catch {
    return Transaction.from(bytes);
  }
}

export function serializeTransaction(tx: AnyTransaction): string {
  return bytesToBase64(tx.serialize());
}
