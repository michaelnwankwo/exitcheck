import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0B0E11',
          900: '#12161C',
          800: '#161B22',
          700: '#232A33',
          600: '#2E3742',
        },
        gecko: {
          300: '#C6F58A',
          400: '#A3E635',
          500: '#8DC63F',
          600: '#6FA82E',
          700: '#4E7A22',
        },
        signal: {
          amber: '#F59E0B',
          coral: '#EF4444',
          sky: '#38BDF8',
        },
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'lime-glow': '0 0 0 1px rgba(141, 198, 63, 0.25), 0 4px 24px -6px rgba(141, 198, 63, 0.25)',
        'card-tint': 'inset 0 1px 0 0 rgba(255,255,255,0.03), 0 8px 24px -12px rgba(0,0,0,0.6)',
      },
      keyframes: {
        'fade-slide-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'gecko-dash': {
          '0%': { left: '-10%', opacity: '0' },
          '12%': { opacity: '1' },
          '88%': { opacity: '1' },
          '100%': { left: '102%', opacity: '0' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
        shimmer: {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(200%)' },
        },
        'radar-spin': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'fade-slide-up': 'fade-slide-up 0.5s ease-out both',
        'gecko-dash': 'gecko-dash 1.15s linear infinite',
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
        shimmer: 'shimmer 2.6s linear infinite',
        'radar-spin': 'radar-spin 28s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
