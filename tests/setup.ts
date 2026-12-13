import { readFileSync } from 'node:fs';
import path from 'node:path';

// Test-only .env loader so integration tests can use the local Analyst key.
// Never printed; never committed (the .env itself is gitignored).
try {
  const raw = readFileSync(path.resolve(process.cwd(), '.env'), 'utf8');
  for (const line of raw.split('\n')) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].trim();
    }
  }
} catch {
  // no .env available (CI) — tests that need live keys will skip
}
