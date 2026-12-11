/**
 * Tests for src/webhooks/signing.ts.
 *
 * Ported from tango-python's tests/test_webhooks_signing.py. The KNOWN_VECTORS
 * are computed against Node's `node:crypto` HMAC, which has to agree with
 * Python's `hmac` byte-for-byte (both are FIPS-198 HMAC-SHA256).
 */

import { createHmac } from "node:crypto";
import {
  generateSignature,
  generateTimestampedSignature,
  generateWebhookSignature,
  parseSignatureHeader,
  parseWebhookSignatureHeader,
  verifySignature,
  verifyWebhookSignature,
  verifyWebhookSignatureOrThrow,
  WebhookSignatureVerificationError,
} from "../../src/webhooks/signing.js";

function rawHex(body: string | Buffer, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

const KNOWN_VECTORS: [Buffer, string, string][] = [
  [Buffer.from(""), "dev_secret", rawHex(Buffer.from(""), "dev_secret")],
  [
    Buffer.from('{"events":[{"event_type":"entities.updated","uei":"ABC123"}]}'),
    "shh",
    rawHex('{"events":[{"event_type":"entities.updated","uei":"ABC123"}]}', "shh"),
  ],
];

describe("generateSignature", () => {
  it("matches the reference HMAC-SHA256 algorithm", () => {
    for (const [body, secret, expectedHex] of KNOWN_VECTORS) {
      expect(generateSignature(body, secret)).toBe(`sha256=${expectedHex}`);
    }
  });

  it("returns lowercase hex", () => {
    const sig = generateSignature("payload", "secret");
    expect(sig).toBe(sig.toLowerCase());
    const hex = sig.slice("sha256=".length);
    // Must parse cleanly as a hex string.
    expect(/^[0-9a-f]+$/.test(hex)).toBe(true);
  });

  it("accepts string or Buffer body identically", () => {
    const a = generateSignature("hello", "k");
    const b = generateSignature(Buffer.from("hello", "utf8"), "k");
    expect(a).toBe(b);
  });
});

describe("verifySignature", () => {
  it("round-trips with the header form", () => {
    const body = '{"events":[{"event_type":"awards.created"}]}';
    const secret = "rotating-secret";
    const sig = generateSignature(body, secret);
    expect(verifySignature(body, sig, secret)).toBe(true);
  });

  it("accepts a bare hex string (legacy)", () => {
    const body = '{"events":[{"event_type":"awards.created"}]}';
    const secret = "rotating-secret";
    const sig = generateSignature(body, secret);
    const bareHex = sig.slice("sha256=".length);
    expect(verifySignature(body, bareHex, secret)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const secret = "secret";
    const sig = generateSignature("original", secret);
    expect(verifySignature("tampered", sig, secret)).toBe(false);
  });

  it("rejects a wrong secret", () => {
    const sig = generateSignature("body", "right");
    expect(verifySignature("body", sig, "wrong")).toBe(false);
  });

  it("handles missing or empty header", () => {
    expect(verifySignature("body", null, "secret")).toBe(false);
    expect(verifySignature("body", undefined, "secret")).toBe(false);
    expect(verifySignature("body", "", "secret")).toBe(false);
    expect(verifySignature("body", "sha256=", "secret")).toBe(false);
  });

  it("rejects unsupported algorithms", () => {
    // We compute a valid sha256 hex but advertise it as sha1.
    const body = "body";
    const sig = generateSignature(body, "secret");
    const hex = sig.slice("sha256=".length);
    expect(verifySignature(body, `sha1=${hex}`, "secret")).toBe(false);
  });

  it("rejects garbage (non-hex) header values", () => {
    expect(verifySignature("body", "sha256=not-hex!!!", "secret")).toBe(false);
    expect(verifySignature("body", "zzz", "secret")).toBe(false);
  });
});

describe("parseSignatureHeader", () => {
  it("splits the sha256 prefix", () => {
    expect(parseSignatureHeader("sha256=abc123")).toEqual({ algorithm: "sha256", signature: "abc123" });
  });

  it("trims surrounding whitespace", () => {
    expect(parseSignatureHeader("  sha256=abc  ")).toEqual({ algorithm: "sha256", signature: "abc" });
  });

  it("accepts a bare hex string and assumes sha256", () => {
    expect(parseSignatureHeader("abc123")).toEqual({ algorithm: "sha256", signature: "abc123" });
  });

  it("lowercases the algorithm and signature", () => {
    expect(parseSignatureHeader("SHA256=ABCDEF")).toEqual({ algorithm: "sha256", signature: "abcdef" });
  });

  it("returns null for null/empty/malformed input", () => {
    expect(parseSignatureHeader(null)).toBeNull();
    expect(parseSignatureHeader(undefined)).toBeNull();
    expect(parseSignatureHeader("")).toBeNull();
    expect(parseSignatureHeader("  ")).toBeNull();
    expect(parseSignatureHeader("sha256=")).toBeNull();
    expect(parseSignatureHeader("sha256=not-hex!")).toBeNull();
  });
});

describe("generateWebhookSignature", () => {
  const T = 1700000000;

  it("signs `<t>.` + body with each secret, current first", () => {
    const header = generateWebhookSignature("{}", ["new", "old"], T);
    expect(header).toBe(`t=${T},v1=${rawHex(`${T}.{}`, "new")},v1=${rawHex(`${T}.{}`, "old")}`);
  });

  it("does not hex-decode the secret", () => {
    const secret = "ab".repeat(32);
    expect(generateTimestampedSignature("{}", secret, T)).toBe(rawHex(`${T}.{}`, secret));
  });

  it("rejects a fractional or negative timestamp", () => {
    expect(() => generateTimestampedSignature("{}", "s", 1.5)).toThrow(RangeError);
    expect(() => generateTimestampedSignature("{}", "s", -1)).toThrow(RangeError);
  });

  it("requires a secret", () => {
    expect(() => generateWebhookSignature("{}", [], T)).toThrow(TypeError);
  });
});

describe("verifyWebhookSignature", () => {
  const T = 1700000000;
  const body = "{}";
  const good = rawHex(`${T}.{}`, "s");

  it.each([
    [`t=${T},v1=${good}`, T],
    [`t=${T},v1=${good}`, T - 300],
    [`t=${T},v1=${good}`, T + 300],
    [`t=${T},v1=deadbeef,v1=${good}`, T],
    [`v1=${good},t=${T}`, T],
    [`t=${T},v0=x,v1=${good}`, T],
    [` t=${T} , v1=${good.toUpperCase()} `, T],
  ])("accepts %s at now=%i", (header, now) => {
    expect(verifyWebhookSignature(body, header, "s", { now })).toBe(true);
  });

  it.each([
    [`t=${T},v1=${good}`, T + 301],
    [`t=${T},v1=${good}`, T - 301],
    [`t=${T},v1=deadbeef`, T],
    [`t=${T}`, T],
    [`v1=${good}`, T],
  ])("rejects %s at now=%i", (header, now) => {
    expect(verifyWebhookSignature(body, header, "s", { now })).toBe(false);
  });

  it("rejects a tampered body", () => {
    expect(verifyWebhookSignature("{ }", `t=${T},v1=${good}`, "s", { now: T })).toBe(false);
  });

  it("rejects the wrong secret", () => {
    expect(verifyWebhookSignature(body, `t=${T},v1=${good}`, "not-s", { now: T })).toBe(false);
  });

  it("accepts when any configured secret matches any v1", () => {
    const header = generateWebhookSignature(body, ["new", "old"], T);
    expect(verifyWebhookSignature(body, header, ["old"], { now: T })).toBe(true);
    expect(verifyWebhookSignature(body, `t=${T},v1=${rawHex(`${T}.{}`, "old")}`, ["new", "old"], { now: T })).toBe(true);
  });

  it("reads the clock from a Date", () => {
    expect(verifyWebhookSignature(body, `t=${T},v1=${good}`, "s", { now: new Date((T + 10) * 1000) })).toBe(true);
  });

  it("honors a custom tolerance", () => {
    const header = `t=${T},v1=${good}`;
    expect(verifyWebhookSignature(body, header, "s", { now: T + 30, toleranceSeconds: 10 })).toBe(false);
    expect(verifyWebhookSignature(body, header, "s", { now: T + 900, toleranceSeconds: 1000 })).toBe(true);
  });

  it("treats a non-positive tolerance as a caller error", () => {
    expect(() => verifyWebhookSignature(body, `t=${T},v1=${good}`, "s", { toleranceSeconds: 0 })).toThrow(RangeError);
  });

  it("does not accept the legacy body-only digest", () => {
    expect(verifyWebhookSignature(body, `t=${T},v1=${rawHex(body, "s")}`, "s", { now: T })).toBe(false);
  });
});

describe("verifyWebhookSignatureOrThrow", () => {
  const T = 1700000000;
  const good = rawHex(`${T}.{}`, "s");

  it.each([
    [null, T, "missing_header"],
    ["", T, "missing_header"],
    [`v1=${good}`, T, "invalid_timestamp"],
    [`t=abc,v1=${good}`, T, "invalid_timestamp"],
    [`t=1.5,v1=${good}`, T, "invalid_timestamp"],
    [`t=+${T},v1=${good}`, T, "invalid_timestamp"],
    [`t=-${T},v1=${good}`, T, "invalid_timestamp"],
    [`t=${T},t=${T},v1=${good}`, T, "invalid_timestamp"],
    [`t=${T}`, T, "missing_signature"],
    [`t=${T},v1=`, T, "missing_signature"],
    [`t=${T},v1=${good}`, T + 301, "timestamp_outside_tolerance"],
    [`t=${T},v1=deadbeef`, T, "signature_mismatch"],
  ])("reports %s at now=%i as %s", (header, now, reason) => {
    let caught: unknown;
    try {
      verifyWebhookSignatureOrThrow("{}", header, "s", { now });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(WebhookSignatureVerificationError);
    expect((caught as WebhookSignatureVerificationError).reason).toBe(reason);
  });

  it("returns quietly on a match", () => {
    expect(() => verifyWebhookSignatureOrThrow("{}", `t=${T},v1=${good}`, "s", { now: T })).not.toThrow();
  });
});

describe("parseWebhookSignatureHeader", () => {
  it("collects t and every v1, ignoring other keys", () => {
    expect(parseWebhookSignatureHeader("t=1,v1=AA,v2=bb,v1=cc")).toEqual({ timestamp: 1, signatures: ["aa", "cc"] });
  });

  it("returns null for a header it can't use", () => {
    expect(parseWebhookSignatureHeader(undefined)).toBeNull();
    expect(parseWebhookSignatureHeader("t=1")).toBeNull();
    expect(parseWebhookSignatureHeader("v1=aa")).toBeNull();
  });
});
