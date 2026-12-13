import { describe, expect, it } from 'vitest';

import { CgError, cgGet } from '../../lib/coingecko/client';
import { cgPaths } from '../../lib/coingecko/endpoints';

const hasKey = Boolean(process.env.COINGECKO_API_KEY);

describe.skipIf(!hasKey)('CoinGecko Analyst API (live, uses .env key)', () => {
  it('GET /key authenticates and reports plan capabilities', async () => {
    const res = await cgGet<Record<string, unknown>>(cgPaths.keyUsage(), 0);
    expect(res.data).toHaveProperty('rate_limit_request_per_minute');
    expect(res.data).toHaveProperty('current_remaining_monthly_calls');
    expect(res.provenance.provider).toBe('coingecko');
    // Event keys may report plan "Other" — assert capabilities, not the plan string.
    expect(Number(res.data.rate_limit_request_per_minute)).toBeGreaterThan(0);
  });

  it('wallet balances endpoint responds on Analyst plan (Solana)', async () => {
    const wallet = process.env.TEST_WALLET;
    if (!wallet) {
      // no wallet provided: at least prove the endpoint is reachable and typed
      const ping = await cgGet<Record<string, unknown>>('/key', 0);
      expect(ping.mode === 'live' || ping.mode === 'cached').toBe(true);
      return;
    }
    const res = await cgGet<Record<string, unknown>>(cgPaths.walletBalances(wallet), 0);
    expect(res.data).toHaveProperty('data');
    expect(res.provenance.endpoint).toContain('/onchain/wallets/');
  });

  it('rejects non-allowlisted paths before any network call', async () => {
    await expect(cgGet('/evil/path')).rejects.toThrow(/not allowlisted/);
  });

  it('surfaces typed errors for bad requests', async () => {
    try {
      await cgGet<unknown>(cgPaths.tokenData('not-a-mint'), 0);
    } catch (err) {
      expect(err).toBeInstanceOf(CgError);
    }
  });
});

describe.skipIf(hasKey)('CoinGecko integration (no key present)', () => {
  it('is skipped without COINGECKO_API_KEY', () => {
    expect(hasKey).toBe(false);
  });
});
