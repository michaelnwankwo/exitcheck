const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

const LOOKUP: Record<string, number> = {};
for (let i = 0; i < ALPHABET.length; i++) LOOKUP[ALPHABET[i]] = i;

export function base58Decode(value: string): Uint8Array {
  if (value.length === 0) throw new Error('empty base58 string');
  let num = 0n;
  for (const ch of value) {
    const digit = LOOKUP[ch];
    if (digit === undefined) throw new Error('invalid base58 character');
    num = num * 58n + BigInt(digit);
  }
  const bytes: number[] = [];
  while (num > 0n) {
    bytes.unshift(Number(num & 0xffn));
    num >>= 8n;
  }
  for (const ch of value) {
    if (ch === '1') bytes.unshift(0);
    else break;
  }
  return Uint8Array.from(bytes);
}

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]+$/;

export function isSolanaAddress(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (v.length < 32 || v.length > 44) return false;
  if (!BASE58_RE.test(v)) return false;
  try {
    return base58Decode(v).length === 32;
  } catch {
    return false;
  }
}
