import { TangoAPIError, TangoAuthError, TangoNotFoundError, TangoRateLimitError, TangoTimeoutError, TangoValidationError } from "../errors.js";
import { DEFAULT_BASE_URL } from "../config.js";
import type { RateLimitInfo } from "../types.js";
import { SDK_VERSION } from "../version.js";
import { isRecord } from "./guards.js";

/** The `User-Agent` the SDK sends unless the caller names another, so the API can tell this SDK's traffic apart. */
export const DEFAULT_USER_AGENT = `tango-node/${SDK_VERSION}`;

/** Refuse a path in which a caller's value could change the route: the API decodes `%2F` before routing, and URL parsing resolves dot segments. */
function assertRoutablePath(path: string): void {
  for (const segment of path.split("/")) {
    if (segment === "." || segment === ".." || segment.includes("%2F")) {
      throw new TangoValidationError(`Not a valid path value: ${JSON.stringify(decodeURIComponent(segment))}`);
    }
  }
}

export interface HttpClientOptions {
  baseUrl?: string;
  apiKey?: string | null;
  /** The `User-Agent` every request sends. Default: `tango-node/<version>`. */
  userAgent?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  /** Number of retries of a GET after a retryable failure. Default: 3. */
  retries?: number;
  /** Initial backoff in ms for exponential backoff. Default: 250. */
  retryBackoffMs?: number;
}

export interface RequestOptions {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  path: string;
  query?: Record<string, unknown>;
  body?: unknown;
  /** `"manual"` resolves a 3xx to `{ location }` instead of following it. */
  redirect?: "manual";
}

/** A query value as the API reads it: strings as given, booleans as `true`/`false`, and numbers in plain decimal. Anything else throws, since the SDK can't know how the API reads it. */
function toParamValue(key: string, value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number") return plainDecimal(key, value);
  const kind = Array.isArray(value) ? "an array" : value instanceof Date ? "a Date" : `of type ${typeof value}`;
  throw new TangoValidationError(
    `Query param "${key}" is ${kind}; pass a string, number, or boolean, or wrap a list in PipeParam, CommaParam, or RepeatedParam to say how the API reads it`,
  );
}

/** `String(n)` switches to exponent form past 1e21 and below 1e-6, which the API's number filters don't parse, so those are written out in full. */
function plainDecimal(key: string, value: number): string {
  if (!Number.isFinite(value)) throw new TangoValidationError(`Query param "${key}" is ${value}; pass a finite number`);
  const text = String(value);
  const at = text.indexOf("e");
  if (at === -1) return text;
  const sign = text.startsWith("-") ? "-" : "";
  const [whole, fraction = ""] = text.slice(sign.length, at).split(".");
  const digits = whole + fraction;
  const point = whole.length + Number(text.slice(at + 1));
  if (point <= 0) return `${sign}0.${"0".repeat(-point)}${digits}`;
  if (point >= digits.length) return `${sign}${digits}${"0".repeat(point - digits.length)}`;
  return `${sign}${digits.slice(0, point)}.${digits.slice(point)}`;
}

/** A list sent as one value joined with `|`, the form most filters read as OR. */
export class PipeParam {
  constructor(readonly values: readonly unknown[]) {}
}

/** A list sent as one comma-joined value, the form multi-field `ordering`, metrics `group_by`, and the budget `*__in` filters read. */
export class CommaParam {
  constructor(readonly values: readonly unknown[]) {}
}

/** A list sent as one `key=value` pair per item, the form organizations `type` reads. */
export class RepeatedParam {
  constructor(readonly values: readonly unknown[]) {}
}

function present(values: readonly unknown[]): unknown[] {
  return values.filter((item) => item !== undefined && item !== null);
}

function buildSearchParams(params?: Record<string, unknown>): string {
  if (!params) return "";
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;

    if (value instanceof RepeatedParam) {
      for (const item of present(value.values)) search.append(key, toParamValue(key, item));
    } else if (value instanceof PipeParam || value instanceof CommaParam) {
      const items = present(value.values).map((item) => toParamValue(key, item));
      if (items.length) search.append(key, items.join(value instanceof PipeParam ? "|" : ","));
    } else {
      search.append(key, toParamValue(key, value));
    }
  }

  return search.toString();
}

const MAX_BACKOFF_MS = 10_000;

/** The longest server-requested wait a retry will sleep through; a 429 asking for more raises at once. */
const MAX_RETRY_AFTER_MS = 10_000;

/**
 * Sleep helper. Uses `setTimeout` and resolves on tick.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Where a list response body carries its `X-Results-CountType` header value. */
export const COUNT_TYPE_KEY: unique symbol = Symbol("tango.countType");

/** The server's own explanation from an error body: its `detail` string, else its `error` string, as on a tier gate's 403. */
function errorReason(data: unknown): string | null {
  if (!isRecord(data)) return null;
  for (const key of ["detail", "error"]) {
    const value = data[key];
    if (typeof value === "string" && value) return value;
  }
  return null;
}

/**
 * Parse a `Retry-After` header in either its delta-seconds or HTTP-date form.
 * Returns the full wait in milliseconds, uncapped, or `null` if the header is missing or invalid.
 */
function parseRetryAfter(headers: Headers | undefined | null): number | null {
  if (!headers) return null;
  const raw = headers.get("retry-after") ?? headers.get("Retry-After");
  if (!raw) return null;

  const asNum = Number(raw);
  if (Number.isFinite(asNum) && asNum >= 0) {
    return Math.floor(asNum * 1000);
  }

  const asDate = Date.parse(raw);
  if (Number.isFinite(asDate)) {
    return Math.max(0, asDate - Date.now());
  }

  return null;
}

/**
 * Decide whether a given status code is retryable: 5xx and 408.
 * A 429 is decided separately, by how long the server asks the caller to wait.
 */
function isRetryableStatus(status: number): boolean {
  if (status >= 500 && status < 600) return true;
  return status === 408;
}

function parseInt10(value: string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
}

function getHeader(headers: Headers | Record<string, string> | null | undefined, name: string): string | null {
  if (!headers) return null;
  if (typeof (headers as Headers).get === "function") {
    return (headers as Headers).get(name);
  }
  const rec = headers as Record<string, string>;
  return rec[name] ?? rec[name.toLowerCase()] ?? null;
}

function parseRateLimit(headers: Headers | Record<string, string> | null | undefined): RateLimitInfo {
  return {
    remaining: parseInt10(getHeader(headers, "x-ratelimit-remaining")),
    limit: parseInt10(getHeader(headers, "x-ratelimit-limit")),
    resetIn: parseInt10(getHeader(headers, "x-ratelimit-reset")),
    retryAfter: parseInt10(getHeader(headers, "retry-after")),
    limitType: getHeader(headers, "x-ratelimit-type"),
  };
}

function headersToRecord(headers: Headers | Record<string, string> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  if (typeof (headers as Headers).forEach === "function") {
    (headers as Headers).forEach((value, key) => {
      out[key.toLowerCase()] = value;
    });
    return out;
  }
  for (const [k, v] of Object.entries(headers as Record<string, string>)) {
    out[k.toLowerCase()] = v;
  }
  return out;
}

export class HttpClient {
  readonly baseUrl: string;
  readonly apiKey: string | null;
  readonly userAgent: string;
  readonly timeoutMs: number;
  readonly retries: number;
  readonly retryBackoffMs: number;
  private readonly fetchImpl: typeof fetch;

  /** Snapshot of headers from the most recent response (null until a request completes). */
  lastResponseHeaders: Record<string, string> | null = null;
  /** Parsed rate-limit info from the most recent response. */
  rateLimitInfo: RateLimitInfo | null = null;

  constructor(options: HttpClientOptions = {}) {
    const {
      baseUrl = DEFAULT_BASE_URL,
      apiKey = null,
      userAgent = DEFAULT_USER_AGENT,
      timeoutMs = 30000,
      fetchImpl,
      retries = 3,
      retryBackoffMs = 250,
    } = options;

    let trimmedBaseUrl = baseUrl;
    while (trimmedBaseUrl.endsWith("/")) trimmedBaseUrl = trimmedBaseUrl.slice(0, -1);
    this.baseUrl = trimmedBaseUrl;
    this.apiKey = apiKey;
    this.userAgent = userAgent;
    this.timeoutMs = timeoutMs;
    this.retries = Math.max(0, retries);
    this.retryBackoffMs = Math.max(0, retryBackoffMs);

    const globalFetch: typeof fetch | undefined = typeof fetch !== "undefined" ? fetch : undefined;

    if (!fetchImpl && !globalFetch) {
      throw new Error("No fetch implementation available. Use Node 18+ (global fetch) or provide fetchImpl.");
    }

    this.fetchImpl = (fetchImpl ?? globalFetch)!;
  }

  /**
   * Execute a single HTTP attempt without retry/backoff logic.
   *
   * Returns the parsed body or throws a Tango* error; a retryable one carries `__retryable` and, when the server asked for a wait, `__retryAfterMs`.
   */
  private async attemptRequest<T>(options: RequestOptions): Promise<T> {
    const { method, path, query, body, redirect } = options;
    assertRoutablePath(path);

    const url = new URL(path.replace(/^\//, ""), this.baseUrl.endsWith("/") ? `${this.baseUrl}` : `${this.baseUrl}/`);

    const queryString = buildSearchParams(query);
    if (queryString) {
      url.search = queryString;
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": this.userAgent,
    };

    let jsonBody: string | undefined;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      jsonBody = JSON.stringify(body);
    }

    if (this.apiKey) {
      headers["X-API-KEY"] = this.apiKey;
    }

    let controller: AbortController | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    if (typeof AbortController !== "undefined" && this.timeoutMs > 0) {
      controller = new AbortController();
      timeoutId = setTimeout(() => {
        controller?.abort();
      }, this.timeoutMs);
    }

    let res: Response;
    try {
      res = await this.fetchImpl(url.toString(), {
        method,
        headers,
        body: jsonBody,
        signal: controller?.signal,
        ...(redirect ? { redirect } : {}),
      });
    } catch (err) {
      if (timeoutId) clearTimeout(timeoutId);
      const name = (err as { name?: string } | null)?.name ?? null;
      if (name === "AbortError") {
        const timeoutErr = new TangoTimeoutError(`Request timed out after ${this.timeoutMs}ms`, 408, undefined);
        (timeoutErr as unknown as Record<string, unknown>).__retryable = true;
        throw timeoutErr;
      }
      const msg = err instanceof Error ? err.message : String(err);
      // Network-level errors (DNS, ECONNREFUSED, fetch network errors, ...) — retryable.
      const networkErr = new TangoAPIError(`Request failed: ${msg}`);
      (networkErr as unknown as Record<string, unknown>).__retryable = true;
      throw networkErr;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    // Snapshot response metadata for observability (rate_limit_info /
    // last_response_headers parity with the Python SDK).
    this.lastResponseHeaders = headersToRecord(res.headers);
    const rateLimitInfo = parseRateLimit(res.headers);
    this.rateLimitInfo = rateLimitInfo;

    if (redirect === "manual" && res.status >= 300 && res.status < 400) {
      const location = getHeader(res.headers, "location");
      if (!location) {
        throw new TangoAPIError(`Redirect (status ${res.status}) carried no Location header`, res.status);
      }
      return { location } as T;
    }

    let text: string;
    let data: unknown = null;
    try {
      text = await res.text();
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    const retryAfterMs = parseRetryAfter(res.headers);

    if (res.status === 401) {
      throw new TangoAuthError("Invalid API key or authentication required", res.status, data);
    }

    if (res.status === 404) {
      throw new TangoNotFoundError("Resource not found", res.status, data);
    }

    if (res.status === 400) {
      let msg = "Invalid request parameters";

      if (data && typeof data === "object") {
        const record = data as Record<string, unknown>;
        let detail = (record.detail as string | undefined) ?? (record.message as string | undefined) ?? (record.error as string | undefined) ?? null;

        if (!detail) {
          const keys = Object.keys(record);
          if (keys.length > 0) {
            const first = record[keys[0]];
            if (Array.isArray(first) && first.length > 0) {
              detail = String(first[0]);
            } else if (typeof first === "string") {
              detail = first;
            }
          }
        }

        if (detail) {
          msg = `Invalid request parameters: ${detail}`;
        }
      }

      throw new TangoValidationError(msg, res.status, data);
    }

    if (res.status === 429) {
      const e = new TangoRateLimitError(
        "Rate limit exceeded",
        res.status,
        data,
        rateLimitInfo.limitType,
        retryAfterMs === null ? null : retryAfterMs / 1000,
      );
      rateLimitInfo.limitType = e.limitType;
      const waitSeconds = e.waitInSeconds;
      const waitMs = waitSeconds === null ? null : waitSeconds * 1000;
      // A wait past the cap is a daily lockout or similar; sleeping through it would hang the caller, so it raises at once with the full wait.
      if (waitMs === null || waitMs <= MAX_RETRY_AFTER_MS) {
        (e as unknown as Record<string, unknown>).__retryable = true;
        if (waitMs !== null) {
          (e as unknown as Record<string, unknown>).__retryAfterMs = waitMs;
        }
      }
      throw e;
    }

    if (!res.ok) {
      const reason = errorReason(data);
      const message = `API request failed with status ${res.status}`;
      const e = new TangoAPIError(reason ? `${message}: ${reason}` : message, res.status, data);
      if (isRetryableStatus(res.status)) {
        (e as unknown as Record<string, unknown>).__retryable = true;
        if (retryAfterMs !== null) {
          (e as unknown as Record<string, unknown>).__retryAfterMs = Math.min(retryAfterMs, MAX_RETRY_AFTER_MS);
        }
      }
      throw e;
    }

    if (res.ok && isRecord(data) && typeof data.error === "string") {
      // The API occasionally signals errors in a 200 payload; surface as TangoAPIError.
      throw new TangoAPIError(data.error, res.status, data);
    }

    // Stamp a list body with its own count type so each `PaginatedResponse` reads this response's header, not the shared `lastResponseHeaders`. A symbol key survives object spread and stays out of JSON.
    const countType = getHeader(res.headers, "x-results-counttype");
    if (countType && isRecord(data) && "count" in data) {
      (data as Record<PropertyKey, unknown>)[COUNT_TYPE_KEY] = countType.toLowerCase();
    }

    return (data ?? {}) as T;
  }

  async request<T = unknown>(options: RequestOptions): Promise<T> {
    let attempt = 0;
    // `retries` retries follow the first try, for `retries + 1` attempts in all; only a GET is ever retried, since a write may have landed before it failed.
    const maxAttempts = options.method === "GET" ? this.retries + 1 : 1;

    while (true) {
      try {
        return await this.attemptRequest<T>(options);
      } catch (err) {
        const meta = err as { __retryable?: boolean; __retryAfterMs?: number };
        const retryable = Boolean(meta && meta.__retryable);
        attempt += 1;

        if (!retryable || attempt >= maxAttempts) {
          throw err;
        }

        // Pick wait time: prefer server's Retry-After hint when present;
        // otherwise exponential backoff with the configured base, capped at 10s.
        let waitMs: number;
        if (typeof meta.__retryAfterMs === "number") {
          waitMs = meta.__retryAfterMs;
        } else {
          // attempt is 1-based after the first failure, so backoff doubles each retry.
          const exp = this.retryBackoffMs * Math.pow(2, attempt - 1);
          waitMs = Math.min(exp, MAX_BACKOFF_MS);
        }

        if (waitMs > 0) {
          await sleep(waitMs);
        }
      }
    }
  }

  get<T = unknown>(path: string, query?: Record<string, unknown>): Promise<T> {
    return this.request<T>({ method: "GET", path, query });
  }

  /** GET a path that answers with a redirect, and return the redirect target without following it. */
  async getRedirectLocation(path: string, query?: Record<string, unknown>): Promise<string> {
    const { location } = await this.request<{ location: string }>({ method: "GET", path, query, redirect: "manual" });
    return location;
  }

  post<T = unknown>(path: string, body?: unknown): Promise<T> {
    return this.request<T>({ method: "POST", path, body });
  }

  patch<T = unknown>(path: string, body?: unknown): Promise<T> {
    return this.request<T>({ method: "PATCH", path, body });
  }

  put<T = unknown>(path: string, body?: unknown): Promise<T> {
    return this.request<T>({ method: "PUT", path, body });
  }

  delete<T = unknown>(path: string, query?: Record<string, unknown>): Promise<T> {
    return this.request<T>({ method: "DELETE", path, query });
  }
}
