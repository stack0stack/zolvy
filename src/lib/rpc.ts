import "server-only";
import { steadyFetch } from "./net";

/**
 * One Solana JSON-RPC call. The RPC URL (and any key in it) stays on the server.
 * Public RPC nodes turn callers away when busy, so calls wait their turn and a refused one is tried again.
 * Sending the same signed transaction twice is harmless: the network keeps one.
 */
export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const url = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
  const res = await steadyFetch(
    url,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) },
    { gate: "solana-rpc", max: 6, timeoutMs: 10_000 },
  );
  const json = (await res.json()) as { result?: T };
  if (json.result === undefined) throw new Error(`no result for ${method}`);
  return json.result;
}
