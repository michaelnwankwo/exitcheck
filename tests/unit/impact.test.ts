import { describe, expect, it } from 'vitest';

import { estimateImpactPct, estimateNetUsd } from '../../lib/exit/impact';

describe('estimateImpactPct', () => {
  it('returns null when either input is null', () => {
    expect(estimateImpactPct(null, 100)).toBeNull();
    expect(estimateImpactPct(50, null)).toBeNull();
    expect(estimateImpactPct(null, null)).toBeNull();
  });

  it('returns null for non-positive or non-finite reserves', () => {
    expect(estimateImpactPct(50, 0)).toBeNull();
    expect(estimateImpactPct(50, -10)).toBeNull();
    expect(estimateImpactPct(50, Number.NaN)).toBeNull();
    expect(estimateImpactPct(50, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('returns null for negative sell size', () => {
    expect(estimateImpactPct(-1, 100)).toBeNull();
  });

  it('computes the constant-product heuristic 100*S/(R+S)', () => {
    expect(estimateImpactPct(50, 100)).toBeCloseTo(33.3333, 3);
    expect(estimateImpactPct(100, 100)).toBeCloseTo(50, 6);
    expect(estimateImpactPct(10, 90)).toBeCloseTo(10, 6);
  });

  it('allows zero sell size with zero impact', () => {
    expect(estimateImpactPct(0, 100)).toBe(0);
  });

  it('is monotonically increasing in sell size', () => {
    const impacts = [1, 5, 10, 25, 50, 100].map((s) => estimateImpactPct(s, 100) ?? -1);
    for (let i = 1; i < impacts.length; i++) {
      expect(impacts[i]).toBeGreaterThan(impacts[i - 1]);
    }
  });

  it('approaches but never reaches 100%', () => {
    const huge = estimateImpactPct(1_000_000, 100);
    expect(huge).not.toBeNull();
    expect(huge as number).toBeLessThan(100);
  });
});

describe('estimateNetUsd', () => {
  it('returns null when impact is unknown', () => {
    expect(estimateNetUsd(100, null)).toBeNull();
  });

  it('subtracts estimated impact from the marked sell value', () => {
    expect(estimateNetUsd(100, 50)).toBeCloseTo(50, 6);
    expect(estimateNetUsd(200, 0)).toBeCloseTo(200, 6);
  });
});
