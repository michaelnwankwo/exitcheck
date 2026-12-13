import 'server-only';

import { z } from 'zod';

const envSchema = z.object({
  COINGECKO_API_KEY: z.string().min(8, 'COINGECKO_API_KEY is required'),
  JUPITER_API_KEY: z.string().optional().default(''),
  SOLANA_RPC_URL: z.string().url().default('https://api.mainnet-beta.solana.com'),
  EXECUTION_MODE: z.enum(['paper', 'live']).default('paper'),
  DATA_MODE: z.enum(['live', 'fixture']).default('live'),
  UPSTASH_REDIS_REST_URL: z.string().optional().default(''),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional().default(''),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration — ${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export function isFixtureMode(): boolean {
  return getEnv().DATA_MODE === 'fixture';
}

export function isLiveExecution(): boolean {
  return getEnv().EXECUTION_MODE === 'live';
}
