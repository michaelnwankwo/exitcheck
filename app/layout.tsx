import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import './globals.css';
import Attribution from '@/components/Attribution';
import GeckoPulse from '@/components/GeckoPulse';
import MarketPulseStrip from '@/components/MarketPulseStrip';
import WalletBar from '@/components/WalletBar';
import { WalletProviders } from '@/lib/solana/wallet';

export const metadata: Metadata = {
  title: 'ExitCheck — Solana Long-Tail Exit Route Analyzer (CoinGecko Analyst)',
  description:
    'Automated liquidity-impact and exit-route analysis for Solana long-tail holdings: mark value vs routable value at your exit size, live Jupiter quotes and a signed swap loop. Data provided by CoinGecko Analyst API.',
  applicationName: 'ExitCheck',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0B0E11',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ink-950 text-zinc-100">
        <WalletProviders>
          <header className="radar-grid border-b border-ink-800">
            <div className="relative mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <a href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                <GeckoPulse size={28} title="ExitCheck home" />
                Exit<span className="text-gecko-400">Check</span>
              </a>
              <WalletBar />
            </div>
            <MarketPulseStrip />
          </header>
          {children}
          <footer className="border-t border-ink-800">
            <div className="mx-auto w-full max-w-5xl px-4 py-6 text-xs text-zinc-500 sm:px-6">
              <p>
                Read-only analysis by default. Paper mode signs nothing. Estimates are labelled ESTIMATE; live venue
                quotes are labelled QUOTE. Numbers are never fabricated — missing data renders as “No price”.
              </p>
              <Attribution />
            </div>
          </footer>
        </WalletProviders>
      </body>
    </html>
  );
}
