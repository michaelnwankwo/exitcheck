import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ExitCheck — Solana Long-Tail Exit Route Analyzer',
    short_name: 'ExitCheck',
    description:
      'Liquidity-impact and exit-route analysis for Solana long-tail holdings, powered by CoinGecko Analyst data.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0E11',
    theme_color: '#0B0E11',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
