import { isRecord } from "./utils/guards.js";

/** One rejected parameter, body field, or shape path from an API error response. */
export interface TangoErrorIssue {
  /** The offending parameter, field, or shape path, e.g. `awarding_agnecy` or `recipient(foo)`. */
  path?: string;
  /** Where the offending input was: `query`, `shape`, or `body`. */
  location?: string;
  /** Machine-readable reason, e.g. `unknown_query_param`, `unknown_field`, or `invalid_value`. */
  reason?: string;
  expected?: unknown;
  received?: unknown;
  /** The name the API suggests instead, when it has one. */
  suggestion?: string | null;
  [key: string]: unknown;
}

export class TangoAPIError extends Error {
  readonly statusCode?: number;
  readonly responseData?: unknown;

  constructor(message: string, statusCode?: number, responseData?: unknown) {
    super(message);
    this.name = "TangoAPIError";
    this.statusCode = statusCode;
    this.responseData = responseData;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  /** The API's human-readable explanation from the body's `detail`, naming the offending parameter or field; `null` when the body has no string `detail`. */
  get detail(): string | null {
    const data = this.responseData;
    if (!isRecord(data)) return null;
    return typeof data.detail === "string" ? data.detail : null;
  }

  /**
   * The API's machine-readable error code, e.g. `unknown_query_param`, `invalid_value`, or `tier_required`, read from the body's `code` (or a `code` nested under `detail`).
   * Always a string: some error bodies carry the HTTP status as an integer `code`, which this returns as e.g. `"400"`. `null` when the body has none.
   */
  get code(): string | null {
    const data = this.responseData;
    if (!isRecord(data)) return null;
    for (const body of [data, data.detail]) {
      if (!isRecord(body)) continue;
      const value = body.code;
      if (typeof value === "string" && value) return value;
      if (typeof value === "number" && Number.isFinite(value)) return String(value);
    }
    return null;
  }

  /**
   * Structured issues from the API response, one per rejected parameter, body field, or shape path, e.g. `{"path": "awarding_agnecy", "location": "query", "reason": "unknown_query_param", "suggestion": "awarding_agency"}`.
   * Empty array when the response carried no structured issues.
   */
  get issues(): TangoErrorIssue[] {
    const data = this.responseData;
    if (!isRecord(data)) return [];
    const val = data.issues;
    if (!Array.isArray(val)) return [];
    return val.filter(isRecord);
  }
}

export class TangoAuthError extends TangoAPIError {
  constructor(message = "Authentication error", statusCode?: number, responseData?: unknown) {
    super(message, statusCode, responseData);
    this.name = "TangoAuthError";
  }
}

export class TangoNotFoundError extends TangoAPIError {
  constructor(message = "Resource not found", statusCode?: number, responseData?: unknown) {
    super(message, statusCode, responseData);
    this.name = "TangoNotFoundError";
  }
}

export class TangoValidationError extends TangoAPIError {
  constructor(message = "Invalid request parameters", statusCode?: number, responseData?: unknown) {
    super(message, statusCode, responseData);
    this.name = "TangoValidationError";
  }

  /**
   * The endpoint's valid field set, when the API includes one.
   */
  get availableFields(): Record<string, unknown> | null {
    const data = this.responseData;
    if (!isRecord(data)) return null;
    const val = data.available_fields;
    return isRecord(val) ? val : null;
  }
}

/**
 * Raised by `getEbuyAttachmentUrl()` when the attachment is an external link rather than a stored document.
 * `url` is the link's target, so a caller can follow it directly.
 */
export class TangoEbuyAttachmentLinkError extends TangoValidationError {
  readonly url: string;

  constructor(url: string, message = "This entry is an external link, not a stored document.", statusCode?: number, responseData?: unknown) {
    super(message, statusCode, responseData);
    this.name = "TangoEbuyAttachmentLinkError";
    this.url = url;
  }
}

// The API names the tripped rate in its 429 detail: "Rate limit exceeded for daily. Please try again in 16 hours, 58 minutes."
const RATE_NAME = /exceeded for ([\w-]+)/i;

/** Which limit a 429's detail names: `"daily"`, `"burst"`, `"premium_daily"`, or `null` when it names none of them. */
function limitTypeFromDetail(detail: string): string | null {
  // Read the rate's name, not the whole sentence: a daily lockout's wait reads "16 hours, 58 minutes", and "minute" there is not a burst.
  const match = RATE_NAME.exec(detail);
  const text = (match ? match[1] : detail).toLowerCase();
  if (text === "premium_daily") return "premium_daily";
  if (text.includes("daily") || /\bday\b/.test(text)) return "daily";
  if (text.includes("burst") || text.includes("minute")) return "burst";
  return null;
}

export class TangoRateLimitError extends TangoAPIError {
  private readonly headerLimitType: string | null;
  private readonly retryAfterSeconds: number | null;

  /**
   * `limitType` is the server's `X-RateLimit-Type` header, which takes precedence over the body's detail when present.
   * `retryAfterSeconds` is the server's `Retry-After` header in seconds, used for `waitInSeconds` when the body carries no `wait_in_seconds`.
   */
  constructor(
    message = "Rate limit exceeded",
    statusCode?: number,
    responseData?: unknown,
    limitType?: string | null,
    retryAfterSeconds?: number | null,
  ) {
    super(message, statusCode, responseData);
    this.name = "TangoRateLimitError";
    this.headerLimitType = limitType || null;
    this.retryAfterSeconds = typeof retryAfterSeconds === "number" && Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : null;
  }

  /** Which limit was hit: `"daily"`, `"burst"`, or `"premium_daily"` (a per-endpoint daily budget), from the `X-RateLimit-Type` header or else the response's detail; `null` when neither says. */
  get limitType(): string | null {
    if (this.headerLimitType) return this.headerLimitType;
    const detail = this.detail;
    return detail ? limitTypeFromDetail(detail) : null;
  }

  /** Seconds to wait before the limit lets a request through: the body's `wait_in_seconds`, else the `Retry-After` header, never capped; `null` when the API sent neither. A daily lockout can report many hours. */
  get waitInSeconds(): number | null {
    const data = this.responseData;
    if (isRecord(data)) {
      const raw = data.wait_in_seconds;
      const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
    }
    return this.retryAfterSeconds;
  }
}

export class TangoTimeoutError extends TangoAPIError {
  constructor(message = "Request timed out", statusCode?: number, responseData?: unknown) {
    super(message, statusCode, responseData);
    this.name = "TangoTimeoutError";
  }
}

export class ShapeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShapeError";

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

export class ShapeValidationError extends ShapeError {
  constructor(message: string) {
    super(message);
    this.name = "ShapeValidationError";
  }
}

export class ShapeParseError extends ShapeError {
  constructor(message: string) {
    super(message);
    this.name = "ShapeParseError";
  }
}

export class TypeGenerationError extends ShapeError {
  constructor(message: string) {
    super(message);
    this.name = "TypeGenerationError";
  }
}

export class ModelInstantiationError extends ShapeError {
  readonly fieldName?: string | null;
  readonly expectedType?: string | null;
  readonly actualValue?: unknown;

  constructor(message: string, fieldName?: string | null, expectedType?: string | null, actualValue?: unknown) {
    super(message);
    this.name = "ModelInstantiationError";
    this.fieldName = fieldName;
    this.expectedType = expectedType;
    this.actualValue = actualValue;
  }
}
