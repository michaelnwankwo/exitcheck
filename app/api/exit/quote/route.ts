import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { isFixtureMode } from '@/lib/env';
import type { QuoteCard } from '@/lib/exit/types';
import { envelope, stamp, type Provenance } from '@/lib/provenance';
import { JupiterError, getOrder } from '@/lib/jupiter/client';
import { numOrNull } from '@/lib/coingecko/transform';
import { normalizeMint } from '@/lib/coingecko/mint';
import { isSolanaAddress } from '@/lib/solana/address';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  inputMint: z.string().refine(isSolanaAddress, 'invalid input mint'),
  outputMint: z.string().refine(isSolanaAddress, 'invalid output mint'),
  amountRaw: z.string().regex(/^\d+$/, 'amountRaw must be a positive integer string'),
  taker: z.string().refine(isSolanaAddress, 'invalid taker').optional(),
  markValueUsd: z.number().nonnegative().nullable().optional(),
});

interface QuoteResponse {
  card: QuoteCard;
  transaction: string | null;
  outAmountRaw: string;
}

export async function POST(req: NextRequest) {
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: { code: 'invalid_request', message: err instanceof Error ? err.message : 'Invalid body' } },
      { status: 400 },
    );
  }

  const inputMint = normalizeMint(body.inputMint);
  const outputMint = normalizeMint(body.outputMint);
  if (inputMint === outputMint) {
    return NextResponse.json(
      {
        error: {
          code: 'invalid_request',
          message: 'Input and output mints are identical — exit native SOL against USDC, not SOL.',
        },
      },
      { status: 400 },
    );
  }

  if (isFixtureMode()) {
    return NextResponse.json(
      envelope<QuoteResponse | null>(null, 'fixture', [stamp('jupiter', 'FIXTURE /swap/v2/order')], {
        code: 'fixture_mode',
        message: 'Quotes are unavailable in fixture mode.',
      }),
      { status: 200 },
    );
  }

  try {
    const order = await getOrder({
      inputMint,
      outputMint,
      amountRaw: body.amountRaw,
      taker: body.taker,
    });

    const provenance: Provenance = stamp('jupiter', 'GET /swap/v2/order');
    const outAmountUsd = numOrNull(order.outUsdValue);
    const markValueUsd = body.markValueUsd ?? null;
    const gapPct =
      markValueUsd !== null && outAmountUsd !== null && markValueUsd > 0
        ? ((markValueUsd - outAmountUsd) / markValueUsd) * 100
        : null;
    // Jupiter returns priceImpact as percent (-0.144 = -0.144%) and
    // priceImpactPct as the same value in fraction form (-0.00144). The card
    // field carries percent for display.
    const impactFraction = numOrNull(order.priceImpactPct);
    const impactPercent = numOrNull(order.priceImpact) ?? (impactFraction !== null ? impactFraction * 100 : null);

    const card: QuoteCard = {
      inputMint: order.inputMint,
      outputMint: order.outputMint,
      amountRaw: order.inAmount,
      outAmountRaw: order.outAmount,
      outAmountUsd,
      markValueUsd,
      gapPct,
      priceImpactPct: impactPercent,
      feeBps: numOrNull(order.feeBps ?? order.platformFee?.feeBps),
      router: order.router ?? order.routePlan?.[0]?.swapInfo?.label ?? null,
      quoteId: order.requestId ?? 'unknown',
      expiresAt: order.expireAt ?? null,
      provenance,
    };

    return NextResponse.json(
      envelope<QuoteResponse>(
        {
          card,
          transaction: order.transaction ?? null,
          outAmountRaw: order.outAmount,
        },
        'live',
        [provenance],
      ),
    );
  } catch (err) {
    if (err instanceof JupiterError && err.status < 500) {
      return NextResponse.json(
        envelope<QuoteResponse | null>(null, 'live', [stamp('jupiter', 'GET /swap/v2/order')], {
          code: 'no_route',
          message: 'No route found for this sell size — the token may not be tradeable at this amount.',
        }),
        { status: 200 },
      );
    }
    const message = err instanceof Error ? err.message : 'Quote failed';
    return NextResponse.json({ error: { code: 'upstream_error', message } }, { status: 502 });
  }
}
