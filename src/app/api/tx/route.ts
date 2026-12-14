import type { NextRequest } from "next/server";
import { isAddress, SOL_MINT } from "@/lib/address";
import { rpc } from "@/lib/rpc";
import { explain } from "@/lib/tx-words";

const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

type Status = { value: ({ slot: number; err: unknown; confirmationStatus: "processed" | "confirmed" | "finalized" | null } | null)[] };
type TokenBalance = { accountIndex: number; mint: string; owner?: string; uiTokenAmount: { amount: string; decimals: number } };
/** An instruction as jsonParsed shows it; only the system program's transfers are read. */
type Ix = { program?: string; parsed?: { type?: string; info?: { source?: string; destination?: string } } };
type Tx = {
  slot: number;
  blockTime: number | null;
  meta: {
    err: unknown;
    fee: number;
    preBalances: number[];
    postBalances: number[];
    preTokenBalances?: TokenBalance[];
    postTokenBalances?: TokenBalance[];
    logMessages?: string[];
    innerInstructions?: { instructions: Ix[] }[];
  } | null;
  transaction: { message: { accountKeys: ({ pubkey: string } | string)[]; instructions?: Ix[] } };
};

const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function readTx(signature: string): Promise<Tx | null> {
  return rpc<Tx | null>("getTransaction", [signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]).catch(() => null);
}

/**
 * Where a sent transaction stands, asked of Solana itself: still on its way, confirmed, finalized or failed. Once it is
 * confirmed, what it moved in and out of the owner's wallet for each mint asked about, read from the transaction, so a
 * receipt shows what really happened rather than what the quote expected.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const signature = q.get("signature") ?? "";
  const owner = q.get("owner");
  const mints = (q.get("mints") ?? "").split(",").filter(Boolean);
  if (!SIGNATURE.test(signature) || !isAddress(owner) || mints.length > 2 || !mints.every((m) => isAddress(m))) {
    return answer({ error: "Bad request." }, 400);
  }
  try {
    const status = await rpc<Status>("getSignatureStatuses", [[signature], { searchTransactionHistory: true }]);
    const found = status.value[0];
    if (!found) return answer({ state: "pending" });
    if (found.err) {
      const tx = await readTx(signature);
      return answer({ state: "failed", reason: explain(found.err, tx?.meta?.logMessages ?? []), fee: tx?.meta?.fee ?? null, slot: found.slot });
    }
    if (found.confirmationStatus !== "confirmed" && found.confirmationStatus !== "finalized") return answer({ state: "pending" });
    const tx = await readTx(signature);
    if (!tx?.meta) return answer({ state: found.confirmationStatus, slot: found.slot, details: null });
    const meta = tx.meta;
    const keys = tx.transaction.message.accountKeys.map((k) => (typeof k === "string" ? k : k.pubkey));
    const me = keys.indexOf(owner);
    // A new token account takes a refundable deposit. A temporary one opened and closed in the same transaction does not count.
    // A deposit is SOL that went into opening a new account: a token account, or an account a program made (an order).
    // SOL simply sent to a new wallet is the transfer itself, not a deposit. Counted only when the owner paid the fee.
    const instructions = [...(tx.transaction.message.instructions ?? []), ...(meta.innerInstructions ?? []).flatMap((x) => x.instructions)];
    const sentTo = new Set(
      instructions
        .filter((ix) => ix.program === "system" && (ix.parsed?.type === "transfer" || ix.parsed?.type === "transferWithSeed") && ix.parsed?.info?.source === owner)
        .map((ix) => ix.parsed?.info?.destination),
    );
    const tokenAccounts = new Set((meta.postTokenBalances ?? []).map((b) => b.accountIndex));
    let deposit = 0;
    if (me === 0) {
      keys.forEach((key, i) => {
        if (i === me || meta.preBalances[i] !== 0 || meta.postBalances[i] <= 0) return;
        if (sentTo.has(key) && !tokenAccounts.has(i)) return;
        deposit += meta.postBalances[i];
      });
    }
    const tokenSum = (list: TokenBalance[] | undefined, mint: string) =>
      (list ?? []).filter((b) => b.mint === mint && b.owner === owner).reduce((sum, b) => sum + BigInt(b.uiTokenAmount.amount), BigInt(0));
    const decimalsOf = (mint: string) => [...(meta.postTokenBalances ?? []), ...(meta.preTokenBalances ?? [])].find((b) => b.mint === mint)?.uiTokenAmount.decimals ?? null;
    const changes = mints.map((mint) => {
      const tokenDelta = tokenSum(meta.postTokenBalances, mint) - tokenSum(meta.preTokenBalances, mint);
      if (mint === SOL_MINT) {
        // SOL leaves as lamports and sometimes as wrapped SOL. The swap's own part is what is left after the fee and the deposit.
        const lamports = me >= 0 ? meta.postBalances[me] - meta.preBalances[me] : 0;
        return { mint, raw: String(BigInt(lamports + meta.fee + deposit) + tokenDelta), decimals: 9 };
      }
      return { mint, raw: String(tokenDelta), decimals: decimalsOf(mint) };
    });
    return answer({ state: found.confirmationStatus, slot: tx.slot, time: tx.blockTime, fee: meta.fee, deposit, changes });
  } catch {
    return answer({ state: "unknown" }, 502);
  }
}
