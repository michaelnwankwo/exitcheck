import { describe, expect, it } from 'vitest';

import { USDC_MINT, WSOL_MINT } from '../../lib/constants';
import { isNativeSolMint, normalizeMint, NATIVE_SOL_SYSTEM_ADDRESS } from '../../lib/coingecko/mint';
import { classifyUpstream } from '../../lib/coingecko/resilience';
import { toHoldings } from '../../lib/coingecko/transform';

describe('normalizeMint', () => {
  it('maps the System Program address to the wrapped SOL mint', () => {
    expect(normalizeMint(NATIVE_SOL_SYSTEM_ADDRESS)).toBe(WSOL_MINT);
  });

  it('leaves every other mint untouched', () => {
    expect(normalizeMint(WSOL_MINT)).toBe(WSOL_MINT);
    expect(normalizeMint(USDC_MINT)).toBe(USDC_MINT);
    expect(normalizeMint('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')).toBe(
      'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    );
  });
});

describe('isNativeSolMint', () => {
  it('recognizes both native SOL address forms', () => {
    expect(isNativeSolMint(NATIVE_SOL_SYSTEM_ADDRESS)).toBe(true);
    expect(isNativeSolMint(WSOL_MINT)).toBe(true);
    expect(isNativeSolMint(USDC_MINT)).toBe(false);
  });
});

describe('classifyUpstream', () => {
  it('ok when every call succeeded', () => {
    expect(classifyUpstream([{ status: 200 }, { status: 200 }, { status: 200 }])).toBe('ok');
  });

  it('partial when some calls succeeded', () => {
    expect(classifyUpstream([{ status: 200 }, { status: 404 }, { status: 404 }])).toBe('partial');
    expect(classifyUpstream([{ status: 200 }, { status: 500 }, { status: 200 }])).toBe('partial');
  });

  it('unindexed only when every call was 404', () => {
    expect(classifyUpstream([{ status: 404 }, { status: 404 }, { status: 404 }])).toBe('unindexed');
  });

  it('upstream when nothing succeeded and a failure was not 404', () => {
    expect(classifyUpstream([{ status: 404 }, { status: 429 }, { status: 404 }])).toBe('upstream');
    expect(classifyUpstream([{ status: 404 }, { status: null }, { status: 404 }])).toBe('upstream');
    expect(classifyUpstream([{ status: 500 }, { status: 500 }, { status: 500 }])).toBe('upstream');
  });
});

describe('toHoldings native SOL normalization', () => {
  const payload = {
    data: {
      attributes: {
        balances: [
          {
            network: 'solana',
            address: NATIVE_SOL_SYSTEM_ADDRESS,
            token_type: 'native',
            name: 'Solana',
            symbol: 'SOL',
            decimals: 9,
            balance_raw: '2500000000',
            balance: '2.5',
            price_usd: '57.5',
            value_usd: '143.75',
            h24_price_change_percentage: '1.1',
            total_reserve_in_usd: null,
            coingecko_coin_id: 'solana',
          },
        ],
      },
    },
  };

  it('rewrites the System Program address to the wrapped SOL mint, keeping the SOL label', () => {
    const [holding] = toHoldings(payload);
    expect(holding.mint).toBe(WSOL_MINT);
    expect(holding.symbol).toBe('SOL');
    expect(holding.valueUsd).toBeCloseTo(143.75, 6);
    expect(holding.mostLiquidPoolReserveUsd).toBeNull();
  });
});
