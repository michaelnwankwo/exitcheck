import { describe, expect, it } from 'vitest';

import {
  numOrNull,
  toHoldings,
  toPoolInfos,
  toTokenContext,
  toTokenSnapshot,
  toWalletSummary,
} from '../../lib/coingecko/transform';
import balancesFixture from '../fixtures/balances.sample.json';
import tokenInfoFixture from '../fixtures/token-info.sample.json';
import poolsFixture from '../fixtures/pools.sample.json';

describe('numOrNull', () => {
  it('keeps null/undefined/empty as null', () => {
    expect(numOrNull(null)).toBeNull();
    expect(numOrNull(undefined)).toBeNull();
    expect(numOrNull('')).toBeNull();
  });

  it('parses numeric strings and rejects garbage', () => {
    expect(numOrNull('42.5')).toBe(42.5);
    expect(numOrNull(7)).toBe(7);
    expect(numOrNull('abc')).toBeNull();
  });
});

describe('toWalletSummary', () => {
  it('maps totals and preserves nulls', () => {
    const summary = toWalletSummary(balancesFixture);
    expect(summary.totalValueUsd).toBeCloseTo(420.1, 6);
    expect(summary.totalHoldings).toBe(2);
    expect(toWalletSummary({}).totalValueUsd).toBeNull();
  });
});

describe('toHoldings', () => {
  const holdings = toHoldings(balancesFixture);

  it('maps both fixture holdings', () => {
    expect(holdings).toHaveLength(2);
  });

  it('preserves balance_raw as an exact string', () => {
    expect(holdings[0].balanceRaw).toBe('500000000');
    expect(typeof holdings[0].balanceRaw).toBe('string');
  });

  it('keeps missing prices as null — never 0', () => {
    const noPrice = holdings.find((h) => h.symbol === 'NOPRICE');
    expect(noPrice).toBeDefined();
    expect(noPrice?.priceUsd).toBeNull();
    expect(noPrice?.valueUsd).toBeNull();
    expect(noPrice?.mostLiquidPoolReserveUsd).toBeNull();
    expect(noPrice?.balance).toBeNull();
  });

  it('parses string prices and reserves into numbers', () => {
    expect(holdings[0].priceUsd).toBeCloseTo(0.00002, 8);
    expect(holdings[0].mostLiquidPoolReserveUsd).toBeCloseTo(25000.55, 2);
    expect(holdings[0].change24hPct).toBeCloseTo(-3.2, 4);
  });

  it('stamps provenance on every holding', () => {
    for (const h of holdings) {
      expect(h.provenance.provider).toBe('coingecko');
      expect(h.provenance.endpoint).toContain('/onchain/wallets/');
    }
  });

  it('returns [] for payloads without balances', () => {
    expect(toHoldings({ data: { attributes: {} } })).toEqual([]);
    expect(toHoldings(null)).toEqual([]);
  });
});

describe('toTokenContext', () => {
  it('maps authorities and holder distribution, preserving unknowns as null', () => {
    const ctx = toTokenContext(tokenInfoFixture);
    expect(ctx.mintAuthority).toBe('no');
    expect(ctx.freezeAuthority).toBeNull();
    expect(ctx.holdersCount).toBe(1420);
    expect(ctx.top10HolderPct).toBeCloseTo(22.4, 4);
    expect(ctx.gtScore).toBeCloseTo(61.5, 4);
    expect(ctx.gtVerified).toBe(false);
  });
});

describe('toPoolInfos', () => {
  it('maps pool attributes and dex relationship', () => {
    const pools = toPoolInfos(poolsFixture);
    expect(pools).toHaveLength(1);
    expect(pools[0].address).toBe('MOCKPOOL1111111111111111111111111111111111');
    expect(pools[0].reserveUsd).toBeCloseTo(25000.55, 2);
    expect(pools[0].volume24hUsd).toBeCloseTo(1234.56, 2);
    expect(pools[0].createdAt).toBe('2026-12-01T00:00:00Z');
    expect(pools[0].dex).toBe('mock-dex');
  });
});

describe('toTokenSnapshot', () => {
  it('assembles snapshot without inventing values', () => {
    const snapshot = toTokenSnapshot({
      mint: 'MOCKMINT11111111111111111111111111111111111',
      tokenRaw: { data: { attributes: { name: 'Mock Token', symbol: 'MOCK', price_usd: '1.5', volume_usd: { h24: '10' } } } },
      infoRaw: tokenInfoFixture,
      poolsRaw: poolsFixture,
    });
    expect(snapshot.priceUsd).toBe(1.5);
    expect(snapshot.volume24hUsd).toBe(10);
    expect(snapshot.marketCapUsd).toBeNull();
    expect(snapshot.context.mintAuthority).toBe('no');
    expect(snapshot.pools).toHaveLength(1);
  });
});
