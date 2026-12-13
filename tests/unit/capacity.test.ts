import { describe, expect, it } from 'vitest';

import { buildExitRows, rowToAmountRaw } from '../../lib/exit/capacity';

const holding = {
  balance: 5000,
  valueUsd: 1000,
  mostLiquidPoolReserveUsd: 25000,
};

describe('buildExitRows', () => {
  it('builds the 10/25/50/100 ladder for a sized holding', () => {
    const rows = buildExitRows(holding);
    expect(rows.map((r) => r.sizePct)).toEqual([10, 25, 50, 100]);
    expect(rows.every((r) => r.label === 'estimate')).toBe(true);
    expect(rows[0].sellValueUsd).toBeCloseTo(100, 6);
    expect(rows[3].sellValueUsd).toBeCloseTo(1000, 6);
    expect(rows[0].sellTokens).toBeCloseTo(500, 6);
  });

  it('computes estimate impact and net consistently', () => {
    const rows = buildExitRows(holding);
    for (const row of rows) {
      expect(row.estImpactPct).not.toBeNull();
      expect(row.estNetUsd).toBeCloseTo(row.sellValueUsd * (1 - (row.estImpactPct as number) / 100), 6);
    }
  });

  it('returns [] when the holding cannot be sized honestly', () => {
    expect(buildExitRows({ ...holding, valueUsd: null })).toEqual([]);
    expect(buildExitRows({ ...holding, balance: null })).toEqual([]);
    expect(buildExitRows({ ...holding, balance: null, valueUsd: null })).toEqual([]);
  });

  it('supports custom size ladders', () => {
    const rows = buildExitRows(holding, [100]);
    expect(rows).toHaveLength(1);
    expect(rows[0].sizePct).toBe(100);
  });
});

describe('rowToAmountRaw', () => {
  it('splits raw integer amounts exactly with BigInt', () => {
    const rows = buildExitRows(holding);
    expect(rowToAmountRaw(rows[1], '500000000', 5)).toBe('125000000');
    expect(rowToAmountRaw(rows[3], '500000000', 5)).toBe('500000000');
    expect(rowToAmountRaw(rows[0], '10000000000000000001', 9)).toBe('1000000000000000000');
  });
});
