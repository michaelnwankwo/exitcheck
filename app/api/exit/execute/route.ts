import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { numOrNull } from '@/lib/coingecko/transform';
import { isFixtureMode, isLiveExecution } from '@/lib/env';
import type { ExecutionReceipt } from '@/lib/exit/types';
import { envelope, stamp } from '@/lib/provenance';
import { executeOrder, JupiterError } from '@/lib/jupiter/client';
import { relaySignedTransaction, simulateTransaction } from '@/lib/solana/connection';
import { deserializeTransaction } from '@/lib/solana/tx';
import { SOLSCAN_TX_URL } from '@/lib/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const quoteSchema = z.object({
  quoteId: z.string().min(1),
  inputMint: z.string().min(1),
  outputMint: z.string().min(1),
  amountRaw: z.string().regex(/^\d+$/),
  outAmountRaw: z.string().regex(/^\d+$/),
  outAmountUsd: z.number().nullable().optional(),
  markValueUsd: z.number().nullable().optional(),
});

const bodySchema = z.object({
  mode: z.enum(['paper', 'live']),
  quote: quoteSchema,
  requestId: z.string().optional(),
  signedTransaction: z.string().optional(),
});

export interface Receipt extends ExecutionReceipt {}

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

  const fixture = isFixtureMode();
  const liveAllowed = isLiveExecution();

  if (body.mode === 'paper' || !liveAllowed || fixture) {
    const receipt: Receipt = {
      mode: 'paper',
      signature: null,
      explorerUrl: null,
      confirmed: true,
      predictedOutRaw: body.quote.outAmountRaw,
      predictedOutUsd: numOrNull(body.quote.outAmountUsd),
      actualOutRaw: null,
      markValueUsd: numOrNull(body.quote.markValueUsd),
      note: fixture
        ? 'MOCK DATA — paper receipt (DATA_MODE=fixture). Nothing was signed or sent.'
        : 'PAPER receipt — nothing was signed or sent. Set EXECUTION_MODE=live for real execution.',
    };
    return NextResponse.json(
      envelope(receipt, fixture ? 'fixture' : 'live', [stamp('jupiter', 'paper /swap/v2/order replay')]),
    );
  }

  if (!body.signedTransaction) {
    return NextResponse.json(
      { error: { code: 'missing_signature', message: 'Live mode requires a signed transaction.' } },
      { status: 400 },
    );
  }

  try {
    const sim = await simulateTransaction(deserializeTransaction(body.signedTransaction));
    if (!sim.ok) {
      return NextResponse.json(
        { error: { code: 'simulation_failed', message: sim.error ?? 'Simulation failed' } },
        { status: 422 },
      );
    }

    let signature: string | null = null;
    let confirmed = false;
    let actualOutRaw: string | null = null;

    if (body.requestId) {
      try {
        const result = await executeOrder({
          requestId: body.requestId,
          signedTransaction: body.signedTransaction,
        });
        signature = typeof result.signature === 'string' ? result.signature : null;
        actualOutRaw =
          typeof result.totalOutputAmount === 'string'
            ? result.totalOutputAmount
            : typeof result.outputAmountResult === 'string'
              ? result.outputAmountResult
              : null;
        confirmed = signature !== null;
      } catch (err) {
        if (!(err instanceof JupiterError)) throw err;
        // fall through to RPC relay
      }
    }

    if (signature === null) {
      const relay = await relaySignedTransaction(body.signedTransaction);
      signature = relay.signature;
      confirmed = relay.confirmed;
      if (!relay.confirmed) {
        return NextResponse.json(
          { error: { code: 'confirmation_failed', message: relay.error ?? 'Transaction failed onchain' } },
          { status: 502 },
        );
      }
    }

    const receipt: Receipt = {
      mode: 'live',
      signature,
      explorerUrl: signature ? SOLSCAN_TX_URL(signature) : null,
      confirmed,
      predictedOutRaw: body.quote.outAmountRaw,
      predictedOutUsd: numOrNull(body.quote.outAmountUsd),
      actualOutRaw,
      markValueUsd: numOrNull(body.quote.markValueUsd),
      note:
        actualOutRaw !== null
          ? 'Executed via Jupiter. Predicted vs actual output shown below.'
          : 'Executed via Solana RPC relay. Actual output not reported by the venue; verify in the explorer.',
    };

    return NextResponse.json(envelope(receipt, 'live', [stamp('solana-rpc', 'sendRawTransaction + confirm')]));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Execution failed';
    return NextResponse.json({ error: { code: 'execution_failed', message } }, { status: 502 });
  }
}
