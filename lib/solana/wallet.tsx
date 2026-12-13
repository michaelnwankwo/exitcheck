'use client';

import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare';
import { useMemo, type ReactNode } from 'react';

import { EXPECTED_NETWORK } from '../constants';

/**
 * The client-side wallet stack uses Solana's public mainnet RPC — it is not a
 * secret and is never the keyed SOLANA_RPC_URL (that one stays server-side).
 */
const PUBLIC_RPC = 'https://api.mainnet-beta.solana.com';

export function WalletProviders({ children }: { children: ReactNode }) {
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter()], []);
  return (
    <ConnectionProvider endpoint={PUBLIC_RPC}>
      <WalletProvider wallets={wallets} autoConnect={false}>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}

/** Best-effort network read from injected providers; null = unknown. */
export function readWalletNetwork(): string | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    phantom?: { solana?: { network?: string } };
    solflare?: { network?: string };
  };
  return w.phantom?.solana?.network ?? w.solflare?.network ?? null;
}

export function isWrongNetwork(): boolean {
  const network = readWalletNetwork();
  return network !== null && network !== EXPECTED_NETWORK;
}
