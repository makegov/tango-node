/** A webhook endpoint as the API returns it. `custom_headers`, `destination_type`, and `auth_token` are write-only, so no response carries them. */
export interface WebhookEndpoint {
  id: string;
  name: string;
  callback_url: string;
  /** The endpoint's HMAC signing secret. Only `createWebhookEndpoint()` and `rotateWebhookEndpointSecret()` return it; list, get, and update responses never do. */
  secret?: string;
  is_active: boolean;
  /** Why the endpoint was disabled, such as an administrator's pause or a maintenance freeze; `""` while it is active. */
  disabled_reason: string;
  /** When the endpoint was disabled, or `null`. */
  disabled_at: Date | null;
  /** When the secret replaced by the last rotation stops signing deliveries, or `null` when only the current secret signs. */
  previous_secret_expires_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

/** An endpoint with its signing secret: the create and rotate-secret responses, the only ones that carry it. Store the secret when you get it. */
export interface WebhookEndpointWithSecret extends WebhookEndpoint {
  secret: string;
}

export interface RotateWebhookEndpointSecretOptions {
  /** Hours the old secret keeps signing deliveries alongside the new one, 0 to 168. Defaults to the API's 24; 0 retires it at once. */
  overlapHours?: number;
}

export interface WebhookEndpointCreateInput {
  name: string;
  callback_url: string;
  is_active?: boolean;
}

export type WebhookEndpointUpdateInput = Partial<WebhookEndpointCreateInput>;

/**
 * Filter-based subscription via the convenience `/api/webhooks/alerts/` API.
 *
 * Note the field naming differs from the canonical subscriptions endpoint:
 * - `name` (here) vs `subscription_name` (canonical)
 * - `filters` (here) vs `filter_definition` (canonical)
 * - `query_type` is SINGULAR in both ("contract" not "contracts").
 */
export interface WebhookAlertCreateInput {
  name: string;
  query_type: string;
  filters: Record<string, unknown>;
  frequency?: string;
  cron_expression?: string;
  /**
   * Endpoint UUID to deliver matches to. Required for accounts with multiple
   * webhook endpoints; optional for single-endpoint accounts (the API will
   * auto-resolve the sole endpoint). Server support landed in tango#2256.
   */
  endpoint?: string;
}

export interface WebhookAlert {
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

export interface WebhookEventType {
  event_type: string;
  description: string;
  schema_version: number;
}

export interface WebhookEventTypesResponse {
  event_types: WebhookEventType[];
}

export interface WebhookTestDeliveryResult {
  success: boolean;
  status_code?: number;
  response_time_ms?: number;
  endpoint_url?: string;
  message?: string;
  error?: string;
  test_payload?: Record<string, unknown>;
}

export interface WebhookSampleDelivery {
  timestamp: Date;
  delivery_id: string;
  events: Array<Record<string, unknown>>;
}

export interface WebhookSamplePayloadSingleResponse {
  event_type: string;
  sample_delivery: WebhookSampleDelivery;
  /** The `X-Tango-Webhook-Signature` header's format. */
  signature_header: string;
  /** The deprecated `X-Tango-Signature` header's format. */
  legacy_signature_header?: string;
  note: string;
}

export interface WebhookSamplePayloadAllResponse {
  samples: Record<
    string,
    {
      sample_delivery: WebhookSampleDelivery;
    }
  >;
  usage: string;
  /** The `X-Tango-Webhook-Signature` header's format. */
  signature_header: string;
  /** The deprecated `X-Tango-Signature` header's format. */
  legacy_signature_header?: string;
  note: string;
}

export type WebhookSamplePayloadResponse = WebhookSamplePayloadSingleResponse | WebhookSamplePayloadAllResponse;
