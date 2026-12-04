/** What to do with a failed request. Kept pure so it can be tested without a network. */
export type Verdict =
  | { kind: "network" } // no answer at all: offline, timed out, or the server is asleep
  | { kind: "retry"; afterMs: number } // the server asked us to wait, or had a hiccup
  | { kind: "auth" } // the sign-in expired
  | { kind: "conflict"; message: string; status: number }; // the server understood and said no. A person must decide.

export interface FailureLike {
  response?: { status: number; data?: { message?: unknown }; headers?: Record<string, unknown> };
}

const BASE_MS = 5_000;
const MAX_MS = 5 * 60_000;

/** 5s, 10s, 20s ... up to 5 minutes. */
export const backoffMs = (attempts: number) => Math.min(MAX_MS, BASE_MS * 2 ** Math.max(0, attempts));

/** Seconds from a Retry-After or RateLimit-Reset header; undefined when absent or not a number. */
export function waitFromHeaders(headers?: Record<string, unknown>): number | undefined {
  if (!headers) return undefined;
  const pick = (k: string) => headers[k] ?? headers[k.toLowerCase()];
  for (const key of ["Retry-After", "RateLimit-Reset"]) {
    const n = Number(pick(key));
    if (Number.isFinite(n) && n > 0) return Math.min(n, MAX_MS / 1000);
  }
  return undefined;
}

export function classify(err: unknown, attempts = 0): Verdict {
  const res = (err as FailureLike)?.response;
  if (!res) return { kind: "network" };
  const { status } = res;
  if (status === 401) return { kind: "auth" };
  if (status === 429) return { kind: "retry", afterMs: (waitFromHeaders(res.headers) ?? 60) * 1000 };
  if (status === 408 || status >= 500) return { kind: "retry", afterMs: backoffMs(attempts) };
  const raw = res.data?.message;
  return { kind: "conflict", status, message: typeof raw === "string" && raw ? raw : `The server refused this (${status}).` };
}
