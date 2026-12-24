import type { EntityBudgetFlow } from "./models/BudgetAccount.js";
import type { OrganizationOfficePayload } from "./models/Contract.js";
import type { AgencyOfficePayload } from "./models/Forecast.js";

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

  /**
   * The shape a shaped method sends when the call passes none. `"minimal"` (the default) sends the method's `ShapeConfig` preset; `"api_default"` sends no shape, so the API applies its own default fields.
   * A call's own `shape` always wins, and `shape: ""` asks for the API's default in either mode. Any other value throws a `RangeError` from the constructor.
   */
  defaultShapeMode?: DefaultShapeMode;

  /**
   * The `User-Agent` header every request sends. Defaults to `tango-node/<version>`, which lets Tango tell this SDK's traffic apart; pass your own, such as `"my-app/1.2 tango-node/2.0.0"`, to name your application. An empty string throws a `RangeError` from the constructor.
   */
  userAgent?: string;
}

/** What a shaped method sends when the call passes no `shape`: its `ShapeConfig` preset (`"minimal"`) or nothing, leaving the API's default (`"api_default"`). */
export type DefaultShapeMode = "minimal" | "api_default";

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

/** One ranked candidate from `client.resolve()`, as POST `/api/resolve/` sends it. */
export interface ResolveCandidate {
  /** The entity's UEI, or the organization's key. */
  identifier: string;
  display_name: string;
  /** Sent only on a Pro plan and above. */
  match_tier?: "high" | "medium" | "low";
}

/** The response to `client.resolve()`: up to 3 candidates on the Free plan and 5 on Pro and above, best first. */
export interface ResolveResult {
  candidates: ResolveCandidate[];
  count: number;
}

/** The response to `client.validate()`. */
export interface ValidateResult {
  /** `"low_confidence"` means a plausible value that matched no named pattern, and only solicitations get it. */
  result: "valid" | "not_valid" | "low_confidence";
  type: "piid" | "solicitation" | "uei";
  /** The value as validated: trimmed and cut to 100 characters. */
  value: string;
  /** Why a PIID failed, one message per problem. Only PIID validation sends it. */
  errors?: string[];
}

/** A page of `getBudgetAccountQuarters()` or `getBudgetAccountRecipients()`, with the account-year its rows belong to, which the API sends beside `results`. */
export interface BudgetAccountPage<T> extends PaginatedResponse<T> {
  /** Such as `"075-0512"`. */
  federalAccountSymbol: string | null;
  fiscalYear: number | null;
}

/** A page of `getEntityBudgetFlows()`, with the entity and the fiscal year the rows were filtered to, which the API sends beside `results`. */
export interface EntityBudgetFlowsPage extends PaginatedResponse<EntityBudgetFlow> {
  uei: string | null;
  /** The `fiscal_year` asked for, or `null` when the rows span every year. */
  fiscalYear: number | null;
}

/** The response to `client.getVersion()`. */
export interface ApiVersion {
  /** The API's contract version, such as `"5.20.0"`. */
  version: string;
  /** When the running build was made, as an HTTP date such as `"Fri, 27 Nov 2026 16:02:34 GMT"`. */
  date: string;
}

/** One row of `client.listApiKeys()`. */
export interface ApiKeyRecord {
  name: string;
  key: string;
  created: Date;
  is_active: boolean;
}

/**
 * A bid protest case from GAO, the Court of Federal Claims (COFC), or SBA OHA, from `listProtests()` and `getProtest()`.
 *
 * Every field is optional: the shape decides which ones the API returns, and `decision_text`, the case's and each docket's, is absent entirely below the Enterprise tier. The client parses dates to `Date` and returns decimals as strings.
 */
export interface ProtestRecord {
  /** The protested agency's name as the source publishes it. The resolved office is under `organization`. */
  agency?: string | null;
  /** The case UUID — the id `getProtest()` takes. */
  case_id?: string | null;
  case_number?: string | null;
  case_type?: string | null;
  challenged_party?: string | null;
  decision_date?: Date | null;
  /** Full decision text. Enterprise only — below that tier the key is absent rather than null, so check with `in` rather than for a nullish value. */
  decision_text?: string | null;
  decision_url?: string | null;
  decisions?: ProtestDecision[] | null;
  digest?: string | null;
  docket_url?: string | null;
  dockets?: ProtestDocket[] | null;
  due_date?: Date | null;
  filed_date?: Date | null;
  judge?: string | null;
  naics_code?: string | null;
  organization?: OrganizationOfficePayload | null;
  outcome?: string | null;
  outcome_reason?: string | null;
  posted_date?: Date | null;
  /** The protester's name as the source publishes it. */
  protester?: string | null;
  resolved_agency?: ProtestResolvedAgency | null;
  resolved_protester?: ProtestResolvedProtester | null;
  size_standard?: string | null;
  solicitation_number?: string | null;
  /** `gao`, `cofc` or `sba_oha`. */
  source_system?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `ProtestRecord.decisions`. */
export interface ProtestDecision {
  courtlistener_url?: string | null;
  decision_date?: Date | null;
  document_type?: string | null;
  document_url?: string | null;
  judges?: string | null;
  outcome?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `ProtestRecord.dockets`. */
export interface ProtestDocket {
  agency?: string | null;
  /** The case number every docket of a consolidated protest shares. */
  base_case_number?: string | null;
  case_number?: string | null;
  case_type?: string | null;
  challenged_party?: string | null;
  decision_date?: Date | null;
  /** Full decision text. Enterprise only — below that tier the key is absent rather than null, so check with `in` rather than for a nullish value. */
  decision_text?: string | null;
  decision_url?: string | null;
  digest?: string | null;
  docket_number?: string | null;
  docket_url?: string | null;
  due_date?: Date | null;
  filed_date?: Date | null;
  judge?: string | null;
  naics_code?: string | null;
  organization?: AgencyOfficePayload | null;
  outcome?: string | null;
  outcome_reason?: string | null;
  posted_date?: Date | null;
  protester?: string | null;
  size_standard?: string | null;
  solicitation_number?: string | null;
  source_system?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `ProtestRecord.resolved_agency`. */
export interface ProtestResolvedAgency {
  key?: string | null;
  match_confidence?: string | null;
  name?: string | null;
  rationale?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `ProtestRecord.resolved_protester`. */
export interface ProtestResolvedProtester {
  match_confidence?: string | null;
  name?: string | null;
  rationale?: string | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A boards-of-contract-appeals decision (CBCA and ASBCA), from `listContractAppeals()` and `getContractAppeal()`.
 *
 * Every field is optional: the shape decides which ones the API returns, and `decision_text` is absent entirely below the Enterprise tier. The client parses dates to `Date` and returns decimals as strings.
 */
export interface ContractAppealRecord {
  appellant?: string | null;
  /** Deciding board — `cbca` (civilian) or `asbca` (defense). */
  board?: string | null;
  decision_date?: Date | null;
  /** The date as the board published it, before parsing. */
  decision_date_raw?: string | null;
  /** Whether the published date needed repair to parse — `decision_date_raw` keeps the board's original string either way. */
  decision_date_repaired?: boolean | null;
  /** Full decision text. Enterprise only — below that tier the key is absent rather than null, so check with `in` rather than for a nullish value. */
  decision_text?: string | null;
  decision_type?: string | null;
  /** The decision type as the board published it, before normalization. */
  decision_type_raw?: string | null;
  /** Every docket number the decision covers; a consolidated appeal carries more than one. */
  docket_numbers?: string[] | null;
  /** The docket text as the board published it, before parsing into `docket_numbers`. */
  docket_raw?: string | null;
  docket_source?: string | null;
  document_id?: string | null;
  /** The first time Tango saw the decision on the board's listing. */
  first_listed_at?: Date | null;
  judge?: string | null;
  listed?: boolean | null;
  listing_url?: string | null;
  listing_year?: number | null;
  text_char_count?: number | null;
  text_status?: string | null;
  url?: string | null;
  uuid?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One attachment or link on a GSA eBuy request. */
export interface EbuyAttachmentRecord {
  /** The CUI marking found on the document, e.g. `CUI//SP-PROCURE`. */
  cui_marking?: string | null;
  /** `marked`, `possible`, `none`, or `unscanned`; null reads as `unscanned`. Only a document scanned with no marking found (`none`) carries extracted text. */
  cui_status?: "marked" | "possible" | "none" | "unscanned" | (string & {}) | null;
  doc_name?: string | null;
  /** For a link entry (`is_link: true`) this is the outbound URL; otherwise the document's original path. */
  doc_path?: string | null;
  /** The attachment's position on the request; pass it to `getEbuyAttachmentUrl()`. */
  doc_seq_num?: number | null;
  doc_session_date?: Date | null;
  doc_type?: number | null;
  /**
   * The text extracted from the attachment's document. Requires Tango API 5.9.1+ and must be **named explicitly** — `attachments(*)` and the default detail shape do not carry it.
   *
   * The key is ABSENT rather than null for an attachment with no text: a link, an empty scan, or a document not yet extracted. Check with `in` rather than for a nullish value.
   */
  extracted_text?: string | null;
  /** `true` means the entry is an external link with no stored document behind it, so `getEbuyAttachmentUrl()` refuses it. */
  is_link?: boolean | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A GSA eBuy request, from `listEbuyRequests()` and `getEbuyRequest()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 * `status` is frozen at the last-seen state — a request that closes stops appearing rather than getting a final row, so `Open` means "open the last time it was seen". Use `last_seen` for staleness.
 * The contract number a request was posted under is never returned.
 * `buyer_agency_code` and several buyer and contracting-officer fields are sparse on older requests.
 */
export interface EbuyRequestRecord {
  addresses?: Record<string, unknown>[] | null;
  amendment_count?: number | null;
  amendments?: Record<string, unknown>[] | null;
  attachment_count?: number | null;
  attachments?: EbuyAttachmentRecord[] | null;
  award_method?: string | null;
  /** Buying department as fed, free text. */
  buyer_agency?: string | null;
  buyer_agency_code?: string | null;
  buyer_email?: string | null;
  buyer_name?: string | null;
  buyer_user_id?: string | null;
  cancel_date?: Date | null;
  close_date?: Date | null;
  commercial_type?: string | null;
  /** Whether any attachment is marked, or possibly marked, as Controlled Unclassified Information. Tango doesn't serve those documents; get them from GSA eBuy. */
  contains_cui?: boolean | null;
  contract_type?: string | null;
  description?: string | null;
  detail_fetched?: boolean | null;
  first_seen?: Date | null;
  follow_on?: boolean | null;
  issue_date?: Date | null;
  last_mod_date?: Date | null;
  /** The last time the request was seen as active. */
  last_seen?: Date | null;
  line_items?: Record<string, unknown>[] | null;
  link_count?: number | null;
  mod_version?: number | null;
  oco_aac?: string | null;
  oco_agency?: string | null;
  oco_name?: string | null;
  oco_phone?: string | null;
  oco_title?: string | null;
  ocs_aac?: string | null;
  ocs_agency?: string | null;
  ocs_name?: string | null;
  ocs_phone?: string | null;
  ocs_title?: string | null;
  /** The buying office, in the same shape as other resources' awarding office. */
  organization?: OrganizationOfficePayload | null;
  pop_end_date?: Date | null;
  pop_start_date?: Date | null;
  qa_document_count?: number | null;
  /** The buyer's own solicitation number. */
  reference_number?: string | null;
  /** `RFQ`, `RFP`, or `RFI`. */
  request_type?: string | null;
  /** eBuy request id, e.g. `RFQ1835158`. */
  rfq_id?: string | null;
  schedule?: string | null;
  sin?: string | null;
  source_sought?: boolean | null;
  /** `Open` or `Cancelled`, frozen at the last-seen state. */
  status?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A row of `client.listOpportunities()` from the eBuy listing (`domain` set to `ebuy` or `sam,ebuy`), recognized by `domain: "ebuy"`. Narrow a row to it with `isEbuyOpportunity()`.
 *
 * The API ignores `shape` for these rows and always sends this fixed set of keys; every one except `domain` can be `null`.
 * The client parses `posted_at` and `closes_at` to `Date`, as on `EbuyRequestRecord`, and puts a key the API adds later in `extra`.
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
  posted_at?: Date | null;
  closes_at?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
};

/** Response of `client.getEbuyAccess()`: whether the caller can read eBuy requests, and through which of their own contracts. */
export interface EbuyAccess {
  enabled: boolean;
  /** Why `enabled` is false, `null` when it is true. `tier_required` wins when both apply. */
  reason: "tier_required" | "no_contract_grant" | null;
  /** The caller's own active contract grants, sorted. */
  contracts: string[];
}
