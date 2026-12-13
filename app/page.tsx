'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import GeckoPulse from '@/components/GeckoPulse';
import Shell from '@/components/Shell';
import { isSolanaAddress } from '@/lib/solana/address';

export default function LandingPage() {
  const router = useRouter();
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = address.trim();
    if (!isSolanaAddress(value)) {
      setError('That is not a valid Solana address (base58, 32 bytes). Paste a wallet address to continue.');
      return;
    }
    setError(null);
    router.push(`/portfolio?address=${encodeURIComponent(value)}`);
  }

  return (
    <Shell>
      <section className="radar-grid pt-10 text-center">
        <div className="relative mx-auto mb-4 flex w-fit animate-fade-slide-up justify-center">
          <GeckoPulse size={88} title="ExitCheck gecko" />
        </div>
        <h1 className="relative mx-auto max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          See what your Solana long-tail holdings can actually route —
          <span className="text-gecko-400"> then exit with one signed swap.</span>
        </h1>
        <p className="relative mx-auto mt-4 max-w-xl text-sm leading-6 text-zinc-400">
          Your portfolio shows a marked value. ExitCheck shows what a real venue would pay at your chosen exit size —
          liquidity-aware estimates first, live Jupiter quotes on demand, and a simulated, wallet-signed execution loop.
          Read-only by default: paste any public address, no wallet needed.
        </p>
      </section>

      <section className="mx-auto mt-8 max-w-xl animate-fade-slide-up">
        <form onSubmit={submit} className="card">
          <label htmlFor="wallet-address" className="text-sm font-medium text-zinc-200">
            Solana wallet address
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="wallet-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1"
              className="num w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm outline-none transition-colors placeholder:text-zinc-600 focus:border-gecko-500 focus:ring-1 focus:ring-gecko-500/40"
              spellCheck={false}
              autoComplete="off"
            />
            <button type="submit" className="btn-primary shrink-0">
              Analyze wallet
            </button>
          </div>
          {error ? <p className="mt-2 text-sm text-red-300">{error}</p> : null}
          <p className="mt-2 text-xs text-zinc-500">
            No wallet extension required for analysis. Connect a wallet only when you want to execute the exit
            (<span className="num text-zinc-400">EXECUTION_MODE=live</span>).
          </p>
        </form>
      </section>

      <section className="stagger mx-auto mt-10 grid max-w-3xl gap-4 sm:grid-cols-3">
        <div className="card border-t-2 border-t-gecko-500/60">
          <h2 className="text-sm font-semibold text-zinc-200">Mark vs routable</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Every holding gets a 10/25/50/100% exit ladder. Heuristic rows say ESTIMATE; live venue quotes say QUOTE.
          </p>
        </div>
        <div className="card border-t-2 border-t-gecko-500/60">
          <h2 className="text-sm font-semibold text-zinc-200">Every number sourced</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Provenance (provider, endpoint, timestamp) on every figure. Missing data stays null — never{' '}
            <span className="num">$0.00</span>.
          </p>
        </div>
        <div className="card border-t-2 border-t-gecko-500/60">
          <h2 className="text-sm font-semibold text-zinc-200">Risk before execution</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Live mint/freeze authority, holder concentration, thin liquidity and pool age — flagged before you sign.
          </p>
        </div>
      </section>

      <section className="mx-auto mt-8 max-w-3xl text-center text-xs text-zinc-500">
        Built for the Long Tail hackathon (CoinGecko API × Superteam, Trading &amp; Financial Markets track).{' '}
        <Link href="/api/health" className="underline decoration-gecko-500/40 underline-offset-2 hover:text-gecko-300">
          /api/health
        </Link>
      </section>
    </Shell>
  );
}
