# Webhooks Guide

This guide covers everything `@makegov/tango-node` provides for **building, testing, and operating webhook integrations against the Tango API**: signing helpers, signature verification, and management commands for endpoints and alerts.

If you only need the SDK method signatures, see [`API_REFERENCE.md` § Webhooks](API_REFERENCE.md#webhooks-v2). For the API-level contract (signing scheme, event taxonomy, retry behavior), see the [Tango Webhooks Partner Guide](https://docs.makegov.com/webhooks-user-guide/).

> **Breaking change in v0.4.0**: subject-based webhook subscriptions have been removed. Use the [Alerts API](#alerts-filter-subscription-api) for filter-based delivery. Mirrors [makegov/tango#2267](https://github.com/makegov/tango/issues/2267).

---

## Contents

- [Install](#install)
- [Concepts in 60 seconds](#concepts-in-60-seconds)
- [Quickstart: zero to receiving](#quickstart-zero-to-receiving)
- [Programmatic use](#programmatic-use)
  - [Signature verification in your handler](#signature-verification-in-your-handler)
  - [Migrating from `X-Tango-Signature`](#migrating-from-x-tango-signature)
  - [Generating signatures (for testing)](#generating-signatures-for-testing)
  - [Parsing the signature header](#parsing-the-signature-header)
- [Webhook write API](#webhook-write-api)
  - [Endpoints](#endpoints)
  - [Alerts (filter-subscription API)](#alerts-filter-subscription-api)
  - [Event types and sample payloads](#event-types-and-sample-payloads)
  - [Test delivery](#test-delivery)
- [Common workflows](#common-workflows)
- [Troubleshooting](#troubleshooting)

---

## Install

```bash
npm install @makegov/tango-node
# or
yarn add @makegov/tango-node
# or
pnpm add @makegov/tango-node
```

The signing helpers and full webhook write API are included in the default install — no extras needed.

```ts
import { TangoClient, generateWebhookSignature, verifyWebhookSignature, parseWebhookSignatureHeader, WEBHOOK_SIGNATURE_HEADER } from "@makegov/tango-node";
```

---

## Concepts in 60 seconds

Tango webhooks have three pieces of state:

| Concept      | What it is                                                              | Tango term           |
| ------------ | ----------------------------------------------------------------------- | -------------------- |
| **Endpoint** | The URL Tango POSTs to, plus a generated signing secret                 | `WebhookEndpoint`    |
| **Alert**    | A saved query-filter that fires deliveries when matching records appear | `WebhookAlert`       |
| **Delivery** | A single signed POST Tango makes when a matching event fires            | (the request itself) |

A typical setup:

1. **Create an endpoint** with the public URL of your handler. Tango returns a `secret` once, in the create response; save it, since no later read returns it (rotate it to get a new one).
2. **Create one or more alerts** describing the records your handler cares about (e.g. new IT-services contracts).
3. **Tango POSTs** to your endpoint when matching records appear. The body is JSON; the header `X-Tango-Webhook-Signature: t=<unix seconds>,v1=<hex>` carries the HMAC-SHA256 of `"<t>." + raw body`, keyed by your endpoint's secret. The deprecated `X-Tango-Signature: sha256=<hex>` header is still sent alongside it.
4. **Your handler verifies the signature**, parses the body, and acts on it.

---

## Quickstart: zero to receiving

Assumes you have a `TANGO_API_KEY` and want to receive webhooks for new IT-services contracts.

### 1. See what you can subscribe to

```ts
import { TangoClient } from "@makegov/tango-node";

const client = new TangoClient({ apiKey: process.env.TANGO_API_KEY });
const info = await client.listWebhookEventTypes();
console.log(info.event_types);
// [{ event_type: "alerts.contract.match", description: "...", schema_version: 1 }, ...]
```

The list is served by the API, so the SDK hardcodes no event types and a new one needs no SDK release.
`alerts.federal_register.match`, `alerts.ebuy_request.match` and `alerts.award_announcement.match` are among them, so `createWebhookAlert({ query_type: "federal_register", ... })`, `query_type: "ebuy_request"` and `query_type: "award_announcement"` work.

### 2. See what a payload looks like

```ts
const sample = await client.getWebhookSamplePayload({ eventType: "alerts.contract.match" });
console.log(JSON.stringify(sample, null, 2));
```

Fetches the canonical JSON shape Tango will deliver for that event type. No alert needed.

### 3. Register your endpoint and alert

When you're ready for end-to-end testing, expose your local handler via a tunnel (`ngrok http 3000`, `cloudflared tunnel`, etc.) and register that public URL with Tango:

```ts
// Endpoint names are unique per user. Tango returns a secret — save it.
const endpoint = await client.createWebhookEndpoint({
  callbackUrl: "https://<your-tunnel>.ngrok.io/tango/webhooks",
  name: "dev",
});
console.log("Secret:", endpoint.secret); // save this: only create and rotate return it

// Create an alert — fires when matching records appear
const alert = await client.createWebhookAlert({
  name: "New IT cloud contracts",
  query_type: "contract", // singular — required
  filters: { naics: "541511" }, // any /api/contracts/ filter
});
```

### 4. Force a test delivery

```ts
const result = await client.testWebhookEndpoint(endpoint.id);
console.log(result.success, result.status_code);
```

You should see a signed delivery hit your handler carrying both the `X-Tango-Webhook-Signature` and the deprecated `X-Tango-Signature` headers.

---

## Programmatic use

### Signature verification in your handler

`verifyWebhookSignature` is the only function you need in production. It takes `(body, header, secrets, options?)`: the raw body, the `X-Tango-Webhook-Signature` header, and your endpoint's secret (or several, during a rotation).

Call it on the **raw request body bytes**, not on a re-serialized parsed body. The HMAC is computed over the exact bytes Tango sent; reformatting or reordering keys breaks it.

```ts
import { verifyWebhookSignature } from "@makegov/tango-node";

// Express example
app.post("/tango/webhooks", express.raw({ type: "application/json" }), (req, res) => {
  const rawBody = req.body; // Buffer — express.raw() gives you bytes
  const signatureHeader = req.headers["x-tango-webhook-signature"] as string | undefined;

  if (!verifyWebhookSignature(rawBody, signatureHeader, process.env.TANGO_WEBHOOK_SECRET!)) {
    return res.status(401).json({ error: "invalid_signature" });
  }

  const payload = JSON.parse(rawBody.toString("utf8"));
  // ... act on payload.events ...
  res.json({ ok: true });
});
```

`verifyWebhookSignature` signature:

```ts
function verifyWebhookSignature(
  body: string | Buffer,
  header: string | null | undefined,
  secrets: string | readonly string[],
  options?: { toleranceSeconds?: number; now?: Date | number },
): boolean;
```

- The header is `t=<unix seconds>,v1=<hex>[,v1=<hex>]`. Each `v1` is the lowercase hex HMAC-SHA256 of `"<t>." + raw body`, keyed by the secret string itself (don't hex-decode it).
- Returns `false` when the header is missing or malformed, when `t` is more than `toleranceSeconds` (default 300) away from now in either direction, or when no `v1` matches. That window is what stops a captured delivery from being replayed later. Comparison is constant-time.
- Throws `TypeError` when you pass no secret and `RangeError` for a `toleranceSeconds` of 0 or less: those are caller errors, not failed deliveries.
- `now` (a `Date` or Unix seconds) pins the clock, for tests.

To learn _why_ a delivery failed, call `verifyWebhookSignatureOrThrow` instead. It returns nothing on success and throws a `WebhookSignatureVerificationError` whose `reason` is one of `missing_header`, `invalid_timestamp`, `missing_signature`, `timestamp_outside_tolerance`, or `signature_mismatch`.

**Rotating the secret.** `rotateWebhookEndpointSecret(id, { overlapHours })` issues a new secret and returns it once. For `overlapHours` (default 24, at most 168) Tango signs each delivery with both secrets, one `v1` each, so deploy the new secret any time in that window. A handler that holds both while it rolls out can pass them together: `verifyWebhookSignature(rawBody, header, [newSecret, oldSecret])` succeeds if either matches.

**Fastify example:**

```ts
import { verifyWebhookSignature } from "@makegov/tango-node";

fastify.addContentTypeParser("application/json", { parseAs: "buffer" }, (req, body, done) => {
  done(null, body);
});

fastify.post("/tango/webhooks", async (request, reply) => {
  const rawBody = request.body as Buffer;
  const signatureHeader = request.headers["x-tango-webhook-signature"] as string | undefined;

  if (!verifyWebhookSignature(rawBody, signatureHeader, process.env.TANGO_WEBHOOK_SECRET!)) {
    reply.code(401).send({ error: "invalid_signature" });
    return;
  }

  const payload = JSON.parse(rawBody.toString("utf8"));
  // ... handle payload ...
  reply.send({ ok: true });
});
```

### Migrating from `X-Tango-Signature`

`X-Tango-Signature: sha256=<hex>` signs the raw body alone. It carries no timestamp, so a captured delivery verifies forever, and it is always signed with the current secret only, so it gets no overlap window when you rotate. Tango still sends it on every delivery during the transition; removing it is a future major API version. `verifySignature(body, header, secret)` still checks it and is now deprecated.

To migrate a handler:

1. Read `X-Tango-Webhook-Signature` instead of `X-Tango-Signature`.
2. Replace `verifySignature(rawBody, header, secret)` with `verifyWebhookSignature(rawBody, header, secret)`. Same argument order, same raw body.
3. Make sure your server's clock is in sync (NTP); a clock more than five minutes off rejects every delivery. Widen `toleranceSeconds` only if you must.
4. The local `WebhookReceiver` (and `tango-node webhooks listen`) verifies the new header by default. Pass `acceptLegacySignature: true` (`--accept-legacy-signature`) only to accept a delivery that carries the legacy header and not the new one, such as one from an older simulator.

### Generating signatures (for testing)

`generateWebhookSignature` produces the `X-Tango-Webhook-Signature` value Tango sends. Use it in tests to sign synthetic payloads before POSTing to your handler.

```ts
import { generateWebhookSignature, WEBHOOK_SIGNATURE_HEADER } from "@makegov/tango-node";

const body = Buffer.from(
  JSON.stringify({
    event_type: "alerts.entity.match",
    alert_id: "alert_123",
    query_type: "entity",
    filters: { uei: "ABC123" },
    matches: { new: [], modified: [], new_count: 0, modified_count: 0 },
    checked_at: "2024-01-01T00:00:00Z",
  }),
);

const signatureHeader = generateWebhookSignature(body, "test_secret");
// → "t=<now>,v1=<lowercase hex>"

// Drive your handler directly (e.g. in a test):
const response = await fetch("http://localhost:3000/tango/webhooks", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    [WEBHOOK_SIGNATURE_HEADER]: signatureHeader,
  },
  body,
});
```

`generateWebhookSignature` signature:

```ts
function generateWebhookSignature(body: string | Buffer, secrets: string | readonly string[], timestamp?: number): string;
// Returns: "t=<timestamp>,v1=<hex>" with one v1 per secret, in order
```

`timestamp` is Unix seconds and defaults to now; pass a fixed one for reproducible output. `generateTimestampedSignature(body, secret, timestamp)` returns a single bare `v1` digest. `sign(payload, secret)` and `deliver(...)` from the simulator set both headers, as Tango does.

`generateSignature(body, secret)` still returns the legacy `sha256=<hex>` value for `X-Tango-Signature` (`LEGACY_SIGNATURE_HEADER`). `SIGNATURE_HEADER` is a deprecated alias of `LEGACY_SIGNATURE_HEADER`.

### Parsing the signature header

`parseWebhookSignatureHeader` breaks an `X-Tango-Webhook-Signature` value into its timestamp and `v1` digests, ignoring keys it doesn't know:

```ts
import { parseWebhookSignatureHeader } from "@makegov/tango-node";

parseWebhookSignatureHeader("t=1700000000,v1=abc,v1=def");
// → { timestamp: 1700000000, signatures: ["abc", "def"] }

parseWebhookSignatureHeader("v1=abc");
// → null  (no t)
```

`parseSignatureHeader` does the same for a legacy `X-Tango-Signature` value. Mainly useful for debugging or building custom verification logic.

```ts
import { parseSignatureHeader } from "@makegov/tango-node";

const parsed = parseSignatureHeader("sha256=abc123def456");
// → { algorithm: "sha256", signature: "abc123def456" }

const bad = parseSignatureHeader("sha256=");
// → null  (empty digest)

const missing = parseSignatureHeader(null);
// → null
```

Returns `null` for absent, empty, or malformed values (non-hex digest, empty digest). Never throws.

---

## Webhook write API

All methods are on `TangoClient`. They're async and return Promises. Webhook APIs require **Large / Enterprise** tier access.

### Endpoints

An endpoint is the URL Tango POSTs to, paired with a signing secret.

```ts
const client = new TangoClient({ apiKey: process.env.TANGO_API_KEY });

// List
const list = await client.listWebhookEndpoints({ page: 1, limit: 25 });

// Get one
const endpoint = await client.getWebhookEndpoint("ENDPOINT_UUID");

// Create — `name` is required and must be unique per user; save the returned `secret`
const created = await client.createWebhookEndpoint({
  callbackUrl: "https://example.com/tango/webhooks",
  name: "Production handler",
  isActive: true, // default true
});
console.log("Secret:", created.secret); // only create and rotate return it — save it

// Update
await client.updateWebhookEndpoint(created.id, { isActive: false });

// Rotate the signing secret; the old one keeps signing for overlapHours (default 24, 0–168)
const rotated = await client.rotateWebhookEndpointSecret(created.id, { overlapHours: 24 });
console.log("New secret:", rotated.secret, "old one retires at", rotated.previous_secret_expires_at);

// Delete
await client.deleteWebhookEndpoint(created.id);
```

`createWebhookEndpoint` and `rotateWebhookEndpointSecret` return a `WebhookEndpointWithSecret`, whose `secret` is always set. List, get, and update responses never carry it.

`createWebhookEndpoint` also accepts the snake_case canonical API form directly (`callback_url`, `is_active`). CamelCase is preferred for new code.

**`WebhookEndpoint` shape:**

```ts
interface WebhookEndpoint {
  id: string;
  name: string;
  callback_url: string;
  secret?: string; // only on the create and rotate-secret responses
  is_active: boolean;
  disabled_reason: string; // "" while active
  disabled_at: Date | null;
  previous_secret_expires_at: Date | null; // when the rotated-out secret stops signing, or null
  created_at: Date;
  updated_at: Date;
}
```

### Alerts (filter-subscription API)

Alerts are the SDK's interface for telling Tango "deliver me records matching this filter." Subject-based subscriptions (match by event type + specific subject IDs) were removed in v0.4.0 — alerts are now the only way to subscribe.

```ts
// Create
const alert = await client.createWebhookAlert({
  name: "New IT cloud contracts",
  query_type: "contract", // singular — required
  filters: { naics: "541511" }, // required, non-empty
  frequency: "daily", // optional
});

// List
const alerts = await client.listWebhookAlerts({ page: 1, pageSize: 25 });

// Get
const alert = await client.getWebhookAlert("ALERT_UUID");

// Update
await client.updateWebhookAlert("ALERT_UUID", { name: "Updated name" });

// Delete
await client.deleteWebhookAlert("ALERT_UUID");
```

**`WebhookAlert` shape:**

```ts
interface WebhookAlert {
  alert_id: string;
  name: string;
  query_type: string;
  filters: Record<string, unknown>;
  frequency: string;
  cron_expression: string | null;
  status: "active" | "paused";
  created_at: Date;
  last_checked_at: Date | null;
  match_count: number;
}
```

### Event types and sample payloads

```ts
// List all supported event types
const info = await client.listWebhookEventTypes();
// info.event_types → [{ event_type, description, schema_version }]

// Fetch a canonical sample payload for one event type
const sample = await client.getWebhookSamplePayload({ eventType: "alerts.contract.match" });

// Or fetch sample payloads for all event types at once
const all = await client.getWebhookSamplePayload();
```

`getWebhookSamplePayload` wraps `GET /api/webhooks/endpoints/sample-payload/`. When `eventType` is omitted, returns all event types. Each `sample_delivery` carries `timestamp` (parsed to a `Date`), `delivery_id`, and `events`. The response includes `signature_header`, the `X-Tango-Webhook-Signature` format, and `legacy_signature_header`, the deprecated `X-Tango-Signature` format — useful for understanding the wire format.

### Test delivery

Force Tango to POST a real test delivery to a registered endpoint:

```ts
const result = await client.testWebhookEndpoint("ENDPOINT_UUID");
console.log(result.success); // boolean
console.log(result.status_code); // HTTP code Tango got from your endpoint
console.log(result.response_time_ms);
console.log(result.message);
console.log(result.error); // set on failure
```

**`WebhookTestDeliveryResult` shape:**

```ts
interface WebhookTestDeliveryResult {
  success: boolean;
  status_code?: number;
  response_time_ms?: number;
  endpoint_url?: string;
  message?: string;
  error?: string;
  test_payload?: Record<string, unknown>;
}
```

`testWebhookDelivery(options?)` is a legacy alias that accepts `{ endpointId?: string }`. If `endpointId` is omitted, the API auto-resolves the caller's only endpoint (404 if none, 400 if multiple). Prefer `testWebhookEndpoint` for new code.

---

## Common workflows

### "Set me up to receive contract-match alerts from scratch"

```ts
import { TangoClient } from "@makegov/tango-node";

const client = new TangoClient({ apiKey: process.env.TANGO_API_KEY });

// 1. Confirm available event types
const { event_types } = await client.listWebhookEventTypes();
console.log(event_types.map((e) => e.event_type));

// 2. Create endpoint — expose your handler via ngrok/cloudflared first
const endpoint = await client.createWebhookEndpoint({
  callbackUrl: "https://<id>.ngrok.io/tango/webhooks",
});
// Save endpoint.secret — you need it to verify incoming deliveries, and no later read returns it
process.env.TANGO_WEBHOOK_SECRET = endpoint.secret;

// 3. Create an alert — fires when matching records appear
await client.createWebhookAlert({
  name: "New IT cloud contracts",
  query_type: "contract",
  filters: { naics: "541511" },
});

// 4. Force a test delivery to verify your handler is reachable
const result = await client.testWebhookEndpoint(endpoint.id);
console.log("Delivery success:", result.success, "Status:", result.status_code);
```

### "Verify a Tango delivery in any HTTP framework"

```ts
import { verifyWebhookSignature } from "@makegov/tango-node";

// The pattern is the same in Express, Fastify, Hono, Next.js API routes, etc.:
// 1. Get raw body bytes BEFORE any JSON parsing middleware
// 2. Get the X-Tango-Webhook-Signature header
// 3. Call verifyWebhookSignature(rawBody, header, secret)

function handleTangoWebhook(rawBody: Buffer, signatureHeader: string | undefined) {
  if (!verifyWebhookSignature(rawBody, signatureHeader, process.env.TANGO_WEBHOOK_SECRET!)) {
    throw new Error("invalid_signature");
  }
  return JSON.parse(rawBody.toString("utf8"));
}
```

### "Test my handler in a unit test (no network)"

Use `generateWebhookSignature` to sign synthetic payloads and POST them directly to your handler — no Tango account or live endpoint needed:

```ts
import { generateWebhookSignature, WEBHOOK_SIGNATURE_HEADER } from "@makegov/tango-node";

const secret = "test_secret";
const payload = {
  timestamp: "2024-01-01T00:00:00Z",
  events: [{ event_type: "alerts.contract.match", record: { piid: "ABC123" } }],
};
const rawBody = Buffer.from(JSON.stringify(payload));
const sig = generateWebhookSignature(rawBody, secret);

// Drive your handler directly — e.g. with supertest or a test fetch:
const res = await request(app).post("/tango/webhooks").set("Content-Type", "application/json").set(WEBHOOK_SIGNATURE_HEADER, sig).send(rawBody);

expect(res.status).toBe(200);
```

### "Inspect what bytes Tango actually sends"

```ts
const sample = await client.getWebhookSamplePayload({ eventType: "alerts.contract.match" });
// sample.signature_header shows the X-Tango-Webhook-Signature format
// sample.sample_delivery shows the exact JSON body shape
console.log(JSON.stringify(sample.sample_delivery, null, 2));
```

---

## Troubleshooting

**Signature always fails.** Verify on raw bytes, not on a re-serialized parsed body. The HMAC is over exact bytes; reformatting whitespace or reordering keys breaks it. Most frameworks expose the raw body separately from a parsed JSON shortcut — use the raw one. In Express, use `express.raw({ type: "application/json" })` before your route handler.

**`verifyWebhookSignature` returns `false` even with the right secret.** Check argument order: it's `(body, header, secrets)` — the header is second, secret is third. Then check you're passing `X-Tango-Webhook-Signature`, not the legacy `X-Tango-Signature`, and that your clock is within five minutes of real time. `verifyWebhookSignatureOrThrow` names the failed check.

**`createWebhookEndpoint` returns 400 or "endpoint already exists".** Endpoint names are unique per user — if you've already created one with that `name`, either pick a different name or use `listWebhookEndpoints()` to find the existing one and reuse its ID.

**`createWebhookAlert` throws `TangoValidationError: query_type is required`.** The `query_type` field is singular — `"contract"`, not `"contracts"`.

**An alert never fires when a record just reaches its date — except `sled_opportunity`.** An exclusion passing its termination date, or a DIBBS RFQ/RFP passing its close date, emits nothing: open/closed and in-force are derived at query time, so no stored row changes. Poll `listExclusions({ active: true })` / `listDibbsRfqs({ open: true })` if you need to observe expiry.

`sled_opportunity` is the one exception. A state solicitation's liveness is a stored `status` column Tango recomputes every fifteen minutes rather than deriving per request, so a deadline passing **is** a write and `alerts.sled_opportunity.match` can follow it. There is no `sled_forecast` query type — a forecast has no deadline, so nothing transitions — and SLED revisions and attachments are not separately alertable: subscribe to `sled_opportunity` and filter on `change_seen_after` or `revision_kind`.

**`testWebhookEndpoint` returns `success: false`.** Tango reached your endpoint but got a non-2xx response. Check `result.status_code` in the result, then look at your handler's logs: the API doesn't return your endpoint's response body.

**`getWebhookSamplePayload` throws with 401.** Set `TANGO_API_KEY` (or pass `apiKey` to `TangoClient`). This endpoint requires authentication.

**`listWebhookAlerts` returns an empty array unexpectedly.** Check your API key — alerts are scoped to the authenticated user. Also confirm the endpoint UUID associated with your alerts matches your current endpoint (alerts pointing at a deleted endpoint aren't automatically cleaned up).
