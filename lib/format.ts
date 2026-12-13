export function fmtUsd(value: number | null, maxFractionDigits = 2): string {
  if (value === null) return 'No price';
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value !== 0 && Math.abs(value) < 1 ? 6 : maxFractionDigits,
  });
}

export function fmtNum(value: number | null, maxFractionDigits = 4): string {
  if (value === null) return '—';
  return value.toLocaleString('en-US', { maximumFractionDigits: maxFractionDigits });
}

export function fmtPct(value: number | null, digits = 1): string {
  if (value === null) return '—';
  return `${value.toFixed(digits)}%`;
}

export function shortAddr(value: string, lead = 4, tail = 4): string {
  if (value.length <= lead + tail + 1) return value;
  return `${value.slice(0, lead)}…${value.slice(-tail)}`;
}

export function fmtTokenAmount(value: number | null): string {
  if (value === null) return '—';
  return value.toLocaleString('en-US', { maximumFractionDigits: value < 1 ? 8 : 4 });
}
