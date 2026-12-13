'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { useState } from 'react';

import type { ExecutionReceipt, QuoteCard as QuoteCardType } from '@/lib/exit/types';
import { GeckoDash } from '@/components/GeckoPulse';
import { deserializeTransaction, serializeTransaction } from '@/lib/solana/tx';
import { isWrongNetwork } from '@/lib/solana/wallet';
import { EXPECTED_NETWORK } from '@/lib/constants';
import { stamp, type ApiResponse } from '@/lib/provenance';

interface QuotePayload {
  card: QuoteCardType;
  transaction: string | null;
  outAmountRaw: string;
}

interface Props {
  quote: QuoteCardType;
  amountRaw: string;
  inputMint: string;
  outputMint: string;
  liveEnabled: boolean;
  onReceipt: (receipt: ExecutionReceipt) => void;
}

type Phase = 'idle' | 'working' | 'error';

export default function ExecuteButton({ quote, amountRaw, inputMint, outputMint, liveEnabled, onReceipt }: Props) {
  const { publicKey, signTransaction, connected, connect, wallets, select } = useWallet();
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);

  const busy = phase === 'working';

  function classifyError(err: unknown): string {
    const message = err instanceof Error ? err.message : 'Execution failed';
    if (/reject|cancel|denied/i.test(message)) return 'Signature rejected in wallet — nothing was sent.';
    if (/insufficient (sol|funds)/i.test(message)) return 'Insufficient SOL for network fees. Fund the wallet and retry.';
    if (/blockhash|expire/i.test(message)) return 'Quote expired before signing — requote and try again.';
    return message;
  }

  async function postExecute(body: Record<string, unknown>): Promise<void> {
    const res = await fetch('/api/exit/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as ApiResponse<ExecutionReceipt> & {
      error?: { code: string; message: string };
    };
    if (!res.ok || !json.data) {
      throw new Error(json.error?.message ?? `Execution failed (HTTP ${res.status})`);
    }
    onReceipt(json.data);
  }

  async function runPaper() {
    setPhase('working');
    setError(null);
    try {
      await postExecute({
        mode: 'paper',
        quote: {
          quoteId: quote.quoteId,
          inputMint,
          outputMint,
          amountRaw,
          outAmountRaw: quote.outAmountRaw,
          outAmountUsd: quote.outAmountUsd,
          markValueUsd: quote.markValueUsd,
        },
      });
      setPhase('idle');
    } catch (err) {
      setError(classifyError(err));
      setPhase('error');
    }
  }

  async function runLive() {
    setPhase('working');
    setError(null);
    try {
      if (isWrongNetwork()) {
        throw new Error(`Wallet is on the wrong network — switch it to ${EXPECTED_NETWORK}.`);
      }
      if (!publicKey || !signTransaction) {
        const phantom = wallets.find((w) => w.adapter.name === 'Phantom');
        if (phantom) select(phantom.adapter.name);
        await connect();
        throw new Error('Wallet connected — press execute again to sign.');
      }

      const quoteRes = await fetch('/api/exit/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputMint,
          outputMint,
          amountRaw,
          taker: publicKey.toBase58(),
          markValueUsd: quote.markValueUsd,
        }),
      });
      const quoteJson = (await quoteRes.json()) as ApiResponse<QuotePayload | null> & {
        error?: { code: string; message: string };
      };
      if (!quoteRes.ok || !quoteJson.data) {
        throw new Error(quoteJson.error?.message ?? 'No buildable route for this size.');
      }
      const built = quoteJson.data;
      if (!built.transaction) {
        throw new Error('Venue could not build a transaction for this quote — try a smaller size.');
      }

      const tx = deserializeTransaction(built.transaction);
      const signed = await signTransaction(tx);
      const signedBase64 = serializeTransaction(signed);

      await postExecute({
        mode: 'live',
        requestId: built.card.quoteId,
        signedTransaction: signedBase64,
        quote: {
          quoteId: built.card.quoteId,
          inputMint,
          outputMint,
          amountRaw,
          outAmountRaw: built.card.outAmountRaw,
          outAmountUsd: built.card.outAmountUsd,
          markValueUsd: built.card.markValueUsd,
        },
      });
      setPhase('idle');
    } catch (err) {
      setError(classifyError(err));
      setPhase('error');
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {liveEnabled ? (
          <button type="button" className="btn-primary" onClick={runLive} disabled={busy}>
            {busy ? 'Working…' : connected && publicKey ? 'Execute live (sign in wallet)' : 'Connect & execute live'}
          </button>
        ) : null}
        <button type="button" className="btn-secondary" onClick={runPaper} disabled={busy}>
          {busy ? 'Working…' : 'Execute (paper — signs nothing)'}
        </button>
      </div>
      {busy ? (
        <div className="mt-3">
          <GeckoDash label="Executing" />
        </div>
      ) : null}
      {!liveEnabled ? (
        <p className="mt-2 text-xs text-zinc-500">
          EXECUTION_MODE=paper on this deployment: the receipt below is simulated and nothing is signed or sent. The
          live signing path is implemented and activates when EXECUTION_MODE=live.
        </p>
      ) : null}
      {error ? (
        <div className="mt-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}{' '}
          {/expire/i.test(error) ? (
            <button type="button" className="btn-secondary ml-2" onClick={() => window.location.reload()}>
              Requote
            </button>
          ) : null}
        </div>
      ) : null}
      <p className="mt-2 text-[11px] text-zinc-500">
        Execution flow: fresh venue quote → local simulation → wallet signature (live only) → submit → confirmed receipt.
        Provenance stamp: {stamp('jupiter', 'GET /swap/v2/order + POST /execute').endpoint}
      </p>
    </div>
  );
}
