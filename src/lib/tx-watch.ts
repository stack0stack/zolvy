/** What /api/tx says about a sent transaction. */
export type TxChange = { mint: string; raw: string; decimals: number | null };
export type TxAnswer = { state: string; reason?: string; fee?: number | null; deposit?: number; time?: number | null; changes?: TxChange[] };
export type TxOutcome = "confirmed" | "failed" | "slow";

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Asks Solana, through /api/tx, about a sent transaction until it is confirmed or has failed. A confirmed one waits a
 * little for its details (what moved in the owner's wallet for each mint). After 90 seconds slow() is called once; after
 * four minutes it gives up and answers "slow", by which time the receipt already says so and links to Solscan.
 */
export async function watchTx(signature: string, owner: string, mints: string[], slow?: () => void): Promise<{ outcome: TxOutcome; answer: TxAnswer | null }> {
  const started = Date.now();
  let warned = false;
  const url = `/api/tx?signature=${signature}&owner=${owner}&mints=${mints.join(",")}`;
  for (;;) {
    const answer = await fetch(url, { signal: AbortSignal.timeout(12_000) })
      .then((r) => r.json() as Promise<TxAnswer>)
      .catch(() => null);
    const waited = Date.now() - started;
    if (answer?.state === "failed") return { outcome: "failed", answer };
    if ((answer?.state === "confirmed" || answer?.state === "finalized") && (answer.changes || waited > 30_000)) return { outcome: "confirmed", answer };
    if (waited > 90_000 && !warned) {
      warned = true;
      slow?.();
    }
    if (waited > 240_000) return { outcome: "slow", answer };
    await pause(waited > 90_000 ? 4000 : 1500);
  }
}

/** How much of a mint moved in the wallet, without its sign, as "8.58827 JUP". Undefined when it did not move. */
export function movedAmount(answer: TxAnswer | null, mint: string, decimals: number, symbol: string): string | undefined {
  const c = answer?.changes?.find((x) => x.mint === mint);
  if (!c) return undefined;
  const raw = BigInt(c.raw);
  const abs = raw < BigInt(0) ? -raw : raw;
  if (abs === BigInt(0)) return undefined;
  return `${(Number(abs) / 10 ** (c.decimals ?? decimals)).toLocaleString("en-US", { maximumSignificantDigits: 6 })} ${symbol}`;
}

/** Lamports to SOL, or null. */
export const lamportsToSol = (v: number | null | undefined) => (v != null ? v / 1e9 : null);
