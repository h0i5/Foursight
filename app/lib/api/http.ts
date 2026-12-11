/** A failed API call. `status` is 0 when the request never got an answer. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  token?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
};

function withTimeout(ms: number, outer?: AbortSignal): { signal: AbortSignal; done: () => void } {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(new DOMException("Request timed out", "TimeoutError")), ms);
  const onAbort = () => ctl.abort(outer?.reason);
  if (outer) {
    if (outer.aborted) ctl.abort(outer.reason);
    else outer.addEventListener("abort", onAbort, { once: true });
  }
  return {
    signal: ctl.signal,
    done: () => {
      clearTimeout(timer);
      outer?.removeEventListener("abort", onAbort);
    },
  };
}

function messageOf(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    if (typeof b.message === "string") return b.message;
    if (typeof b.error === "string") return b.error;
  }
  if (typeof body === "string" && body.trim() && body.length < 200) return body.trim();
  return fallback;
}

/**
 * Calls the API and returns the parsed JSON body. Throws ApiError on any
 * non-2xx answer, a network failure or a timeout, so callers handle one kind
 * of error. Pass `signal` to cancel when a component unmounts.
 */
export async function request<T>(url: string, opts: Options = {}): Promise<T> {
  const { method = "POST", body, token, timeoutMs = 15_000, signal } = opts;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const t = withTimeout(timeoutMs, signal);
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: t.signal,
    });
  } catch (err) {
    t.done();
    if (signal?.aborted) throw err;
    const timedOut = (err as Error)?.name === "TimeoutError" || t.signal.reason?.name === "TimeoutError";
    throw new ApiError(timedOut ? "The server took too long to answer" : "Couldn't reach the server", 0);
  }
  t.done();
  const text = await res.text();
  let parsed: unknown = text;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      // Plain-text answers (the old Worker sends some) stay as text.
    }
  }
  if (!res.ok) throw new ApiError(messageOf(parsed, `Request failed (${res.status})`), res.status, parsed);
  return (text ? parsed : undefined) as T;
}

/** True when the call was cancelled by the caller (for example on unmount). */
export function isAbort(err: unknown): boolean {
  return (err as Error)?.name === "AbortError";
}
