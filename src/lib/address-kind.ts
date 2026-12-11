import "server-only";
import { rpc } from "./rpc";

/** What an address holds on Solana, from one RPC call. */
export type AddressKind = "wallet" | "mint" | "token-account" | "program" | "other" | "new" | "unknown";

const TOKEN_PROGRAMS = new Set(["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]);
type Info = { value: { owner: string; executable: boolean; data: unknown } | null };

const known = new Map<string, { kind: AddressKind; at: number }>();
const KEEP_MS = 30 * 60_000;

/**
 * Wallet, token, token account, program, something else (a pool, for one) or never used.
 * The answer rarely changes, so it is kept for half an hour. A failed call is not kept.
 */
export async function addressKind(address: string): Promise<AddressKind> {
  const hit = known.get(address);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.kind;
  let kind: AddressKind;
  try {
    const info = await rpc<Info>("getAccountInfo", [address, { encoding: "jsonParsed" }]);
    const account = info.value;
    if (!account) kind = "new";
    else if (account.executable) kind = "program";
    else if (TOKEN_PROGRAMS.has(account.owner)) kind = (account.data as { parsed?: { type?: string } }).parsed?.type === "mint" ? "mint" : "token-account";
    else kind = account.owner === "11111111111111111111111111111111" ? "wallet" : "other";
  } catch {
    return "unknown";
  }
  if (known.size > 20_000) known.clear();
  known.set(address, { kind, at: Date.now() });
  return kind;
}
