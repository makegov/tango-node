/**
 * HMAC-SHA256 signing for Tango webhook deliveries.
 *
 * Tango sends two signature headers on every delivery:
 *
 *     X-Tango-Webhook-Signature: t=<unix seconds>,v1=<hex>[,v1=<hex>]
 *     X-Tango-Signature: sha256=<hex>      (deprecated)
 *
 * Verify `X-Tango-Webhook-Signature` with {@link verifyWebhookSignature}. Each `v1` is the lowercase hex HMAC-SHA256 of `"<t>." + raw body`, keyed by the endpoint's secret; during a secret rotation there is one `v1` per active secret. A `t` more than the tolerance (default 300 seconds) away from now is rejected, so a captured delivery can't be replayed later.
 *
 * `X-Tango-Signature` signs the raw body alone, carries no timestamp, and is signed with the current secret only. {@link verifySignature} still checks it.
 *
 * Verifiers must operate on the **raw request body**: re-serializing parsed JSON produces a different signature.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

/** The current signature header. Verify it with {@link verifyWebhookSignature}. */
export const WEBHOOK_SIGNATURE_HEADER = "X-Tango-Webhook-Signature";

/** The deprecated body-only signature header, `sha256=<hex>`. Tango still sends it alongside {@link WEBHOOK_SIGNATURE_HEADER}. */
export const LEGACY_SIGNATURE_HEADER = "X-Tango-Signature";

/**
 * The deprecated body-only signature header.
 *
 * @deprecated Names the legacy header. Use {@link LEGACY_SIGNATURE_HEADER} when you mean it, or verify {@link WEBHOOK_SIGNATURE_HEADER} instead.
 */
export const SIGNATURE_HEADER = LEGACY_SIGNATURE_HEADER;

export const SIGNATURE_PREFIX = "sha256=";

/** How far, in seconds, a signature's `t` may be from now before {@link verifyWebhookSignature} rejects it. */
export const DEFAULT_SIGNATURE_TOLERANCE_SECONDS = 300;

/** Why {@link verifyWebhookSignatureOrThrow} rejected a delivery. */
export type WebhookSignatureFailureReason =
  | "missing_header"
  | "invalid_timestamp"
  | "missing_signature"
  | "timestamp_outside_tolerance"
  | "signature_mismatch";

/** Thrown by {@link verifyWebhookSignatureOrThrow} when a delivery fails verification; `reason` says which check failed. */
export class WebhookSignatureVerificationError extends Error {
  readonly reason: WebhookSignatureFailureReason;

  constructor(reason: WebhookSignatureFailureReason, message: string) {
    super(message);
    this.name = "WebhookSignatureVerificationError";
    this.reason = reason;
  }
}

/** Options for {@link verifyWebhookSignature} and {@link verifyWebhookSignatureOrThrow}. */
export interface VerifyWebhookSignatureOptions {
  /** Maximum allowed distance between the signature's `t` and now, in seconds. Defaults to 300; must be positive. */
  toleranceSeconds?: number;
  /** The current time, as a `Date` or Unix seconds. Defaults to the system clock; set it in tests. */
  now?: Date | number;
}

/** A parsed `X-Tango-Webhook-Signature` header. */
export interface ParsedWebhookSignatureHeader {
  /** Unix seconds when Tango signed the request. */
  timestamp: number;
  /** Every `v1` digest, lowercased, in header order. */
  signatures: string[];
}

function toBuffer(body: string | Buffer): Buffer {
  return typeof body === "string" ? Buffer.from(body, "utf8") : body;
}

function hmacHex(secret: string, ...parts: Buffer[]): string {
  const mac = createHmac("sha256", secret);
  for (const part of parts) mac.update(part);
  return mac.digest("hex");
}

function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function toSecretList(secrets: string | readonly string[]): string[] {
  const list = typeof secrets === "string" ? [secrets] : [...secrets];
  if (list.length === 0 || list.some((s) => typeof s !== "string" || s === "")) {
    throw new TypeError("At least one non-empty webhook signing secret is required");
  }
  return list;
}

function toUnixSeconds(now: Date | number | undefined): number {
  if (now === undefined) return Math.floor(Date.now() / 1000);
  if (now instanceof Date) return Math.floor(now.getTime() / 1000);
  return now;
}

/**
 * Generate a legacy `X-Tango-Signature` value for the given body and secret.
 *
 * Returns the header-style value: `sha256=<lowercase hex>`.
 */
export function generateSignature(body: string | Buffer, secret: string): string {
  return `${SIGNATURE_PREFIX}${hmacHex(secret, toBuffer(body))}`;
}

/** Return the bare lowercase hex HMAC-SHA256 of `"<timestamp>." + body`, keyed by `secret`: one `v1` value of `X-Tango-Webhook-Signature`. */
export function generateTimestampedSignature(body: string | Buffer, secret: string, timestamp: number): string {
  if (!Number.isSafeInteger(timestamp) || timestamp < 0) {
    throw new RangeError("timestamp must be a non-negative integer number of Unix seconds");
  }
  return hmacHex(secret, Buffer.from(`${timestamp}.`, "ascii"), toBuffer(body));
}

/**
 * Build an `X-Tango-Webhook-Signature` value: `t=<timestamp>,v1=<hex>`, with one `v1` per secret in the order given (Tango sends the current secret first).
 *
 * `timestamp` is Unix seconds and defaults to now.
 */
export function generateWebhookSignature(
  body: string | Buffer,
  secrets: string | readonly string[],
  timestamp: number = Math.floor(Date.now() / 1000),
): string {
  const bytes = toBuffer(body);
  const v1 = toSecretList(secrets).map((secret) => `v1=${generateTimestampedSignature(bytes, secret, timestamp)}`);
  return [`t=${timestamp}`, ...v1].join(",");
}

/**
 * Parse an `X-Tango-Webhook-Signature` header.
 *
 * Elements are read by key, not position, and unknown keys are ignored. Returns `null` when the header is absent, has no `t`, more than one `t`, a non-integer `t`, or no `v1`.
 */
export function parseWebhookSignatureHeader(header: string | null | undefined): ParsedWebhookSignatureHeader | null {
  const result = parseWebhookHeader(header);
  return "reason" in result ? null : result;
}

function parseWebhookHeader(
  header: string | null | undefined,
): ParsedWebhookSignatureHeader | { reason: WebhookSignatureFailureReason; message: string } {
  if (!header || !header.trim()) {
    return { reason: "missing_header", message: `Missing ${WEBHOOK_SIGNATURE_HEADER} header` };
  }
  const timestamps: string[] = [];
  const signatures: string[] = [];
  for (const element of header.split(",")) {
    const trimmed = element.trim();
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (key === "t") timestamps.push(value);
    else if (key === "v1" && value) signatures.push(value.toLowerCase());
  }
  if (timestamps.length !== 1 || !/^\d+$/.test(timestamps[0])) {
    return { reason: "invalid_timestamp", message: "Signature header needs exactly one integer `t`" };
  }
  const timestamp = Number(timestamps[0]);
  if (!Number.isSafeInteger(timestamp)) {
    return { reason: "invalid_timestamp", message: "Signature header `t` is out of range" };
  }
  if (signatures.length === 0) {
    return { reason: "missing_signature", message: "Signature header has no `v1` signature" };
  }
  return { timestamp, signatures };
}

/**
 * Verify an `X-Tango-Webhook-Signature` header, throwing a {@link WebhookSignatureVerificationError} whose `reason` names the failed check.
 *
 * Pass every secret you currently accept (for example the old and new one while you roll a rotation out): verification succeeds if any secret matches any `v1`. Comparison is constant-time.
 *
 * @throws {TypeError} when no secret is given.
 * @throws {RangeError} when `toleranceSeconds` isn't a positive number.
 */
export function verifyWebhookSignatureOrThrow(
  body: string | Buffer,
  header: string | null | undefined,
  secrets: string | readonly string[],
  options: VerifyWebhookSignatureOptions = {},
): void {
  const secretList = toSecretList(secrets);
  const tolerance = options.toleranceSeconds ?? DEFAULT_SIGNATURE_TOLERANCE_SECONDS;
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new RangeError("toleranceSeconds must be a positive number");
  }

  const parsed = parseWebhookHeader(header);
  if ("reason" in parsed) throw new WebhookSignatureVerificationError(parsed.reason, parsed.message);

  const now = toUnixSeconds(options.now);
  if (Math.abs(now - parsed.timestamp) > tolerance) {
    throw new WebhookSignatureVerificationError(
      "timestamp_outside_tolerance",
      `Signature timestamp is more than ${tolerance} seconds from now`,
    );
  }

  const bytes = toBuffer(body);
  for (const secret of secretList) {
    const expected = generateTimestampedSignature(bytes, secret, parsed.timestamp);
    if (parsed.signatures.some((candidate) => constantTimeEqual(expected, candidate))) return;
  }
  throw new WebhookSignatureVerificationError("signature_mismatch", "No signature matches the payload");
}

/**
 * Verify an `X-Tango-Webhook-Signature` header against the raw body. Returns `false` for a missing or malformed header, a timestamp outside the tolerance, or no matching signature.
 *
 * Use {@link verifyWebhookSignatureOrThrow} to learn which check failed.
 *
 * @throws {TypeError} when no secret is given.
 * @throws {RangeError} when `toleranceSeconds` isn't a positive number.
 */
export function verifyWebhookSignature(
  body: string | Buffer,
  header: string | null | undefined,
  secrets: string | readonly string[],
  options: VerifyWebhookSignatureOptions = {},
): boolean {
  try {
    verifyWebhookSignatureOrThrow(body, header, secrets, options);
    return true;
  } catch (err) {
    if (err instanceof WebhookSignatureVerificationError) return false;
    throw err;
  }
}

/**
 * Parse an `X-Tango-Signature` header value into `{ algorithm, signature }`.
 *
 * Accepts both the canonical `sha256=<hex>` form and a bare hex string, in which case `algorithm` defaults to `"sha256"`. Returns `null` for absent, empty, or malformed values (e.g. `"sha256="` with no digest, or `"sha256=zzz"` with non-hex chars).
 */
export function parseSignatureHeader(header: string | null | undefined): { algorithm: string; signature: string } | null {
  if (!header) return null;
  const stripped = header.trim();
  if (!stripped) return null;

  let algorithm: string;
  let signature: string;

  const eqIdx = stripped.indexOf("=");
  if (eqIdx > 0) {
    algorithm = stripped.slice(0, eqIdx).toLowerCase();
    signature = stripped.slice(eqIdx + 1);
  } else {
    algorithm = "sha256";
    signature = stripped;
  }

  if (!signature) return null;
  if (!/^[0-9a-fA-F]+$/.test(signature)) return null;

  return { algorithm, signature: signature.toLowerCase() };
}

/**
 * Verify a legacy `X-Tango-Signature` header against a body and secret.
 *
 * Header format: `sha256=<hex>`, or a bare hex string. Constant-time comparison; returns `false` for absent, empty, malformed, or mismatched headers and never throws on mismatch.
 *
 * @deprecated `X-Tango-Signature` carries no timestamp, so a captured delivery verifies forever, and it is signed with the current secret only, so it gets no rotation overlap. Verify `X-Tango-Webhook-Signature` with {@link verifyWebhookSignature}.
 */
export function verifySignature(body: string | Buffer, header: string | null | undefined, secret: string): boolean {
  const parsed = parseSignatureHeader(header);
  if (!parsed) return false;
  if (parsed.algorithm !== "sha256") return false;
  const expectedHex = hmacHex(secret, toBuffer(body));
  return constantTimeEqual(expectedHex, parsed.signature);
}
