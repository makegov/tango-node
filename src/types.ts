export interface TangoClientOptions {
  /**
   * Tango API key. If omitted, the client will try to read TANGO_API_KEY
   * from the environment (in Node environments).
   */
  apiKey?: string;

  /**
   * Base URL for the Tango API. Defaults to the public SaaS endpoint.
   */
  baseUrl?: string;

  /**
   * Request timeout in milliseconds. Defaults to 30000ms (30 seconds).
   */
  timeoutMs?: number;

  /**
   * Ergonomic shorthand for `timeoutMs`. If both are supplied, `timeoutMs`
   * wins. Both accept milliseconds.
   */
  timeout?: number;

  /**
   * Custom fetch implementation. If not provided, the global fetch will be used
   * (Node 18+ or browser environments).
   */
  fetchImpl?: typeof fetch;

  /**
   * Number of retries for a GET that fails with a 5xx, a 408, a timeout, a network error, or a 429 whose wait is at most 10 seconds. The first attempt is not counted as a retry. Default: `3`. Set to `0` to disable retries entirely.
   * POST, PATCH, and DELETE are never retried, since the write may have landed before the failure. A 429 asking for a longer wait, such as a daily lockout, raises `TangoRateLimitError` at once with the full wait in `waitInSeconds`.
   */
  retries?: number;

  /**
   * Initial backoff for retries, in milliseconds. Exponential — doubles each
   * retry, capped at 10s. The server's requested wait, when a 429 or 503 carries one, overrides this. Default: `250`.
   */
  retryBackoffMs?: number;
}

export interface PaginatedResponse<T> {
  count: number;
  /**
   * Whether `count` is `"exact"` or `"approximate"`, read from this response's `X-Results-CountType` header; `null` when the API does not send it.
   * Past 1,000 matches the contract, IDV, opportunity and notice lists may return a query-planner estimate as `count`, which can be well off; this is how to tell the two apart.
   * It is taken from each response itself, so concurrent calls on one client cannot see each other's value the way `lastResponseHeaders` can.
   * Optional so pre-existing code constructing a `PaginatedResponse` still compiles; responses built by the client always populate it.
   */
  countType?: "exact" | "approximate" | (string & {}) | null;
  next: string | null;
  previous: string | null;
  pageMetadata: Record<string, unknown> | null;
  /**
   * Response-level metadata the API attached to this page, when present.
   * Currently carries agency-filter diagnostics: `resolved_filters` maps each agency filter to the organizations its `|`-separated tokens resolved to (or `null`), and `warnings` lists human-readable notes about tokens that were dropped or matched loosely.
   * Each `resolved_filters` entry that resolved also carries `matched_by` (Tango API 5.9.0+), saying how the token matched: `"key"` (an organization UUID), `"code"` (a 3-digit CGAC or 4-digit FPDS code), `"name"` (the organization's name, including a department's everyday name, a spelling variant or a rename), `"alias"` (an abbreviation or the organization's own alias) or `"fuzzy"` (a looser text match, worth checking against the resolved `name`).
   * An entry that did not resolve has no `matched_by`.
   * See `agencyWarnings`, `unresolvedAgencyTokens`, and `resolvedAgencies` for the parsed views.
   * Optional (like the other three diagnostics) so pre-existing code constructing a `PaginatedResponse` still compiles; responses built by the client always populate it.
   */
  meta?: Record<string, unknown> | null;
  /**
   * Warnings the API raised about agency filters on this request.
   * Empty when every supplied agency token resolved cleanly — a non-empty list means part of the filter did not apply, so a small or empty `results` is not evidence that no such records exist.
   */
  agencyWarnings?: string[];
  /**
   * Agency tokens that matched no organization, keyed by filter name.
   * Empty when everything resolved.
   * Use this to fail loudly in a pipeline rather than treating a silently-narrowed result set as an answer.
   */
  unresolvedAgencyTokens?: Record<string, string[]>;
  /**
   * What each agency token actually resolved to, keyed by filter name.
   * Agency resolution is fuzzy, so a token can match an organization the caller did not intend — checking the resolved `name` is the only way to catch that from the client side.
   */
  resolvedAgencies?: Record<string, Array<Record<string, unknown>>>;
  /**
   * The parts of a combined listing the API could not include in this page, such as `"ebuy: unavailable"`, read from the response's top-level `upstream_warnings`; `null` when the page has none.
   * A non-empty list means `results` is missing that source's rows, so a short page is not evidence that it has none.
   * Optional so pre-existing code constructing a `PaginatedResponse` still compiles; responses built by the client always populate it.
   */
  upstreamWarnings?: string[] | null;
  /**
   * Cursor for keyset-paginated endpoints, extracted from `next`. Pass it back
   * via the next request's `cursor` option. `null` when the endpoint is
   * page-based or the cursor isn't present in `next`.
   */
  cursor: string | null;
  results: T[];
}

/**
 * Snapshot of rate-limit headers from the last response.
 * Mirrors Python's `RateLimitInfo` dataclass.
 */
export interface RateLimitInfo {
  /** Requests remaining in the current window (X-RateLimit-Remaining). */
  remaining: number | null;
  /** Window limit (X-RateLimit-Limit). */
  limit: number | null;
  /** Seconds until the window resets (X-RateLimit-Reset). */
  resetIn: number | null;
  /** Server's `Retry-After` header value, in seconds, when present. */
  retryAfter: number | null;
  /** Which limit a 429 hit (`"daily"`, `"burst"`, or `"premium_daily"`), from the `X-RateLimit-Type` header or else the 429's detail; `null` on other responses unless the header is sent. */
  limitType: string | null;
}

/**
 * Typed return model for `client.resolve()`. Mirrors
 * `tango_python.models.ResolveResult` and `ResolveCandidate`.
 *
 * Field shape matches the server response (POST `/api/resolve/`):
 * - `identifier` is the canonical UEI (entity) or organization key.
 * - `match_tier` is `low` | `medium` | `high` (Pro+ only; Free responses omit it).
 * - `extra` is a freeform dict of additional fields the server may include.
 */
export interface ResolveCandidate {
  /** Canonical UEI (for `target_type: "entity"`) or organization key. */
  identifier?: string | null;
  /** Human-readable name of the candidate. */
  display_name?: string | null;
  /** Match tier label — `low` / `medium` / `high`. Pro+ only. */
  match_tier?: string | null;
  /** Additional server-supplied metadata (location, parent, etc.). */
  extra?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface ResolveResult {
  /** Number of candidates returned (capped by tier: Free=3, Pro+=5). */
  count?: number;
  candidates: ResolveCandidate[];
  [key: string]: unknown;
}

/**
 * Typed return model for `client.validate()`. Mirrors
 * `tango_python.models.ValidateResult`.
 */
export interface ValidateResult {
  /** Validation verdict: `"valid"` (matches a known format), `"not_valid"` (does not), or `"low_confidence"` (plausible but no named pattern matched; solicitations only). */
  result: "valid" | "not_valid" | "low_confidence" | (string & {});
  /** Identifier type that was validated. */
  type?: string;
  /** Identifier value submitted. */
  value?: string;
  /** Why a PIID failed validation, one message per problem. Only PIID validation sends it. */
  errors?: string[];
  [key: string]: unknown;
}

/** One row of `client.listApiKeys()`. */
export interface ApiKeyRecord {
  name: string;
  key: string;
  /** ISO datetime. */
  created: string;
  is_active: boolean;
  [key: string]: unknown;
}

/**
 * Typed return model for `client.getAgency()`. Permissive index signature for
 * forward-compatibility with new server-side fields.
 */
export interface AgencyRecord {
  /** @deprecated The API's agency payload has no `agency_id`, so this is never set; use `code`. It will be removed in the next major version. */
  agency_id?: string;
  name?: string;
  abbreviation?: string | null;
  code?: string | null;
  department?: Record<string, unknown> | null;
  [key: string]: unknown;
}

/**
 * Typed return model for `client.getProtest()`. Mirrors the API's protest case (GAO, COFC and SBA OHA).
 */
export interface ProtestRecord {
  /** The case UUID — the id `getProtest()` takes. */
  case_id?: string;
  case_number?: string;
  /** `gao`, `cofc` or `sba_oha`. */
  source_system?: string;
  title?: string | null;
  outcome?: string | null;
  case_type?: string | null;
  filed_date?: string | null;
  decision_date?: string | null;
  /** The protested agency's name as the source publishes it. The resolved office is under `organization`. */
  agency?: string | null;
  /** The protester's name as the source publishes it. */
  protester?: string | null;
  docket_url?: string | null;
  decision_url?: string | null;
  organization?: Record<string, unknown> | null;
  resolved_agency?: Record<string, unknown> | null;
  resolved_protester?: Record<string, unknown> | null;
  dockets?: Array<Record<string, unknown>> | null;
  decisions?: Array<Record<string, unknown>> | null;
  /** @deprecated The API does not return `docket`; the per-docket rows are under `dockets`. */
  docket?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

/**
 * Typed return model for `client.getContractAppeal()`. Mirrors the boards-of-contract-appeals decision schema (CBCA and ASBCA).
 *
 * Every property is optional: an unshaped list response carries only a core subset of them, and `decision_text` is absent entirely below the Enterprise tier.
 */
export interface ContractAppealRecord {
  uuid?: string;
  /** Deciding board — `cbca` (civilian) or `asbca` (defense). */
  board?: string;
  /** Every docket number the decision covers; a consolidated appeal carries more than one. */
  docket_numbers?: string[];
  docket_source?: string | null;
  /** The docket text as the board published it, before parsing into `docket_numbers`. */
  docket_raw?: string | null;
  /** ISO date. */
  decision_date?: string | null;
  /** The date as the board published it, before parsing. */
  decision_date_raw?: string | null;
  /** Whether the published date needed repair to parse — `decision_date_raw` keeps the board's original string either way. */
  decision_date_repaired?: boolean;
  appellant?: string | null;
  judge?: string | null;
  decision_type?: string | null;
  /** The decision type as the board published it, before normalization. */
  decision_type_raw?: string | null;
  url?: string;
  document_id?: string;
  listing_url?: string;
  listing_year?: number | null;
  /** ISO datetime of the first time Tango saw the decision on the board's listing. */
  first_listed_at?: string;
  listed?: boolean;
  text_status?: string | null;
  text_char_count?: number | null;
  /** Full decision text. Enterprise only — below that tier the key is absent rather than null, so check with `in` rather than for a nullish value. */
  decision_text?: string | null;
  [key: string]: unknown;
}

/** One attachment or link on a GSA eBuy request. */
export interface EbuyAttachmentRecord {
  /** The attachment's position on the request; pass it to `getEbuyAttachmentUrl()`. */
  doc_seq_num?: number;
  doc_name?: string | null;
  doc_type?: number | null;
  /** For a link entry (`is_link: true`) this is the outbound URL; otherwise the document's original path. */
  doc_path?: string | null;
  /** `true` means the entry is an external link with no stored document behind it, so `getEbuyAttachmentUrl()` refuses it. */
  is_link?: boolean;
  /** ISO datetime. */
  doc_session_date?: string | null;
  /**
   * The text extracted from the attachment's document. Requires Tango API 5.9.1+ and must be **named explicitly** — `attachments(*)` and the default detail shape do not carry it.
   *
   * The key is ABSENT rather than null for an attachment with no text: a link, an empty scan, or a document not yet extracted. Check with `in` rather than for a nullish value.
   */
  extracted_text?: string | null;
  [key: string]: unknown;
}

/**
 * Typed return model for `client.getEbuyRequest()`, and for rows of `client.listEbuyRequests()`.
 *
 * Every property is optional: the list's default shape carries a subset of them, and any shape can narrow the set further.
 * `status` is frozen at the last-seen state — a request that closes stops appearing rather than getting a final row, so `Open` means "open the last time it was seen". Use `last_seen` for staleness.
 * The contract number a request was posted under is never returned.
 * `buyer_agency_code` and several buyer and contracting-officer fields are sparse on older requests.
 */
export interface EbuyRequestRecord {
  /** eBuy request id, e.g. `RFQ1835158`. */
  rfq_id?: string;
  /** `RFQ`, `RFP`, or `RFI`. */
  request_type?: string | null;
  title?: string | null;
  schedule?: string | null;
  sin?: string | null;
  /** `Open` or `Cancelled`, frozen at the last-seen state. */
  status?: string | null;
  buyer_name?: string | null;
  /** Buying department as fed, free text. */
  buyer_agency?: string | null;
  buyer_agency_code?: string | null;
  /** The buyer's own solicitation number. */
  reference_number?: string | null;
  /** ISO datetime. */
  issue_date?: string | null;
  /** ISO datetime. */
  close_date?: string | null;
  attachment_count?: number | null;
  link_count?: number | null;
  /** ISO datetime of the last time the request was seen as active. */
  last_seen?: string;
  description?: string | null;
  buyer_email?: string | null;
  buyer_user_id?: string | null;
  /** The buying office, in the same shape as other resources' awarding office. */
  organization?: Record<string, unknown> | null;
  award_method?: string | null;
  contract_type?: string | null;
  commercial_type?: string | null;
  follow_on?: boolean | null;
  source_sought?: boolean | null;
  pop_start_date?: string | null;
  pop_end_date?: string | null;
  cancel_date?: string | null;
  last_mod_date?: string | null;
  oco_name?: string | null;
  oco_title?: string | null;
  oco_agency?: string | null;
  oco_phone?: string | null;
  oco_aac?: string | null;
  ocs_name?: string | null;
  ocs_title?: string | null;
  ocs_agency?: string | null;
  ocs_phone?: string | null;
  ocs_aac?: string | null;
  amendment_count?: number | null;
  mod_version?: number | null;
  qa_document_count?: number | null;
  amendments?: unknown[] | null;
  line_items?: unknown[] | null;
  addresses?: unknown[] | null;
  detail_fetched?: boolean;
  /** ISO datetime. */
  first_seen?: string;
  attachments?: EbuyAttachmentRecord[];
  [key: string]: unknown;
}

/**
 * A row of `client.listOpportunities()` from the eBuy listing (`domain` set to `ebuy` or `sam,ebuy`), recognized by `domain: "ebuy"`. Narrow a row to it with `isEbuyOpportunity()`.
 *
 * The API ignores `shape` for these rows and always sends this fixed set of keys; every one except `domain` can be `null`.
 * Datetimes stay the ISO strings the API sent, as on `EbuyRequestRecord`.
 * A key the API adds later stays on the object under its own name.
 * A `type` alias rather than an interface, so a row stays assignable to `Record<string, unknown>`.
 */
export type EbuyOpportunityRecord = {
  domain: "ebuy";
  /** eBuy request id, e.g. `RFQ1835158`. */
  request_id?: string | null;
  /** `RFQ`, `RFP`, or `RFI`. */
  request_type?: string | null;
  title?: string | null;
  description?: string | null;
  set_aside_type?: string | null;
  contract_type?: string | null;
  award_method?: string | null;
  /** The buyer's own solicitation number. */
  reference_number?: string | null;
  buyer_name?: string | null;
  buyer_department?: string | null;
  buyer_agency?: string | null;
  /** ISO datetime. */
  posted_at?: string | null;
  /** ISO datetime. */
  closes_at?: string | null;
  [key: string]: unknown;
};

/** Response of `client.getEbuyAccess()`: whether the caller can read eBuy requests, and through which of their own contracts. */
export interface EbuyAccess {
  enabled: boolean;
  /** Why `enabled` is false, `null` when it is true. `tier_required` wins when both apply. */
  reason: "tier_required" | "no_contract_grant" | null;
  /** The caller's own active contract grants, sorted. */
  contracts: string[];
}
