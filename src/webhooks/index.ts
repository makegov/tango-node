/**
 * Public webhooks surface for `@makegov/tango-node`.
 *
 * Re-exports the signing helpers, the local `WebhookReceiver` used for
 * development / integration testing, and the offline `deliver`/`sign`
 * simulator for driving downstream receivers without provisioning a real
 * Tango alert.
 */

export {
  DEFAULT_SIGNATURE_TOLERANCE_SECONDS,
  LEGACY_SIGNATURE_HEADER,
  SIGNATURE_HEADER,
  SIGNATURE_PREFIX,
  WEBHOOK_SIGNATURE_HEADER,
  WebhookSignatureVerificationError,
  generateSignature,
  generateTimestampedSignature,
  generateWebhookSignature,
  parseSignatureHeader,
  parseWebhookSignatureHeader,
  verifySignature,
  verifyWebhookSignature,
  verifyWebhookSignatureOrThrow,
  type ParsedWebhookSignatureHeader,
  type VerifyWebhookSignatureOptions,
  type WebhookSignatureFailureReason,
} from "./signing.js";

export {
  WebhookReceiver,
  withRunning,
  type Delivery,
  type WebhookReceiverOptions,
  type RunningReceiver,
} from "./receiver.js";

export { deliver, sign, stableStringify } from "./simulate.js";
export type {
  DeliverOptions,
  SignOptions,
  SignedRequest,
  SimulatePayload,
  SimulationResult,
} from "./simulate.js";
