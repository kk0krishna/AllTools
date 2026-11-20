/**
 * Typed fetch wrapper used by every service that talks to an HTTP API.
 *
 * - Enforces a timeout (fetch has none by default).
 * - Parses JSON safely.
 * - Never throws: returns a `Result` so callers handle failure explicitly.
 *
 * The site is a static export, so there are no Next.js API routes. External
 * APIs (Web3Forms, the transcript backend, Firestore via SDK) are reached
 * through services in `src/services/`, which build on this client.
 */
import { AppError, fail, ok, toAppError, type Result } from "@/lib/errors";

const DEFAULT_TIMEOUT_MS = 15_000;

export interface RequestOptions extends Omit<RequestInit, "body" | "signal"> {
  body?: BodyInit | Record<string, unknown>;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && value.constructor === Object;
}

export async function request<T>(url: string, options: RequestOptions = {}): Promise<Result<T>> {
  const { body, timeoutMs = DEFAULT_TIMEOUT_MS, signal, headers, ...init } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener("abort", onExternalAbort, { once: true });

  const jsonBody = isPlainObject(body);

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(jsonBody ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: jsonBody ? JSON.stringify(body) : (body as BodyInit | undefined),
      signal: controller.signal,
    });

    const text = await response.text();
    let data: unknown = undefined;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!response.ok) {
      return fail(new AppError("http", `HTTP ${response.status} from ${url}`, { cause: data }));
    }

    return ok(data as T);
  } catch (error) {
    return fail(toAppError(error, "network"));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

export const httpClient = {
  get: <T,>(url: string, options?: RequestOptions) => request<T>(url, { ...options, method: "GET" }),
  post: <T,>(url: string, body: RequestOptions["body"], options?: RequestOptions) =>
    request<T>(url, { ...options, method: "POST", body }),
};
