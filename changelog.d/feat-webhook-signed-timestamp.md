### Breaking

- **`WebhookReceiver` and `webhooks listen` verify `X-Tango-Webhook-Signature` by default**, so a delivery carrying only the legacy `X-Tango-Signature` gets a 401 unless `acceptLegacySignature` (`--accept-legacy-signature`) is set. Tango sends both headers from API 5.22.0; a receiver on this version facing an older Tango rejects every delivery.

### Added

- **`verifyWebhookSignature(body, header, secrets, options?)` verifies `X-Tango-Webhook-Signature`** (Tango API 5.22.0), the header that signs `"<t>." + raw body` so a captured delivery can't be replayed: it rejects a `t` more than `toleranceSeconds` (default 300) from now, accepts any matching `v1`, and takes several secrets for a rotation. `verifyWebhookSignatureOrThrow` throws a `WebhookSignatureVerificationError` whose `reason` names the failed check, and `generateWebhookSignature`, `generateTimestampedSignature`, `parseWebhookSignatureHeader`, `WEBHOOK_SIGNATURE_HEADER`, `LEGACY_SIGNATURE_HEADER`, and `DEFAULT_SIGNATURE_TOLERANCE_SECONDS` round it out.
- **`rotateWebhookEndpointSecret(id, { overlapHours })`** issues a new signing secret and returns it once, typed `WebhookEndpointWithSecret`; the old secret keeps signing for `overlapHours` (default 24, 0 to 168).
- **`previous_secret_expires_at` on `WebhookEndpoint`**, parsed to a `Date`: when a rotated-out secret stops signing, or `null`.
- **`WebhookReceiver` takes `additionalSecrets`, `toleranceSeconds`, and `acceptLegacySignature`**, and each `Delivery` records `webhookSignatureHeader` and `verificationFailure`; `tango-node webhooks listen` takes `--accept-legacy-signature`.

### Changed

- **`WebhookEndpoint.secret` is optional**: the API returns it only on create and rotate, so list, get, and update responses no longer carry it. `createWebhookEndpoint()` now returns `WebhookEndpointWithSecret`, whose `secret` is always set.
- **`sign()` and `deliver()` set both signature headers**, as Tango does, and return the new one as `webhookSignature`; a `timestamp` option fixes its `t`.

### Deprecated

- **`verifySignature` and `SIGNATURE_HEADER`**, which check and name the body-only `X-Tango-Signature` header: it carries no timestamp and gets no rotation overlap. Use `verifyWebhookSignature`, and `LEGACY_SIGNATURE_HEADER` where you still mean the old header. `docs/WEBHOOKS.md` covers the migration. Tango stops sending the header in API v6.1.0 (January 2027).
