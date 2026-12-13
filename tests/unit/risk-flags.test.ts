import { describe, expect, it } from 'vitest';

import { buildRiskFlags } from '../../lib/exit/risk-flags';
import type { RiskContext } from '../../lib/exit/types';

const clean: RiskContext = {
  priceUsd: 1,
  totalReserveUsd: 500_000,
  mintAuthority: 'no',
  freezeAuthority: 'no',
  top10HolderPct: 10,
  poolCreatedAt: '2026-01-01T00:00:00Z',
  quoteExpired: false,
  routeFound: true,
  stale: false,
};

function ids(ctx: Partial<RiskContext>): string[] {
  return buildRiskFlags({ ...clean, ...ctx }).map((f) => f.id);
}

describe('buildRiskFlags', () => {
  it('returns no flags for a clean token', () => {
    expect(buildRiskFlags(clean)).toEqual([]);
  });

  it('flags no-price as warn', () => {
    const flags = buildRiskFlags({ ...clean, priceUsd: null });
    expect(flags.some((f) => f.id === 'no-price' && f.severity === 'warn')).toBe(true);
  });

  it('flags no-route as block', () => {
    const flags = buildRiskFlags({ ...clean, routeFound: false });
    expect(flags.some((f) => f.id === 'no-route' && f.severity === 'block')).toBe(true);
  });

  it('treats unknown mint authority as info and live authority as warn', () => {
    expect(
      buildRiskFlags({ ...clean, mintAuthority: null }).some(
        (f) => f.id === 'mint-authority' && f.severity === 'info',
      ),
    ).toBe(true);
    expect(
      buildRiskFlags({ ...clean, mintAuthority: '7xKXtg...' }).some(
        (f) => f.id === 'mint-authority' && f.severity === 'warn',
      ),
    ).toBe(true);
  });

  it('treats unknown freeze authority as info and live freeze as warn', () => {
    expect(ids({ freezeAuthority: null })).toContain('freeze-authority');
    expect(
      buildRiskFlags({ ...clean, freezeAuthority: '7xKXtg...' }).some(
        (f) => f.id === 'freeze-authority' && f.severity === 'warn',
      ),
    ).toBe(true);
  });

  it('escalates holder concentration: >=60 block, >=40 warn', () => {
    const severe = buildRiskFlags({ ...clean, top10HolderPct: 70 });
    expect(severe.some((f) => f.id === 'holder-concentration' && f.severity === 'block')).toBe(true);
    const moderate = buildRiskFlags({ ...clean, top10HolderPct: 50 });
    expect(moderate.some((f) => f.id === 'holder-concentration' && f.severity === 'warn')).toBe(true);
    expect(ids({ top10HolderPct: 10 })).not.toContain('holder-concentration');
  });

  it('escalates thin liquidity: <10k block, <50k warn', () => {
    const critical = buildRiskFlags({ ...clean, totalReserveUsd: 5_000 });
    expect(critical.some((f) => f.id === 'thin-liquidity' && f.severity === 'block')).toBe(true);
    const thin = buildRiskFlags({ ...clean, totalReserveUsd: 30_000 });
    expect(thin.some((f) => f.id === 'thin-liquidity' && f.severity === 'warn')).toBe(true);
    expect(ids({ totalReserveUsd: 100_000 })).not.toContain('thin-liquidity');
    expect(ids({ totalReserveUsd: null })).not.toContain('thin-liquidity');
  });

  it('flags pools younger than 72 hours as new-pool', () => {
    const fresh = new Date(Date.now() - 60_000).toISOString();
    expect(ids({ poolCreatedAt: fresh })).toContain('new-pool');
    expect(ids({ poolCreatedAt: '2020-01-01T00:00:00Z' })).not.toContain('new-pool');
    expect(ids({ poolCreatedAt: null })).not.toContain('new-pool');
  });

  it('flags stale quotes and stale data', () => {
    expect(ids({ quoteExpired: true })).toContain('stale-quote');
    expect(ids({ stale: true })).toContain('stale-quote');
  });

  it('covers all eight documented flag ids across scenarios', () => {
    const all = buildRiskFlags({
      priceUsd: null,
      totalReserveUsd: 5_000,
      mintAuthority: 'yes',
      freezeAuthority: null,
      top10HolderPct: 80,
      poolCreatedAt: new Date().toISOString(),
      quoteExpired: true,
      routeFound: false,
      stale: true,
    });
    const seen = new Set(all.map((f) => f.id));
    for (const id of [
      'no-price',
      'no-route',
      'mint-authority',
      'freeze-authority',
      'holder-concentration',
      'thin-liquidity',
      'new-pool',
      'stale-quote',
    ]) {
      expect(seen.has(id as never)).toBe(true);
    }
  });
});
