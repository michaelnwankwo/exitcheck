'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { EXPECTED_NETWORK } from '@/lib/constants';
import { isWrongNetwork } from '@/lib/solana/wallet';
import { shortAddr } from '@/lib/format';

export default function WalletBar() {
  const { publicKey, connected, connecting, connect, disconnect, wallets, select } = useWallet();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const wrongNetwork = connected && isWrongNetwork();

  async function connectPhantom() {
    setError(null);
    try {
      const phantom = wallets.find((w) => w.adapter.name === 'Phantom');
      if (phantom) select(phantom.adapter.name);
      await connect();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wallet connection failed');
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {wrongNetwork ? (
        <span className="chip border-red-500/60 bg-red-500/10 text-red-300">
          Wrong network — switch wallet to {EXPECTED_NETWORK}
        </span>
      ) : null}
      {error ? <span className="chip border-red-500/60 bg-red-500/10 text-red-300">{error}</span> : null}
      {connected && publicKey ? (
        <>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => router.push(`/portfolio?address=${encodeURIComponent(publicKey.toBase58())}`)}
          >
            Analyze my wallet
          </button>
          <span className="chip border-ink-700 bg-ink-800 text-zinc-300" title={publicKey.toBase58()}>
            {shortAddr(publicKey.toBase58(), 4, 4)}
          </span>
          <button type="button" className="btn-secondary" onClick={() => disconnect()}>
            Disconnect
          </button>
        </>
      ) : (
        <button type="button" className="btn-primary" onClick={connectPhantom} disabled={connecting}>
          {connecting ? 'Connecting…' : 'Connect wallet'}
        </button>
      )}
      <Link href="/" className="btn-secondary">
        Home
      </Link>
    </div>
  );
}
