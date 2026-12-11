/**
 * Calls to outside services (CoinGecko, the Solana RPC, Jupiter), made steady.
 *
 * Three things go wrong with a plain fetch: a burst of calls trips the provider's rate limit, one
 * call hangs and holds a page open, or one call fails for a second and the page shows an error.
 * steadyFetch lets calls to one service wait their turn, gives up on a call that hangs, and tries
 * again when the failure is of the kind that passes.
 *
 * No "server-only" import here, so the file can be tested on its own with Node.
 */

type Gate = { active: number; queue: (() => void)[] };
const gates = new Map<string, Gate>();

/** Waits for a free slot at a service and returns the function that gives the slot back. */
async function enter(name: string, max: number): Promise<() => void> {
  let gate = gates.get(name);
  if (!gate) {
    gate = { active: 0, queue: [] };
    gates.set(name, gate);
  }
  const mine = gate;
  if (mine.active < max) mine.active++;
  // A waiting call is handed the slot of the call that finishes, so the count does not change.
  else await new Promise<void>((resolve) => mine.queue.push(resolve));
  let left = false;
  return () => {
    if (left) return;
    left = true;
    const next = mine.queue.shift();
    if (next) next();
    else mine.active--;
  };
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Answers that usually come right on a second try: too many requests, and a server or gateway that stumbled. */
const PASSING = new Set([408, 425, 429, 500, 502, 503, 504]);

export type SteadyOptions = {
  /** Calls that share a name share a queue. Defaults to the host of the URL. */
  gate?: string;
  /** How many calls to that service may be in flight at once. */
  max?: number;
  /** How long one try may take, headers and body together. */
  timeoutMs?: number;
  /** How many tries in all. */
  tries?: number;
};

/**
 * The services Zolvy's server calls, and nothing else. A request to any other host is refused before it
 * is made, so no value from a visitor (an address in a path, say) can ever point the server elsewhere.
 */
const FIXED_HOSTS = ["pro-api.coingecko.com", "lite-api.jup.ag", "api.jup.ag", "api.alternative.me", "api.mainnet-beta.solana.com", "api.groq.com"];
const hostOf = (value: string | undefined) => {
  try {
    return value ? new URL(value).host : null;
  } catch {
    return null;
  }
};
/** Hosts set by the operator in the environment (a private RPC, another Jupiter address). */
const ENV_HOSTS = [hostOf(process.env.SOLANA_RPC_URL), hostOf(process.env.JUPITER_API_URL)].filter((h): h is string => Boolean(h));
const ALLOWED_HOSTS = new Set([...FIXED_HOSTS, ...ENV_HOSTS]);

function checkedUrl(url: string): URL {
  const target = new URL(url);
  const fromEnv = ENV_HOSTS.includes(target.host);
  if (!ALLOWED_HOSTS.has(target.host) || (target.protocol !== "https:" && !fromEnv)) {
    throw new Error(`Refused a request to ${target.host}: it is not one of the services Zolvy uses.`);
  }
  return target;
}

export async function steadyFetch(url: string, init: RequestInit = {}, options: SteadyOptions = {}): Promise<Response> {
  const target = checkedUrl(url);
  const { gate = target.host, max = 8, timeoutMs = 12_000, tries = 3 } = options;
  let timeouts = 0;
  for (let attempt = 1; ; attempt++) {
    const leave = await enter(gate, max);
    let pause = 350 * attempt;
    try {
      const res = await fetch(target, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      if (!PASSING.has(res.status) || attempt >= tries) return res;
      if (res.status === 429) {
        // The provider says how long to hold off. Never wait longer than a few seconds for it.
        const after = Number(res.headers.get("retry-after"));
        pause = Math.min(4_000, after > 0 ? after * 1_000 : 1_200 * attempt);
      }
      await res.body?.cancel().catch(() => undefined);
    } catch (error) {
      // A hung call already cost a full timeout. One more try is fair, a third is not.
      if ((error as { name?: string } | null)?.name === "TimeoutError") timeouts++;
      if (attempt >= tries || timeouts >= 2) throw error;
    } finally {
      leave();
    }
    await wait(pause);
  }
}
