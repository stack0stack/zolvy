/**
 * GET JSON from this app's own API, for use in the browser.
 *
 * A single failed request should not put an error on screen. This waits out a slow answer and
 * tries again after the kinds of failure that pass: no connection for a moment, the server
 * restarting, or a provider behind it that stumbled (any 5xx, 408 or 429). An answer that says the
 * request itself is wrong (any other 4xx) is final and is not tried again.
 *
 * Only for reads. Anything that builds, signs or sends a transaction must not be repeated by itself.
 */

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The error a request ends with. `final` is true when trying again cannot help. */
export class LoadError extends Error {
  constructor(message: string, readonly final: boolean) {
    super(message);
    this.name = "LoadError";
  }
}

export type GetOptions = {
  /** How many tries in all. */
  tries?: number;
  /** How long one try may take. */
  timeoutMs?: number;
};

// Typed like Response.json(): the caller states the shape where it reads the answer.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getJson<T = any>(url: string, options: GetOptions = {}): Promise<T> {
  const { tries = 3, timeoutMs = 25_000 } = options;
  let message = "It did not load. Try again.";
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) return (await res.json()) as T;
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (body?.error) message = body.error;
      if (res.status < 500 && res.status !== 408 && res.status !== 429) throw new LoadError(message, true);
    } catch (error) {
      if (error instanceof LoadError) throw error;
    }
    if (attempt >= tries) throw new LoadError(message, false);
    await wait(attempt === 1 ? 600 : 1_800);
  }
}
