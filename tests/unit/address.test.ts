import { describe, expect, it } from 'vitest';

import { base58Decode, isSolanaAddress } from '../../lib/solana/address';

describe('isSolanaAddress', () => {
  it('accepts known 32-byte base58 addresses', () => {
    expect(isSolanaAddress('11111111111111111111111111111111')).toBe(true); // System program
    expect(isSolanaAddress('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')).toBe(true); // USDC mint
    expect(isSolanaAddress('So11111111111111111111111111111111111111112')).toBe(true); // wSOL mint
  });

  it('rejects garbage, wrong lengths and invalid base58 characters', () => {
    expect(isSolanaAddress('')).toBe(false);
    expect(isSolanaAddress('hello')).toBe(false);
    expect(isSolanaAddress('0x' + 'a'.repeat(40))).toBe(false);
    expect(isSolanaAddress('l'.repeat(44))).toBe(false); // 'l' not in base58 alphabet
    expect(isSolanaAddress('O'.repeat(44))).toBe(false); // 'O' not in base58 alphabet
    expect(isSolanaAddress('1'.repeat(100))).toBe(false);
    expect(isSolanaAddress(null)).toBe(false);
    expect(isSolanaAddress(42)).toBe(false);
  });
});

describe('base58Decode', () => {
  it('decodes leading zero bytes as 0x00', () => {
    const bytes = base58Decode('11');
    expect(bytes).toEqual(Uint8Array.from([0, 0]));
  });

  it('throws on invalid characters', () => {
    expect(() => base58Decode('0OIl')).toThrow();
  });
});
