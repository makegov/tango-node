import { DEFAULT_BASE_URL, ShapeConfig } from "./config.js";
import { TangoEbuyAttachmentLinkError, TangoValidationError } from "./errors.js";
import { ModelFactory } from "./shapes/factory.js";
import { ShapeParser } from "./shapes/parser.js";
import type { ShapeSpec } from "./shapes/types.js";
import { isEbuyOpportunity, isRecord } from "./utils/guards.js";
import { CommaParam, COUNT_TYPE_KEY, HttpClient, PipeParam, RepeatedParam } from "./utils/http.js";
import { parseDateTime } from "./utils/dates.js";
import { unflattenResponse } from "./utils/unflatten.js";
import {
  ApiKeyRecord,
  ApiVersion,
  BudgetAccountPage,
  ContractAppealRecord,
  DefaultShapeMode,
  EbuyAccess,
  EbuyOpportunityRecord,
  EbuyRequestRecord,
  EntityBudgetFlowsPage,
  PaginatedResponse,
  ProtestRecord,
  RateLimitInfo,
  ResolveResult,
  TangoClientOptions,
  ValidateResult,
} from "./types.js";
import type { Agency } from "./models/Agency.js";
import type { AssistanceAward } from "./models/AssistanceAward.js";
import type { AwardAnnouncement } from "./models/AwardAnnouncement.js";
import type { BudgetAccount, BudgetAccountQuarter, BudgetAccountRecipient, EntityBudgetFlow } from "./models/BudgetAccount.js";
import type { AwardTransaction, Contract } from "./models/Contract.js";
import type { Department } from "./models/Department.js";
import type { DibbsAward, DibbsRfp, DibbsRfq } from "./models/Dibbs.js";
import type { Entity } from "./models/Entity.js";
import type { Exclusion } from "./models/Exclusion.js";
import type { FederalRegisterDocument } from "./models/FederalRegister.js";
import type { Forecast } from "./models/Forecast.js";
import type { Grant } from "./models/Grant.js";
import type { GsaElibraryContract } from "./models/GsaElibraryContract.js";
import type { IDV } from "./models/IDV.js";
import type { ITDashboardInvestment } from "./models/ITDashboard.js";
import type { Lcat } from "./models/Lcat.js";
import type { MetricsResponse } from "./models/Metrics.js";
import type { Notice } from "./models/Notice.js";
import type { Office } from "./models/Office.js";
import type { Opportunity } from "./models/Opportunity.js";
import type { Organization } from "./models/Organization.js";
import type { OTA } from "./models/OTA.js";
import type { OTIDV } from "./models/OTIDV.js";
import type { AssistanceListing, BusinessType, MasSin, Naics, Psc } from "./models/Reference.js";
import type { SbirSolicitation, SbirTopic } from "./models/Sbir.js";
import type { SledCoverage, SledForecast, SledOpportunity, SledOpportunityRevision } from "./models/Sled.js";
import type { Subaward } from "./models/Subaward.js";
import type { Subgrant } from "./models/Subgrant.js";
import type { Vehicle } from "./models/Vehicle.js";
import type { AssistanceAwardGroup, AssistanceAwardListing, AssistanceTransaction } from "./models/AssistanceAward.js";
import type {
  WebhookAlert,
  WebhookAlertCreateInput,
  WebhookEndpoint,
  WebhookEndpointCreateInput,
  WebhookEndpointUpdateInput,
  WebhookEndpointWithSecret,
  RotateWebhookEndpointSecretOptions,
  WebhookEventTypesResponse,
  WebhookSamplePayloadResponse,
  WebhookTestDeliveryResult,
} from "./models/Webhooks.js";

type AnyRecord = Record<string, unknown>;

/** How a list route pages, which schema its rows parse with (`null` returns them as the API sent them), and what it sends by default. */
interface ListRoute {
  paging: "page" | "cursor";
  /** `false` for a route that reads no `shape`, `flat`, `flat_lists`, or `joiner`; the default is `true`. */
  shaped?: boolean;
  model?: string | null;
  defaultShape?: string | null;
  defaultLimit?: number;
  /** How the route's typed list filters go out; a list in any other option is an error. */
  lists?: ListEncoding;
  /** Materializes the rows itself, for a route whose rows don't all take one model. */
  rows?: (shapeSpec: ShapeSpec | null, rawItems: AnyRecord[], flat: boolean, joiner: string) => AnyRecord[];
  /** Reads the fields a route sends beside `results` onto the page. */
  page?: (data: AnyRecord) => AnyRecord;
}

/** A page-level count or year, which the API sends as a number. */
function pageInt(value: unknown): number | null {
  if (typeof value === "number") return value;
  return typeof value === "string" && /^\d+$/.test(value) ? Number(value) : null;
}

function pageString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function budgetAccountPage(data: AnyRecord): AnyRecord {
  return { federalAccountSymbol: pageString(data.federal_account_symbol), fiscalYear: pageInt(data.fiscal_year) };
}

function entityBudgetFlowsPage(data: AnyRecord): AnyRecord {
  return { uei: pageString(data.uei), fiscalYear: pageInt(data.fiscal_year) };
}

/** Which of a route's typed filters take a list, by how the API reads one: joined with `|` (OR), joined with commas, or as repeated keys. */
interface ListEncoding {
  pipe?: readonly string[];
  comma?: readonly string[];
  repeated?: readonly string[];
}

/** Wrap a typed filter's list in the encoding its route declares; a list the route doesn't declare goes out unwrapped, which the transport rejects. */
function encodeList(key: string, values: unknown[], lists: ListEncoding = {}): unknown {
  if (lists.pipe?.includes(key)) return new PipeParam(values);
  if (lists.comma?.includes(key)) return new CommaParam(values);
  if (lists.repeated?.includes(key)) return new RepeatedParam(values);
  return values;
}

const ORDERING: ListEncoding = { comma: ["ordering"] };
const SEARCH_LISTS: ListEncoding = { pipe: ["search"] };
const SUBAWARD_LISTS: ListEncoding = { pipe: ["awarding_agency", "funding_agency", "recipient"], comma: ["ordering"] };
const SUBGRANT_LISTS: ListEncoding = { pipe: ["key", "prime_assistance_group", "recipient"], comma: ["ordering"] };
const DIBBS_RFQ_LISTS: ListEncoding = {
  pipe: [
    "fsc",
    "nsn",
    "part_number",
    "solicitation",
    "purchase_request",
    "organization",
    "status_code",
    "set_aside",
    "approved_source_cage_code",
    "approved_part_number",
    "reference_cage_code",
    "prior_awardee_cage_code",
    "search",
  ],
  comma: ["ordering"],
};
const DIBBS_RFP_LISTS: ListEncoding = {
  pipe: ["fsc", "nsn", "part_number", "solicitation", "organization", "buyer_code", "search"],
  comma: ["ordering"],
};
const DIBBS_AWARD_LISTS: ListEncoding = {
  pipe: [
    "fsc",
    "award_number",
    "delivery_order_number",
    "solicitation",
    "purchase_request",
    "nsn",
    "part_number",
    "awardee_cage",
    "entity",
    "organization",
    "search",
  ],
  comma: ["ordering"],
};
const EXCLUSION_LISTS: ListEncoding = {
  pipe: [
    "agency",
    "uei",
    "entity_uei",
    "cage_code",
    "npi",
    "classification_type",
    "exclusion_type",
    "exclusion_program",
    "excluding_agency_code",
    "excluding_agency_name",
    "search",
  ],
  comma: ["ordering"],
};
const SLED_OPPORTUNITY_LISTS: ListEncoding = {
  pipe: [
    "state",
    "status",
    "jurisdiction",
    "agency",
    "solicitation_number",
    "solicitation_type",
    "revision_kind",
    "naics",
    "nigp",
    "unspsc",
    "category",
    "category_code",
    "platform",
    "native_id",
    "external_id",
    "search",
  ],
  comma: ["ordering"],
};
const AWARD_PIPE = [
  "uei",
  "naics",
  "psc",
  "set_aside",
  "awarding_agency",
  "funding_agency",
  "key",
  "solicitation_identifier",
  "commercial_item_acquisition_procedures",
];
const AWARD_LISTS: ListEncoding = { pipe: AWARD_PIPE, comma: ["ordering"] };
const OTA_LISTS: ListEncoding = { pipe: ["uei", "psc", "awarding_agency", "funding_agency", "key"], comma: ["ordering"] };
const ASSISTANCE_AWARD_LISTS: ListEncoding = {
  pipe: [
    "key",
    "fain",
    "uri",
    "funding_opportunity_number",
    "uei",
    "recipient",
    "awarding_agency",
    "funding_agency",
    "cfda_number",
    "assistance_type",
    "record_type",
    "disaster_emergency_fund_code",
    "pop_state",
    "pop_country",
    "pop_zip",
    "business_funds_indicator",
  ],
  comma: ["ordering"],
};
const BUDGET_ACCOUNT_LISTS: ListEncoding = {
  pipe: ["agency"],
  comma: [
    "federal_account_symbol__in",
    "fiscal_year__in",
    "agency_code__in",
    "bureau_name__in",
    "bea_category__in",
    "subfunction_code__in",
    "account_category__in",
    "ordering",
  ],
};

/**
 * Normalize a webhook-endpoint create/update input into the wire body.
 *
 * Accepts the canonical shape (`name`, `callback_url`, `is_active`) and the
 * legacy aliases (`callbackUrl`, `isActive`).
 */
function toEndpointRequestBody(input: AnyRecord): AnyRecord {
  if (!input || typeof input !== "object") return {};
  const out: AnyRecord = {};

  const rec = input;
  if (typeof rec.callbackUrl === "string") out.callback_url = rec.callbackUrl;
  if (typeof rec.isActive === "boolean") out.is_active = rec.isActive;

  for (const [k, v] of Object.entries(rec)) {
    if (v === undefined) continue;
    if (k === "callbackUrl" || k === "isActive") continue;
    out[k] = v;
  }

  return out;
}

function extractCursorFromUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url, "http://_/");
    return u.searchParams.get("cursor");
  } catch {
    return null;
  }
}

// `meta` is server-controlled, so every parser below tolerates a shape change rather than crashing a caller's pagination loop.
function parseAgencyWarnings(meta: AnyRecord | null): string[] {
  const warnings = meta?.warnings;
  return Array.isArray(warnings) ? warnings.map(String) : [];
}

function parseUnresolvedAgencyTokens(meta: AnyRecord | null): Record<string, string[]> {
  const resolved = meta?.resolved_filters;
  if (!isRecord(resolved)) return {};
  const dropped: Record<string, string[]> = {};
  for (const [filterName, entries] of Object.entries(resolved)) {
    if (!Array.isArray(entries)) continue;
    const tokens = entries
      .filter((e): e is AnyRecord => isRecord(e) && e.resolved === null && e.token !== null && e.token !== undefined)
      .map((e) => String(e.token));
    if (tokens.length) dropped[filterName] = tokens;
  }
  return dropped;
}

function parseResolvedAgencies(meta: AnyRecord | null): Record<string, Array<Record<string, unknown>>> {
  const resolved = meta?.resolved_filters;
  if (!isRecord(resolved)) return {};
  const matched: Record<string, Array<Record<string, unknown>>> = {};
  for (const [filterName, entries] of Object.entries(resolved)) {
    if (!Array.isArray(entries)) continue;
    const orgs = entries.filter((e): e is AnyRecord => isRecord(e) && isRecord(e.resolved)).map((e) => e.resolved as AnyRecord);
    if (orgs.length) matched[filterName] = orgs;
  }
  return matched;
}

function parseUpstreamWarnings(raw: AnyRecord | null): string[] | null {
  const warnings = raw?.upstream_warnings;
  return Array.isArray(warnings) && warnings.length ? warnings.map(String) : null;
}

// The webhook and API-key responses are fixed and unshaped, so their timestamps are parsed here rather than through a schema.
function toWebhookEndpoint(raw: AnyRecord): WebhookEndpoint {
  return {
    ...raw,
    disabled_at: parseDateTime(raw.disabled_at),
    previous_secret_expires_at: parseDateTime(raw.previous_secret_expires_at),
    created_at: parseDateTime(raw.created_at),
    updated_at: parseDateTime(raw.updated_at),
  } as WebhookEndpoint;
}

function toWebhookAlert(raw: AnyRecord): WebhookAlert {
  return { ...raw, created_at: parseDateTime(raw.created_at), last_checked_at: parseDateTime(raw.last_checked_at) } as WebhookAlert;
}

function toSampleDelivery(raw: unknown): unknown {
  return isRecord(raw) ? { ...raw, timestamp: parseDateTime(raw.timestamp) } : raw;
}

function toSamplePayload(raw: AnyRecord): WebhookSamplePayloadResponse {
  if ("sample_delivery" in raw) return { ...raw, sample_delivery: toSampleDelivery(raw.sample_delivery) } as WebhookSamplePayloadResponse;
  const samples = isRecord(raw.samples) ? raw.samples : {};
  const parsed = Object.fromEntries(
    Object.entries(samples).map(([event, sample]) => [
      event,
      isRecord(sample) ? { ...sample, sample_delivery: toSampleDelivery(sample.sample_delivery) } : sample,
    ]),
  );
  return { ...raw, samples: parsed } as WebhookSamplePayloadResponse;
}

function buildPaginatedResponse<T = AnyRecord>(raw: AnyRecord): PaginatedResponse<T> {
  const results = Array.isArray(raw?.results) ? (raw.results as T[]) : [];
  const rawCount = raw?.count;
  const count = typeof rawCount === "number" ? rawCount : Number.isFinite(Number(rawCount)) ? Number(rawCount) : results.length;

  const nextVal = raw?.next;
  const previousVal = raw?.previous;
  const pageMetadataVal = raw?.page_metadata;
  const metaVal = raw?.meta;

  const next = typeof nextVal === "string" ? nextVal : null;
  const previous = typeof previousVal === "string" ? previousVal : null;
  const pageMetadata = isRecord(pageMetadataVal) ? pageMetadataVal : null;
  const meta = isRecord(metaVal) ? metaVal : null;
  const cursor = extractCursorFromUrl(next);
  const countTypeVal = (raw as Record<PropertyKey, unknown> | null)?.[COUNT_TYPE_KEY];
  const countType = typeof countTypeVal === "string" ? countTypeVal : null;

  return {
    count,
    countType,
    next,
    previous,
    pageMetadata,
    meta,
    agencyWarnings: parseAgencyWarnings(meta),
    unresolvedAgencyTokens: parseUnresolvedAgencyTokens(meta),
    resolvedAgencies: parseResolvedAgencies(meta),
    upstreamWarnings: parseUpstreamWarnings(raw),
    cursor,
    results,
  };
}

/** Map a contract list's SDK-friendly filter names to the API's, and `sort` plus `order` to `ordering`. */
function buildContractFilterParams(filterObj: AnyRecord): AnyRecord {
  const filterParams: AnyRecord = { ...(filterObj ?? {}) };
  const apiParams: AnyRecord = {};

  const apiParamMapping: Record<string, string> = {
    naics_code: "naics",
    keyword: "search",
    psc_code: "psc",
    recipient_name: "recipient",
    recipient_uei: "uei",
    set_aside_type: "set_aside",
  };

  const sortField = filterParams.sort as string | undefined;
  const sortOrder = filterParams.order as string | undefined;
  delete filterParams.sort;
  delete filterParams.order;

  if (sortField) {
    const prefix = sortOrder === "desc" ? "-" : "";
    apiParams.ordering = `${prefix}${sortField}`;
  }

  for (const [key, value] of Object.entries(filterParams)) {
    if (value === undefined || value === null) continue;
    const apiKey = apiParamMapping[key] ?? key;
    apiParams[apiKey] = value;
  }

  return apiParams;
}

// What a `filters` bag key is set with instead: the bag is for filters, and paging or shaping in it would override the typed option.
const FILTERS_BAG_OPTIONS: Readonly<Record<string, string>> = {
  page: "cursor",
  cursor: "cursor",
  limit: "limit",
  shape: "shape",
  flat: "flat",
  flat_lists: "flatLists",
  flatLists: "flatLists",
  joiner: "joiner",
};

/** A contract list's options with the `filters` bag merged in and the SDK-friendly aliases mapped to the API's names. */
function contractListOptions(options: ListContractsOptions): AnyRecord {
  const { filters = {}, ...rest } = options;
  for (const key of Object.keys(filters ?? {})) {
    const option = FILTERS_BAG_OPTIONS[key];
    if (option) throw new TangoValidationError(`filters.${key} is not a filter; pass the \`${option}\` option instead`);
  }
  const { page, cursor, limit, shape, flat, flatLists, joiner, ...filterOptions } = rest;
  return { page, cursor, limit, shape, flat, flatLists, joiner, ...buildContractFilterParams({ ...(filters ?? {}), ...filterOptions }) };
}

/** Options shared by the page-numbered lists, which read `page` and never `cursor`. */
export interface ListOptionsBase {
  page?: number;
  /** Keyset lists only; a page-numbered list takes `page`. */
  cursor?: never;
  limit?: number;
  shape?: string | null;
  flat?: boolean;
  flatLists?: boolean;
  /** Separator for flattened keys (default `.`). Sent only alongside `flat`, and used to rebuild nested objects from a flat response. */
  joiner?: string;
}

/** Options shared by the page-numbered lists that aren't shaped, which read no `shape`, `flat`, `flatLists`, or `joiner`. */
export interface UnshapedListOptions {
  page?: number;
  /** Keyset lists only; a page-numbered list takes `page`. */
  cursor?: never;
  limit?: number;
  /** Not shaped. */
  shape?: never;
  /** Not shaped. */
  flat?: never;
  /** Not shaped. */
  flatLists?: never;
  /** Not shaped. */
  joiner?: never;
}

/** Options shared by the keyset (cursor-paginated) lists, which read `cursor` and never `page`. */
export interface CursorListOptionsBase {
  /** Page-numbered lists only; a keyset list takes `cursor`. */
  page?: never;
  limit?: number;
  /** Keyset cursor from a previous page's `next` URL (exposed as `cursor` on the response). */
  cursor?: string | null;
  shape?: string | null;
  flat?: boolean;
  flatLists?: boolean;
  /** Separator for flattened keys (default `.`). Sent only alongside `flat`. */
  joiner?: string;
}

/** Shaping options for a detail (retrieve) route. */
export interface ShapeOptions {
  shape?: string | null;
  flat?: boolean;
  flatLists?: boolean;
  /** Separator for flattened keys (default `.`). Sent only alongside `flat`. */
  joiner?: string;
}

/** Options for a contract's or IDV's `/transactions/` list, which is page-numbered and reads nothing but `page` and `limit`. */
export interface TransactionListOptions {
  page?: number;
  /** Keyset lists only; this list takes `page`. */
  cursor?: never;
  /** Page size. The API caps it at 500. */
  limit?: number;
}

export interface ListContractsOptions extends CursorListOptionsBase {
  /** `true` asks for an exact `count` rather than the query planner's estimate, at the cost of a slower query. */
  exact?: boolean;
  /** Bag of arbitrary filters (legacy passthrough). Prefer named kwargs below. */
  filters?: AnyRecord;

  // Date / FY / dollar bounds
  award_date?: string;
  award_date_gte?: string;
  award_date_lte?: string;
  award_type?: string;
  fiscal_year?: number | string;
  fiscal_year_gte?: number | string;
  fiscal_year_lte?: number | string;
  obligated_gte?: number | string;
  obligated_lte?: number | string;

  // Period of performance / expiring
  pop_start_date_gte?: string;
  pop_start_date_lte?: string;
  pop_end_date_gte?: string;
  pop_end_date_lte?: string;
  expiring_gte?: string;
  expiring_lte?: string;

  // Agencies / identifiers
  /** Several values OR together: pass an array, or join them with `|`. */
  awarding_agency?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  funding_agency?: string | string[];
  /** Exact award key (the detail-endpoint identifier). Several values OR together: pass an array, or join them with `|`. */
  key?: string | string[];
  piid?: string;
  /** Several values OR together: pass an array, or join them with `|`. */
  solicitation_identifier?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  naics?: string | string[];
  /** SDK-friendly alias mapped to `naics`. Several values OR together: pass an array, or join them with `|`. */
  naics_code?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  psc?: string | string[];
  /** SDK-friendly alias mapped to `psc`. Several values OR together: pass an array, or join them with `|`. */
  psc_code?: string | string[];
  recipient?: string;
  recipient_name?: string; // SDK-friendly alias mapped to `recipient`
  /** Vendor UEI. Several UEIs OR together, up to 500 (Tango API 5.11.0): pass an array, or join them with `|`. */
  uei?: string | string[];
  /** SDK-friendly alias mapped to `uei`. Several UEIs OR together, up to 500 (Tango API 5.11.0): pass an array, or join them with `|`. */
  recipient_uei?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  set_aside?: string | string[];
  /** SDK-friendly alias mapped to `set_aside`. Several values OR together: pass an array, or join them with `|`. */
  set_aside_type?: string | string[];
  /** FPDS commercial item acquisition procedures code, case-insensitive: `A` (commercial products/services), `B` (products or services pursuant to FAR 12.102(f)), `C` (services pursuant to FAR 12.102(g)), `D` (commercial procedures not used) or `E` (DoD Section 803 Commercial Solutions Opening). An unknown or multi-character code matches nothing. Not offered on OTAs or OT IDVs. Requires Tango API 5.10.0. Several values OR together: pass an array, or join them with `|`. */
  commercial_item_acquisition_procedures?: string | string[];

  // Search + ordering
  search?: string;
  keyword?: string; // SDK-friendly alias mapped to `search`
  ordering?: string | string[];
  sort?: string; // SDK-friendly alias combined with `order` → `ordering`
  order?: "asc" | "desc";

  [key: string]: unknown;
}

export interface ListEntitiesOptions extends ListOptionsBase {
  search?: string | string[];
  /** CAGE code (API alias of `cage_code`). */
  cage?: string;
  cage_code?: string;
  naics?: string | string[];
  name?: string;
  psc?: string | string[];
  purpose_of_registration_code?: string;
  socioeconomic?: string | string[];
  state?: string;
  total_awards_obligated_gte?: number | string;
  total_awards_obligated_lte?: number | string;
  uei?: string;
  zip_code?: string;
  [key: string]: unknown;
}

export interface ListVehiclesOptions extends ListOptionsBase {
  joiner?: string;
  search?: string;
  vehicle_type?: string | string[];
  type_of_idc?: string | string[];
  contract_type?: string | string[];
  set_aside?: string | string[];
  who_can_use?: string;
  naics_code?: number | string;
  psc_code?: string;
  program_acronym?: string;
  agency?: string | string[];
  organization_id?: string;
  total_obligated_min?: number | string;
  total_obligated_max?: number | string;
  idv_count_min?: number;
  idv_count_max?: number;
  order_count_min?: number;
  order_count_max?: number;
  fiscal_year?: number | string;
  award_date_after?: string;
  award_date_before?: string;
  last_date_to_order_after?: string;
  last_date_to_order_before?: string;
  /** Server enforces a strict 8-field allowlist; passing other values 400s. */
  ordering?: string | string[];
  [key: string]: unknown;
}

export interface ListIdvsOptions {
  /** Page-numbered lists only; a keyset list takes `cursor`. */
  page?: never;
  limit?: number;
  cursor?: string | null;
  shape?: string | null;
  flat?: boolean;
  flatLists?: boolean;
  joiner?: string;
  /** `true` asks for an exact `count` rather than the query planner's estimate, at the cost of a slower query. */
  exact?: boolean;

  award_date?: string;
  award_date_gte?: string;
  award_date_lte?: string;
  /** Several values OR together: pass an array, or join them with `|`. */
  awarding_agency?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  funding_agency?: string | string[];
  expiring_gte?: string;
  expiring_lte?: string;
  fiscal_year?: number | string;
  fiscal_year_gte?: number | string;
  fiscal_year_lte?: number | string;
  idv_type?: string;
  /** Exact award key (the detail-endpoint identifier). Several values OR together: pass an array, or join them with `|`. */
  key?: string | string[];
  last_date_to_order_gte?: string;
  last_date_to_order_lte?: string;
  /** Several values OR together: pass an array, or join them with `|`. */
  naics?: string | string[];
  ordering?: string | string[];
  piid?: string;
  pop_start_date_gte?: string;
  pop_start_date_lte?: string;
  /** Several values OR together: pass an array, or join them with `|`. */
  psc?: string | string[];
  recipient?: string;
  search?: string;
  /** Several values OR together: pass an array, or join them with `|`. */
  set_aside?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  solicitation_identifier?: string | string[];
  /** Vendor UEI. Several UEIs OR together, up to 500 (Tango API 5.11.0): pass an array, or join them with `|`. */
  uei?: string | string[];
  /** FPDS commercial item acquisition procedures code, case-insensitive: `A` (commercial products/services), `B` (products or services pursuant to FAR 12.102(f)), `C` (services pursuant to FAR 12.102(g)), `D` (commercial procedures not used) or `E` (DoD Section 803 Commercial Solutions Opening). An unknown or multi-character code matches nothing. Not offered on OTAs or OT IDVs. Requires Tango API 5.10.0. Several values OR together: pass an array, or join them with `|`. */
  commercial_item_acquisition_procedures?: string | string[];

  [key: string]: unknown;
}

/** Options for `listIdvChildIdvs()`: `key` names the parent IDV, so the child IDVs' own key filter is `idv_key`. */
export interface ListIdvChildIdvsOptions extends ListIdvsOptions {
  /** The parent IDV's key, which picks the route. */
  key: string;
  /** A child IDV's own award key, sent as the API's `key` filter. Several values OR together: pass an array, or join them with `|`. */
  idv_key?: string | string[];
}

/**
 * Forecasts list options — matches `tango_python.TangoClient.list_forecasts`.
 */
export interface ListForecastsOptions extends ListOptionsBase {
  agency?: string | string[];
  award_date_after?: string;
  award_date_before?: string;
  fiscal_year?: number | string;
  fiscal_year_gte?: number | string;
  fiscal_year_lte?: number | string;
  /** Filter by forecast id (the detail-endpoint identifier). */
  id?: string | number | Array<string | number>;
  modified_after?: string;
  modified_before?: string;
  naics_code?: string | string[];
  naics_starts_with?: string | string[];
  ordering?: string | string[];
  search?: string | string[];
  source_system?: string | string[];
  status?: string | string[];
  [key: string]: unknown;
}

/**
 * Opportunities list options — matches `tango_python.TangoClient.list_opportunities`.
 */
export interface ListOpportunitiesOptions extends ListOptionsBase {
  /** `true` asks for an exact `count` rather than the query planner's estimate, at the cost of a slower query. */
  exact?: boolean;
  active?: boolean;
  agency?: string | string[];
  first_notice_date_after?: string;
  first_notice_date_before?: string;
  last_notice_date_after?: string;
  last_notice_date_before?: string;
  naics?: string | string[];
  notice_type?: string | string[];
  /** Filter by opportunity id (the detail-endpoint identifier). */
  opportunity_id?: string | string[];
  /** Whether the opportunity has an award, either posted on it or linked to it from a separate award notice. Searches every opportunity rather than only active ones. Requires Tango API 5.5.0. */
  awarded?: boolean;
  /** The awardee's UEI (case-insensitive). Searches every opportunity rather than only active ones. Requires Tango API 5.5.0. Several values OR together: pass an array, or join them with `|`. */
  awardee_uei?: string | string[];
  /** Which listing to search; the API defaults to `"sam"` and returns 400 for a value it doesn't accept. */
  domain?: string | string[];
  ordering?: string | string[];
  place_of_performance?: string | string[];
  psc?: string | string[];
  response_deadline_after?: string;
  response_deadline_before?: string;
  search?: string;
  set_aside?: string | string[];
  solicitation_number?: string | string[];
  [key: string]: unknown;
}

/**
 * Notices list options — matches `tango_python.TangoClient.list_notices`.
 *
 * The notices viewset rejects every `?ordering=` value at runtime, so this
 * interface does not expose an `ordering` kwarg (mirrors Python v0.7.0 removal).
 */
export interface ListNoticesOptions extends ListOptionsBase {
  /** `true` asks for an exact `count` rather than the query planner's estimate, at the cost of a slower query. */
  exact?: boolean;
  active?: boolean;
  agency?: string | string[];
  naics?: string | string[];
  notice_type?: string | string[];
  posted_date_after?: string;
  posted_date_before?: string;
  psc?: string | string[];
  response_deadline_after?: string;
  response_deadline_before?: string;
  search?: string;
  set_aside?: string | string[];
  solicitation_number?: string | string[];
  [key: string]: unknown;
}

/**
 * Grants list options — matches `tango_python.TangoClient.list_grants`.
 */
export interface ListGrantsOptions extends ListOptionsBase {
  agency?: string | string[];
  applicant_types?: string;
  cfda_number?: string;
  funding_categories?: string;
  funding_instruments?: string;
  /** SDK-friendly alias for `grant_id`. Several values OR together: pass an array, or join them with `|`. */
  grantId?: string | string[];
  /** Filter by grant ID (detail-endpoint identifier). Several values OR together: pass an array, or join them with `|`. */
  grant_id?: string | string[];
  opportunity_number?: string;
  ordering?: string | string[];
  posted_date_after?: string;
  posted_date_before?: string;
  response_date_after?: string;
  response_date_before?: string;
  search?: string | string[];
  status?: string;
  [key: string]: unknown;
}

/**
 * Budget account list options — matches `tango_python.TangoClient.list_budget_accounts`.
 *
 * Every numeric lifecycle/ratio field exposes an exact / `__gte` / `__lte` triplet, and any of them is a valid `ordering` target (e.g. `ordering: "-unobligated_balance"` ranks by largest headroom first).
 * With no `ordering`, rows come back newest fiscal year first, then by `enacted_ba` descending with null `enacted_ba` last.
 */
export interface ListBudgetAccountsOptions extends ListOptionsBase {
  // Identity / categorical filters (`__in` variants take a comma-separated list, or an array the SDK joins with commas)
  federal_account_symbol?: string;
  federal_account_symbol__in?: string | Array<string | number>;
  fiscal_year?: number | string;
  fiscal_year__gte?: number | string;
  fiscal_year__lte?: number | string;
  fiscal_year__in?: string | Array<string | number>;
  /** Legacy alias remapped to `fiscal_year__gte`. */
  fiscal_year_gte?: number | string;
  /** Legacy alias remapped to `fiscal_year__lte`. */
  fiscal_year_lte?: number | string;
  /** File A fiscal period (1-12) the account-year's figures run through; below 12 the fiscal year is partial. */
  data_through_period?: number | string;
  data_through_period__gte?: number | string;
  data_through_period__lte?: number | string;
  /** `true` for account-years with no File A data (`data_through_period` is null), `false` for those with it. */
  data_through_period__isnull?: boolean;
  agency_code?: string;
  agency_code__in?: string | Array<string | number>;
  bureau_name?: string;
  bureau_name__icontains?: string;
  bureau_name__in?: string | Array<string | number>;
  /** Legacy alias remapped to `account_title__icontains`. */
  account_title?: string;
  account_title__icontains?: string;
  bea_category?: string;
  bea_category__in?: string | Array<string | number>;
  on_off_budget?: string;
  subfunction_code?: string;
  subfunction_code__in?: string | Array<string | number>;
  /** Account category, e.g. `"budgetary"` or `"credit_financing"`. */
  account_category?: string;
  /** Comma-separated list of account categories, or an array the SDK joins with commas. */
  account_category__in?: string | string[];
  /** Agency by name, abbreviation, or code; a department rolls up across its bureaus. Several values OR together: pass an array, or join them with `|`. */
  agency?: string | string[];

  // President's-budget requested BA
  requested_ba?: number | string;
  requested_ba__gte?: number | string;
  requested_ba__lte?: number | string;
  // Enacted budget authority
  enacted_ba?: number | string;
  enacted_ba__gte?: number | string;
  enacted_ba__lte?: number | string;
  // Apportioned amount
  apportioned?: number | string;
  apportioned__gte?: number | string;
  apportioned__lte?: number | string;
  // Total obligated / outlayed
  obligated_total?: number | string;
  obligated_total__gte?: number | string;
  obligated_total__lte?: number | string;
  outlayed_total?: number | string;
  outlayed_total__gte?: number | string;
  outlayed_total__lte?: number | string;
  /** Apportioned minus obligated, in dollars. `__gte` surfaces accounts with appropriated headroom that hasn't yet hit contract. */
  unobligated_balance?: number | string;
  unobligated_balance__gte?: number | string;
  unobligated_balance__lte?: number | string;
  // Contract-only / assistance-only obligated + outlayed breakdowns
  contract_obligated?: number | string;
  contract_obligated__gte?: number | string;
  contract_obligated__lte?: number | string;
  contract_outlayed?: number | string;
  contract_outlayed__gte?: number | string;
  contract_outlayed__lte?: number | string;
  assistance_obligated?: number | string;
  assistance_obligated__gte?: number | string;
  assistance_obligated__lte?: number | string;
  assistance_outlayed?: number | string;
  assistance_outlayed__gte?: number | string;
  assistance_outlayed__lte?: number | string;
  /** Contracts as share of obligated, capped at 1.0. `__gte` filters to contract-heavy accounts. */
  contract_share_of_obligated_capped?: number | string;
  contract_share_of_obligated_capped__gte?: number | string;
  contract_share_of_obligated_capped__lte?: number | string;
  // Burn ratio (obligated / apportioned), plus the capped-at-1.0 variant
  obligated_to_apportioned_pct?: number | string;
  obligated_to_apportioned_pct__gte?: number | string;
  obligated_to_apportioned_pct__lte?: number | string;
  obligated_to_apportioned_pct_capped?: number | string;
  obligated_to_apportioned_pct_capped__gte?: number | string;
  obligated_to_apportioned_pct_capped__lte?: number | string;
  // Apportionment ratio (apportioned / enacted), plus capped variant
  apportioned_to_enacted_pct?: number | string;
  apportioned_to_enacted_pct__gte?: number | string;
  apportioned_to_enacted_pct__lte?: number | string;
  apportioned_to_enacted_pct_capped?: number | string;
  apportioned_to_enacted_pct_capped__gte?: number | string;
  apportioned_to_enacted_pct_capped__lte?: number | string;
  // Obligated-to-enacted ratio, plus capped variant
  obligated_to_enacted_pct?: number | string;
  obligated_to_enacted_pct__gte?: number | string;
  obligated_to_enacted_pct__lte?: number | string;
  obligated_to_enacted_pct_capped?: number | string;
  obligated_to_enacted_pct_capped__gte?: number | string;
  obligated_to_enacted_pct_capped__lte?: number | string;
  // Spendout ratio (outlayed / obligated), plus capped variant
  outlayed_to_obligated_pct?: number | string;
  outlayed_to_obligated_pct__gte?: number | string;
  outlayed_to_obligated_pct__lte?: number | string;
  outlayed_to_obligated_pct_capped?: number | string;
  outlayed_to_obligated_pct_capped__gte?: number | string;
  outlayed_to_obligated_pct_capped__lte?: number | string;
  // Unobligated share of apportioned
  unobligated_pct?: number | string;
  unobligated_pct__gte?: number | string;
  unobligated_pct__lte?: number | string;
  // Year-over-year growth + 5-year CAGR trends
  enacted_ba_yoy_pct?: number | string;
  enacted_ba_yoy_pct__gte?: number | string;
  enacted_ba_yoy_pct__lte?: number | string;
  obligated_yoy_pct?: number | string;
  obligated_yoy_pct__gte?: number | string;
  obligated_yoy_pct__lte?: number | string;
  enacted_ba_5yr_cagr?: number | string;
  enacted_ba_5yr_cagr__gte?: number | string;
  enacted_ba_5yr_cagr__lte?: number | string;
  /** Next-year requested BA growth. `__gte` supports forward-looking pipeline discovery. */
  ba_growth_next_year_pct?: number | string;
  ba_growth_next_year_pct__gte?: number | string;
  ba_growth_next_year_pct__lte?: number | string;
  // Realization ratio of contract obligated against the prior-year request, plus capped variant
  actual_vs_requested_contract?: number | string;
  actual_vs_requested_contract__gte?: number | string;
  actual_vs_requested_contract__lte?: number | string;
  actual_vs_requested_contract_capped?: number | string;
  actual_vs_requested_contract_capped__gte?: number | string;
  actual_vs_requested_contract_capped__lte?: number | string;

  /** Full-text search over account_title / agency_name / bureau_name. */
  search?: string;
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * DIBBS RFQ list options — matches `tango_python.TangoClient.list_dibbs_rfqs`.
 */
export interface ListDibbsRfqsOptions extends ListOptionsBase {
  joiner?: string;
  nsn?: string | string[];
  part_number?: string | string[];
  /** Federal Supply Class: the first four digits of the NSN. Exactly four digits. Several values OR together: pass an array, or join them with `|`. */
  fsc?: string | string[];
  solicitation?: string | string[];
  purchase_request?: string | string[];
  organization?: string | string[];
  status_code?: string | string[];
  set_aside?: string | string[];
  /** RFQs whose solicitation names this CAGE code as an approved source. Small plan and above (a Free key gets a 403 `tier_required`); requires Tango API 5.25.0. Several values OR together: pass an array, or join them with `|`. */
  approved_source_cage_code?: string | string[];
  /** RFQs whose solicitation names this approved part number. Same plan gate and OR form as `approved_source_cage_code`. */
  approved_part_number?: string | string[];
  /** RFQs whose solicitation references a drawing owned by this CAGE code. Same plan gate and OR form as `approved_source_cage_code`. */
  reference_cage_code?: string | string[];
  /** RFQs whose NSN was previously awarded to this CAGE code. Same plan gate and OR form as `approved_source_cage_code`. */
  prior_awardee_cage_code?: string | string[];
  /** True returns only RFQs whose return_by_date has not passed. `is_open` is derived at query time, so filter with this rather than shaping on `is_open`. */
  open?: boolean;
  quantity_min?: number;
  quantity_max?: number;
  issue_date_after?: string;
  issue_date_before?: string;
  return_by_date_after?: string;
  return_by_date_before?: string;
  search?: string | string[];
  /** Sort field (issue_date, return_by_date, quantity, rank, modified). */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * DIBBS RFP list options — matches `tango_python.TangoClient.list_dibbs_rfps`.
 */
export interface ListDibbsRfpsOptions extends ListOptionsBase {
  joiner?: string;
  nsn?: string | string[];
  part_number?: string | string[];
  /** Federal Supply Class: the first four digits of the NSN. Exactly four digits. Several values OR together: pass an array, or join them with `|`. */
  fsc?: string | string[];
  solicitation?: string | string[];
  organization?: string | string[];
  buyer_code?: string | string[];
  /** True returns only RFPs whose closes_date has not passed. `is_open` is derived at query time, so filter with this rather than shaping on `is_open`. */
  open?: boolean;
  issued_date_after?: string;
  issued_date_before?: string;
  closes_date_after?: string;
  closes_date_before?: string;
  search?: string | string[];
  /** Sort field (issued_date, closes_date, rank, modified). */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * DIBBS award list options — matches `tango_python.TangoClient.list_dibbs_awards`.
 */
export interface ListDibbsAwardsOptions extends ListOptionsBase {
  joiner?: string;
  award_number?: string | string[];
  delivery_order_number?: string | string[];
  solicitation?: string | string[];
  purchase_request?: string | string[];
  nsn?: string | string[];
  part_number?: string | string[];
  /** Federal Supply Class: the first four digits of the NSN. Exactly four digits. Several values OR together: pass an array, or join them with `|`. */
  fsc?: string | string[];
  awardee_cage?: string | string[];
  entity?: string | string[];
  organization?: string | string[];
  total_contract_price_min?: number;
  total_contract_price_max?: number;
  award_date_after?: string;
  award_date_before?: string;
  posted_date_after?: string;
  posted_date_before?: string;
  search?: string | string[];
  /** Sort field (award_date, posted_date, total_contract_price, rank, modified). */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * Exclusions list options — matches `tango_python.TangoClient.list_exclusions`.
 */
export interface ListExclusionsOptions extends ListOptionsBase {
  joiner?: string;
  uei?: string | string[];
  entity_uei?: string | string[];
  cage_code?: string | string[];
  npi?: string | string[];
  classification_type?: string | string[];
  exclusion_type?: string | string[];
  exclusion_program?: string | string[];
  excluding_agency_code?: string | string[];
  excluding_agency_name?: string | string[];
  /** The excluding agency by name, abbreviation, code or organization key (e.g. `EPA`); a department includes its sub-agencies. Requires Tango API 5.3.0. Several values OR together: pass an array, or join them with `|`. */
  agency?: string | string[];
  /** True returns only records currently in effect. `is_currently_excluded` is derived at query time, so filter with this rather than shaping on it. */
  active?: boolean;
  delisted?: boolean;
  activate_date_after?: string;
  activate_date_before?: string;
  termination_date_after?: string;
  termination_date_before?: string;
  update_date_after?: string;
  update_date_before?: string;
  search?: string | string[];
  /** Sort field (activate_date, termination_date, create_date, update_date, rank, modified). */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * SBIR topic list options — matches `tango_python.TangoClient.list_sbir_topics`.
 */
export interface ListSbirTopicsOptions extends ListOptionsBase {
  joiner?: string;
  topic_number?: string;
  solicitation_number?: string;
  agency?: string | string[];
  activity?: string;
  year?: number;
  doc_source?: string;
  /** DSIP solicitation cycle, exact (e.g. `DOD_SBIR_2026_P1_CBZ`). Requires Tango API 5.3.1. */
  cycle_name?: string;
  open_date_after?: string;
  open_date_before?: string;
  close_date_after?: string;
  close_date_before?: string;
  release_date_after?: string;
  release_date_before?: string;
  search?: string;
  /** Sort field (open_date, close_date, release_date, year, activity, modified). */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * SBIR solicitation list options — matches `tango_python.TangoClient.list_sbir_solicitations`.
 */
export interface ListSbirSolicitationsOptions extends ListOptionsBase {
  joiner?: string;
  solicitation_number?: string;
  solicitation_status?: string;
  program?: string;
  activity?: string;
  cycle_name?: string;
  out_of_cycle?: boolean;
  year?: number;
  start_date_after?: string;
  start_date_before?: string;
  end_date_after?: string;
  end_date_before?: string;
  search?: string;
  /** Sort field (start_date, end_date, year, activity, modified). */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * SLED solicitation list options.
 *
 * Two things behave unlike the federal endpoints.
 *
 * Passing neither `status` nor `active` returns open solicitations only — the API defaults the list to `status=open`, because only about a fifth of the corpus is open and portals drop a closed solicitation rather than restating it. Pass an explicit `status` to page the whole corpus. `getSledOpportunity()` returns a solicitation whatever its status.
 *
 * `status` is Tango-derived liveness, refreshed every fifteen minutes. The portal's own word is served as `source_status`, is frozen at last capture, and is NOT filterable — most of what it calls open already has a passed deadline.
 */
export interface ListSledOpportunitiesOptions extends ListOptionsBase {
  joiner?: string;
  /** Two-letter state or territory code. Several values OR together: pass an array, or join them with `|`. */
  state?: string | string[];
  /** `state`, `local`, `education`, or `unknown` for aggregator rows that cannot tell state from local. */
  jurisdiction?: string | string[];
  /** `open`, `closed`, `awarded`, `cancelled` or `unknown`. Absent (with `active` also absent) the API returns open only; `unknown` is hidden by that default and reachable with `"open|unknown"`. Several values OR together: pass an array, or join them with `|`. */
  status?: string | string[];
  /** Sugar for federal-shaped callers: true is `status=open`, false is its complement (so it includes `unknown`). */
  active?: boolean;
  /** Substring match on the buyer's published text (min 2 characters). No code resolution behind it — state agencies have no entry in the federal organization tree. */
  agency?: string | string[];
  solicitation_number?: string | string[];
  /** `rfp`, `ifb`, `rfq`, `rfi`, `itb`, `sole_source`, `grant` or `other`. `"null"` (the portal states no type) is a distinct answer from `"other"`. */
  solicitation_type?: string | string[];
  has_documents?: boolean;
  /** Kind of the most recent substantive revision. */
  revision_kind?: string | string[];
  /** Exact match within the `naics` category scheme. Thin on purpose: scheme tagging is mid-migration, so only a small share of entries are tagged NAICS. Prefer `category_code` unless you need scheme precision. */
  naics?: string | string[];
  nigp?: string | string[];
  unspsc?: string | string[];
  /** Exact match within the `text` scheme, where the code is the portal's own human label. */
  category?: string | string[];
  /** Match a code under ANY scheme, including the untagged pre-migration strings. The escape hatch when a scheme-specific filter returns less than you expected. */
  category_code?: string | string[];
  posted_after?: string;
  posted_before?: string;
  response_deadline_after?: string;
  response_deadline_before?: string;
  /** When Tango FIRST OBSERVED the solicitation. The polling primitive. */
  first_seen_after?: string;
  first_seen_before?: string;
  /** When Tango OBSERVED the last substantive change. A scrape date, not an amendment date. */
  change_seen_after?: string;
  modified_after?: string;
  modified_before?: string;
  /** Support filter identifying the source portal's platform family. Not in any response shape, and not a stable value. */
  platform?: string | string[];
  /** Support filter — the portal's own identifier. */
  native_id?: string | string[];
  /** Support filter — Tango's opaque lake key. At most 500 values. */
  external_id?: string | string[];
  /** Ranked full-text search over title, agency, identifiers, category labels and description, widened by the solicitations whose ATTACHMENT text matched (min 2 characters). Adds a `snippet` to rows that matched on their description. */
  search?: string | string[];
  /** Sort field (rank, response_deadline, posted_date, first_seen_at, last_seen_at, last_change_seen_at, modified). `rank` requires a non-empty `search`. */
  ordering?: string | string[];
  /** `true` returns the API's wider verbose default fields. The API applies it only when no shape is sent, so the SDK sends no default shape with it, and passing a `shape` too throws. */
  verbose?: boolean;
  [key: string]: unknown;
}

/** SLED revision list options, for the nested `/revisions/` route, which is not shaped and reads only these. */
export interface ListSledOpportunityRevisionsOptions extends UnshapedListOptions {
  /** Revision kind, plus `enrichment` — which the `revisions(*)` expand excludes and this route serves. Several values OR together: pass an array, or join them with `|`. */
  kind?: string | string[];
  /** Whether the portal's own amendment marker moved at this emission. True on about 5% of revisions; everything else is Tango inferring the change from the diff. */
  source_declared?: boolean;
  observed_after?: string;
  observed_before?: string;
}

/**
 * SLED forecast list options.
 *
 * Forecasts carry no liveness at all — no deadline to have passed, so no `status`, no `active`, and no open-only default.
 */
export interface ListSledForecastsOptions extends ListOptionsBase {
  joiner?: string;
  /** Two-letter state code. Several values OR together: pass an array, or join them with `|`. */
  state?: string | string[];
  /** Substring match on the buyer's published text (min 2 characters). */
  agency?: string | string[];
  /** The portal's own category word, verbatim. */
  procurement_category?: string | string[];
  /** The portal's own method word, verbatim. */
  procurement_method?: string | string[];
  contract_number?: string | string[];
  /** Substring match on the incumbent vendor's name as published. NOT resolved to a Tango entity. */
  incumbent_name?: string | string[];
  /** Estimated advertisement date range. Remember the date is a QUARTER START, not a posting date. */
  advertisement_after?: string;
  advertisement_before?: string;
  first_seen_after?: string;
  first_seen_before?: string;
  modified_after?: string;
  modified_before?: string;
  search?: string | string[];
  /** Sort field (rank, estimated_advertisement_date, first_seen_at, last_seen_at, modified). `rank` requires a non-empty `search`. */
  ordering?: string | string[];
  [key: string]: unknown;
}

const ITERABLE_LIST_METHODS = [
  "listContracts",
  "listEntities",
  "listOpportunities",
  "listNotices",
  "listGrants",
  "listForecasts",
  "listIdvs",
  "listVehicles",
  "listDibbsRfqs",
  "listDibbsRfps",
  "listDibbsAwards",
  "listExclusions",
  "listSbirTopics",
  "listSbirSolicitations",
  "listSledOpportunities",
  "listSledForecasts",
  "listAssistanceGrants",
  "listAssistanceLoans",
  "listAssistanceDirectPayments",
  "listAssistanceOther",
  "listAgencies",
  "listAssistanceListings",
  "listBudgetAccounts",
  "listBusinessTypes",
  "listContractAppeals",
  "listDepartments",
  "listEbuyRequests",
  "listFederalRegisterDocuments",
  "listGsaElibraryContracts",
  "listIdvChildIdvs",
  "listItDashboard",
  "listMasSins",
  "listNaics",
  "listAwardAnnouncements",
  "listOffices",
  "listOrganizations",
  "listOtas",
  "listOtidvs",
  "listProtests",
  "listPsc",
  "listSubawards",
  "listWebhookAlerts",
  "listWebhookEndpoints",
  "listSubgrants",
] as const;

/**
 * List methods `iterate()` drives with an options object alone, e.g. `iterate("listContracts", { awarding_agency: "9700" })`.
 * Each returns a page whose `next` URL carries either `?page=` or `?cursor=`.
 */
export type IterableListMethod = (typeof ITERABLE_LIST_METHODS)[number];

const ITERABLE_SUBRESOURCE_METHODS = [
  "listAgencyAwardingContracts",
  "listAgencyFundingContracts",
  "listAssistanceGrantListings",
  "listAssistanceGrantTransactions",
  "listAssistanceLoanListings",
  "listAssistanceLoanTransactions",
  "listAssistanceDirectPaymentListings",
  "listAssistanceDirectPaymentTransactions",
  "listAssistanceOtherListings",
  "listAssistanceOtherTransactions",
  "getBudgetAccountQuarters",
  "getBudgetAccountRecipients",
  "getContractSubawards",
  "getContractTransactions",
  "getEntityBudgetFlows",
  "listEntityContracts",
  "listEntityIdvs",
  "listEntityOtas",
  "listEntityOtidvs",
  "listEntitySubawards",
  "listEntityLcats",
  "listIdvAwards",
  "listIdvLcats",
  "listIdvTransactions",
  "listOtidvAwards",
  "listSledOpportunityRevisions",
  "listVehicleAwardees",
  "listVehicleOrders",
  "listAssistanceGrantSubgrants",
  "listAssistanceLoanSubgrants",
  "listAssistanceDirectPaymentSubgrants",
  "listAssistanceOtherSubgrants",
  "listEntitySubgrants",
] as const;

/** List methods `iterate()` drives with the parent id first, e.g. `iterate("listEntityContracts", uei, { limit: 50 })`. */
export type IterableSubresourceMethod = (typeof ITERABLE_SUBRESOURCE_METHODS)[number];

const SUBRESOURCE_METHODS: ReadonlySet<string> = new Set(ITERABLE_SUBRESOURCE_METHODS);

/** The row type a list method's pages carry, which `iterate()` yields for it. */
export type IteratedRow<M extends IterableListMethod | IterableSubresourceMethod> =
  Awaited<ReturnType<TangoClient[M]>> extends PaginatedResponse<infer T> ? T : never;
const ITERABLE_METHODS: ReadonlySet<string> = new Set([...ITERABLE_LIST_METHODS, ...ITERABLE_SUBRESOURCE_METHODS]);

// ---------------------------------------------------------------------------
// Read-method option interfaces (lookups + awards completeness + other)
// ---------------------------------------------------------------------------

export interface ListNaicsOptions extends ListOptionsBase {
  search?: string;
  revenue_limit?: number | string;
  employee_limit?: number | string;
  revenue_limit_gte?: number | string;
  revenue_limit_lte?: number | string;
  employee_limit_gte?: number | string;
  employee_limit_lte?: number | string;
  [key: string]: unknown;
}

export interface ListPscOptions extends ListOptionsBase {
  /** When true, return only codes with contract award history. */
  has_awards?: boolean;
  [key: string]: unknown;
}

export interface ListMasSinsOptions extends ListOptionsBase {
  search?: string;
  [key: string]: unknown;
}

export interface ListAssistanceListingsOptions extends ListOptionsBase {
  [key: string]: unknown;
}

export interface ListOrganizationsOptions extends ListOptionsBase {
  search?: string | string[];
  /** Organization type, e.g. `DEPARTMENT`, `AGENCY`, or `OFFICE`. Pass an array for several; they go out as repeated `type` keys, the only form this filter reads (`"A|B"` matches nothing). */
  type?: string | string[];
  level?: string | number;
  cgac?: string;
  parent?: string;
  include_inactive?: boolean;
  [key: string]: unknown;
}

export interface ListOfficesOptions extends ListOptionsBase {
  search?: string | string[];
  [key: string]: unknown;
}

export interface ListDepartmentsOptions extends ListOptionsBase {
  [key: string]: unknown;
}

export interface ListOtasOptions extends CursorListOptionsBase {
  /** Awardee UEI. Several UEIs OR together, up to 500 (Tango API 5.11.0): pass an array, or join them with `|`. */
  uei?: string | string[];
  /** Exact award key (the detail-endpoint identifier). Several values OR together: pass an array, or join them with `|`. */
  key?: string | string[];
  piid?: string;
  search?: string;
  /** Several values OR together: pass an array, or join them with `|`. */
  awarding_agency?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  funding_agency?: string | string[];
  fiscal_year?: number | string;
  fiscal_year_gte?: number | string;
  fiscal_year_lte?: number | string;
  award_date?: string;
  award_date_gte?: string;
  award_date_lte?: string;
  expiring_gte?: string;
  expiring_lte?: string;
  pop_start_date_gte?: string;
  pop_start_date_lte?: string;
  pop_end_date_gte?: string;
  pop_end_date_lte?: string;
  /** Several values OR together: pass an array, or join them with `|`. */
  psc?: string | string[];
  recipient?: string;
  ordering?: string | string[];
  [key: string]: unknown;
}

/** Options for `listAgencies()`. The list is not shaped, so it takes no `shape`, `flat`, `flatLists`, or `joiner`. */
export interface ListAgenciesOptions extends ListOptionsBase {
  search?: string | string[];
  [key: string]: unknown;
}

export interface ListOtidvsOptions extends ListOtasOptions {
  [key: string]: unknown;
}

export interface ListOtidvAwardsOptions extends ListOtasOptions {
  [key: string]: unknown;
}

/** The one field the subaward and subgrant lists sort by; the API answers any other with a 400. */
type LastModifiedOrdering = "last_modified_date" | "-last_modified_date";

export interface ListSubawardsOptions extends ListOptionsBase {
  award_key?: string;
  prime_uei?: string;
  sub_uei?: string;
  awarding_agency?: string | string[];
  funding_agency?: string | string[];
  fiscal_year?: number | string;
  fiscal_year_gte?: number | string;
  fiscal_year_lte?: number | string;
  recipient?: string | string[];
  /**
   * Ordering for /api/subawards/. The API enforces this enum; other values 400. Default is `last_modified_date`.
   */
  ordering?: LastModifiedOrdering | LastModifiedOrdering[];
  [key: string]: unknown;
}

/**
 * Filters for the subgrant lists: `listSubgrants()`, the four `listAssistance{Grant,Loan,DirectPayment,Other}Subgrants()`, and `listEntitySubgrants()`.
 *
 * Subgrants are subawards reported under federal grants and cooperative agreements, from USAspending. The API answers any param outside this set with a 400, so the interface has no index signature.
 */
export interface ListSubgrantsOptions extends ListOptionsBase {
  /** The prime award's assistance listing (CFDA) number, e.g. `12.300`; matches within the prime's listings. */
  assistance_listing?: string;
  /** The prime award's key, exact. */
  award_key?: string;
  /** The prime award's FAIN, case-insensitive. */
  fain?: string;
  fiscal_year?: number | string;
  fiscal_year_gte?: number | string;
  fiscal_year_lte?: number | string;
  /** `true` includes reports USAspending has retired (they carry `retired_at`); a list hides them otherwise. */
  include_retired?: boolean;
  /** Subgrant report UUID, the id `getSubgrant()` takes. Several values OR together: pass an array, or join them with `|`. */
  key?: string | string[];
  /** Which assistance resource holds the prime award: `grant`, `loan`, `direct_payment`, or `other`. Several values OR together: pass an array, or join them with `|`. */
  prime_assistance_group?: string | string[];
  /** The prime awardee's UEI. */
  prime_uei?: string;
  /** Search by recipient, at least 2 characters. */
  recipient?: string | string[];
  /** The subgrantee's UEI. */
  sub_uei?: string;
  ordering?: LastModifiedOrdering | LastModifiedOrdering[];
}

export interface ListGsaElibraryContractsOptions extends ListOptionsBase {
  /** `true` returns contracts GSA still lists whose current option period ends today or later; `false` returns the rest. Passing `active` or `delisted` replaces the default of active contracts only. */
  active?: boolean;
  /** `true` returns contracts GSA no longer lists on eLibrary; `false` returns the ones it still lists. Passing `active` or `delisted` replaces the default of active contracts only. */
  delisted?: boolean;
  schedule?: string;
  contract_number?: string;
  key?: string;
  piid?: string;
  uei?: string | string[];
  sin?: string | string[];
  search?: string | string[];
  ordering?: string | string[];
  [key: string]: unknown;
}

export interface ListLcatsOptions extends ListOptionsBase {
  [key: string]: unknown;
}

export interface ListProtestsOptions extends ListOptionsBase {
  source_system?: string | string[];
  outcome?: string | string[];
  case_type?: string | string[];
  agency?: string | string[];
  case_number?: string | string[];
  solicitation_number?: string | string[];
  /** NAICS code of the protested procurement (sent verbatim as `naics_code`). */
  naics_code?: string;
  protester?: string | string[];
  search?: string | string[];
  filed_date_after?: string;
  filed_date_before?: string;
  decision_date_after?: string;
  decision_date_before?: string;
  [key: string]: unknown;
}

/**
 * Contract-appeal list options.
 *
 * Contract appeals are Contract Disputes Act decisions from the civilian (CBCA) and defense (ASBCA) boards of contract appeals — disputes under an existing contract. A challenge to an award is a bid protest, which is the separate `listProtests()` resource.
 */
export interface ListContractAppealsOptions extends ListOptionsBase {
  /** Separator for flattened keys. Only meaningful alongside `flat`. */
  joiner?: string;
  /** Ranked full-text search across the decision. */
  search?: string;
  /** Deciding board — `cbca` (civilian) or `asbca` (defense). */
  board?: string | string[];
  /** Docket number, as the board publishes it. */
  docket?: string | string[];
  appellant?: string | string[];
  judge?: string | string[];
  decision_type?: string | string[];
  decision_date_after?: string;
  decision_date_before?: string;
  /** Whether the decision is currently on the board's published listing. */
  listed?: boolean;
  /** The board's own document identifier. */
  document_id?: string;
  /** Sort field (decision_date, appellant, first_listed_at, rank). Defaults to `-decision_date`; `rank` is only meaningful with a non-empty `search`. */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * Federal Register document list options — matches `tango_python.TangoClient.list_federal_register_documents`.
 *
 * Rules, proposed rules, notices and presidential documents published in the Federal Register since 1994.
 */
export interface ListFederalRegisterDocumentsOptions extends ListOptionsBase {
  /** Separator for flattened keys. Only meaningful alongside `flat`. */
  joiner?: string;
  /** Ranked full-text search over the title, abstract and action. Wrap in double quotes for a phrase. */
  search?: string;
  /** Exact FR document number, e.g. `2016-31922`. A number the Federal Register reused before 2016 matches every document that carries it. Several values OR together: pass an array, or join them with `|`. */
  document_number?: string | string[];
  /** `Notice`, `Rule`, `Proposed Rule`, `Presidential Document`, `Correction`, `Sunshine Act Document` or `Uncategorized Document` (case-insensitive). An unknown type is an error, not an empty page. Documents published before 2008 are mostly `Uncategorized Document`, so a type filter undercounts that era. Several values OR together: pass an array, or join them with `|`. */
  type?: string | string[];
  /** A Tango agency name, abbreviation, code or organization key, e.g. `EPA`. Matches a document when any agency it lists falls within that organization, so a department includes its sub-agencies. Several values OR together: pass an array, or join them with `|`. */
  agency?: string | string[];
  /** The Federal Register's own agency slug, e.g. `environmental-protection-agency`. Several values OR together: pass an array, or join them with `|`. */
  fr_agency?: string | string[];
  /** Published on or after (YYYY-MM-DD). */
  publication_date_after?: string;
  /** Published on or before (YYYY-MM-DD). */
  publication_date_before?: string;
  /** Effective on or after (YYYY-MM-DD). */
  effective_on_after?: string;
  /** Effective on or before (YYYY-MM-DD). */
  effective_on_before?: string;
  /** Comment period closes on or after (YYYY-MM-DD). */
  comments_close_on_after?: string;
  /** Comment period closes on or before (YYYY-MM-DD). */
  comments_close_on_before?: string;
  /** `true` for documents whose comment period closes today or later, `false` for those already closed. Documents with no comment deadline match neither. */
  comments_open?: boolean;
  /** A CFR title number, e.g. `40`. */
  cfr_title?: string | number;
  /** A CFR part number, e.g. `52`. Requires `cfr_title`, and both must match the same CFR reference. */
  cfr_part?: string | number;
  /** Significant under Executive Order 12866. */
  significant?: boolean;
  /** A Regulation Identifier Number, e.g. `2060-AV16`. Several values OR together: pass an array, or join them with `|`. */
  rin?: string | string[];
  /** Exact executive order number. */
  executive_order_number?: string | number;
  /** Sort field (publication_date, effective_on, comments_close_on, document_number, rank). Defaults to `-publication_date`; `rank` requires a non-empty `search`. */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * Award announcement list options.
 *
 * Federal award announcements from two sources, named on every row: `official_release` is the Department of War's daily contracts release, and `makegov_generated` rows are written by MakeGov from FPDS data with a language model and are not government text.
 */
export interface ListAwardAnnouncementsOptions extends ListOptionsBase {
  /** Separator for flattened keys. Only meaningful alongside `flat`. */
  joiner?: string;
  /** Full-text search over the title and text; a match in the title ranks above a match in the text. Wrap in double quotes for a phrase. Results rank by relevance unless `ordering` is given. */
  search?: string;
  /** `official_release` or `makegov_generated`. */
  source?: "official_release" | "makegov_generated";
  /** A Tango agency name, abbreviation, code or organization key, e.g. `Navy`. Several values OR together: pass an array, or join them with `|`. */
  agency?: string | string[];
  /** The section header of the official release as printed, e.g. `NAVY`. Case-insensitive exact match. Generated announcements have no component. Several values OR together: pass an array, or join them with `|`. */
  component?: string | string[];
  /** Published on or after (YYYY-MM-DD). */
  published_date_after?: string;
  /** Published on or before (YYYY-MM-DD). */
  published_date_before?: string;
  /** Awarded on or after (YYYY-MM-DD). */
  award_date_after?: string;
  /** Awarded on or before (YYYY-MM-DD). */
  award_date_before?: string;
  /** Amount at least, in USD. */
  amount_min?: number | string;
  /** Amount at most, in USD. */
  amount_max?: number | string;
  /** A contract number named in the announcement, e.g. `N00019-25-C-0070` or `N0001925C0070`. Dashes and case are ignored. Several values OR together: pass an array, or join them with `|`. */
  piid?: string | string[];
  /** Case-insensitive substring match on the awardee names, at least 3 characters. */
  awardee?: string;
  /** An exact UEI of an awardee. Official releases print no UEI, so this matches only where one was resolved. */
  uei?: string;
  /** Action type, e.g. `new_award`. Several values OR together: pass an array, or join them with `|`. */
  action_type?: string | string[];
  /** Announcement type. Several values OR together: pass an array, or join them with `|`. */
  announcement_type?: string | string[];
  /** Announces a civilian award. */
  civilian?: boolean;
  /** `true` keeps announcements with at least one small-business awardee, `false` keeps those whose awardees are stated not to be small. Generated announcements state neither, so both exclude them. */
  small_business?: boolean;
  /** Announces a modification to an existing contract. */
  is_modification?: boolean;
  /** Names more than one awardee. */
  is_multiple_award?: boolean;
  /** Include announcements DoD later withdrew, which a list otherwise hides. */
  include_withdrawn?: boolean;
  /** Sort field (published_date, amount, rank). Defaults to `-published_date`, or `-rank` under `search`; `rank` requires a non-empty `search`. Announcements with no stated amount sort last under `-amount`. */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * GSA eBuy request list options.
 *
 * Results are scoped to the GSA schedule contracts linked to the caller's account; with no linked contract the list is empty rather than an error, so use `getEbuyAccess()` to tell "no access" from "no matches".
 * Every filter except `contract_number` and the date bounds accepts `|` for OR.
 */
export interface ListEbuyRequestsOptions extends ListOptionsBase {
  /** Separator for flattened keys. Only meaningful alongside `flat`. */
  joiner?: string;
  /** Full-text search over title, description, reference number, request id and attachment text. Results rank by relevance unless `ordering` is given. */
  search?: string | string[];
  /** eBuy request id, exact (e.g. `RFQ1835158`). Several values OR together: pass an array, or join them with `|`. */
  rfq_id?: string | string[];
  /** The buyer's own solicitation number; matches dashed and undashed spellings. Several values OR together: pass an array, or join them with `|`. */
  reference_number?: string | string[];
  /** `RFQ`, `RFP` or `RFI`. Several values OR together: pass an array, or join them with `|`. */
  request_type?: string | string[];
  /** `Open` or `Cancelled`. Frozen at the last-seen state, so `Open` is not proof a request is still open — use `last_seen` for staleness. Several values OR together: pass an array, or join them with `|`. */
  status?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  sin?: string | string[];
  /** Several values OR together: pass an array, or join them with `|`. */
  schedule?: string | string[];
  /** Buying department as fed, free text. Several values OR together: pass an array, or join them with `|`. */
  buyer_agency?: string | string[];
  /** Agency name, abbreviation or code, including every sub-agency and office beneath it. Several values OR together: pass an array, or join them with `|`. */
  agency?: string | string[];
  /** Narrow to one of your own linked contracts; a contract you do not hold returns nothing rather than an error. */
  contract_number?: string | string[];
  /** YYYY-MM-DD, inclusive. */
  issue_date_after?: string;
  /** YYYY-MM-DD, inclusive. */
  issue_date_before?: string;
  /** YYYY-MM-DD, inclusive. */
  close_date_after?: string;
  /** YYYY-MM-DD, inclusive. */
  close_date_before?: string;
  /** Sort field (issue_date, close_date, last_seen, modified); prefix `-` for descending. Defaults to `-issue_date`. */
  ordering?: string | string[];
  [key: string]: unknown;
}

/**
 * Filters for the four financial-assistance award lists: `listAssistanceGrants`, `listAssistanceLoans`, `listAssistanceDirectPayments` and `listAssistanceOther`.
 *
 * The lists are cursor-paginated (keyset): pass the `cursor` from a previous page's response, or use the matching `iterate*` method. Filters are sent under the API's own param names. An unknown param, or a one-character `search`, `awarding_agency` or `funding_agency`, returns 400. Requires Tango API 5.12.0.
 */
export interface ListAssistanceAwardsOptions {
  /** Page-numbered lists only; a keyset list takes `cursor`. */
  page?: never;
  /** Page size. Defaults to 25; the API caps it at 100, or 1,000 on enterprise plans. */
  limit?: number;
  /** Keyset cursor from a previous page's `next` URL (exposed as `cursor` on the response). */
  cursor?: string | null;
  shape?: string | null;
  flat?: boolean;
  flatLists?: boolean;
  /** Separator for flattened keys. Only meaningful alongside `flat`. */
  joiner?: string;
  /** `true` asks for an exact `count` rather than the query planner's estimate, at the cost of a slower query. */
  exact?: boolean;

  /** Award key, exact. Several values OR together: pass an array, or join them with `|`. */
  key?: string | string[];
  /** Federal Award Identification Number, exact. Several values OR together: pass an array, or join them with `|`. */
  fain?: string | string[];
  /** Unique Record Identifier, carried by aggregate records, exact. Several values OR together: pass an array, or join them with `|`. */
  uri?: string | string[];
  /** The funding opportunity number the award was made under, as on the Grants.gov opportunity, exact. Several values OR together: pass an array, or join them with `|`. */
  funding_opportunity_number?: string | string[];

  /** Recipient UEI, exact. Several values OR together: pass an array, or join them with `|`. */
  uei?: string | string[];
  /** Recipient name or UEI. Each term matches the recipients closest to it by name among those with an award in this group; a term under three characters returns 400. Several terms OR together: pass an array, or join them with `|` (not the word `OR`). To pin one recipient, filter on `uei`. */
  recipient?: string | string[];

  /** Awarding agency by code, name or abbreviation (best-effort matching). Several values OR together: pass an array, or join them with `|`. */
  awarding_agency?: string | string[];
  /** Funding agency or department, matched like `awarding_agency`. Several values OR together: pass an array, or join them with `|`. */
  funding_agency?: string | string[];

  /** The award's primary assistance listing (CFDA) number, e.g. `93.778`. Several values OR together: pass an array, or join them with `|`. */
  cfda_number?: string | string[];
  /** GSDM assistance type code (`F001`-`F010`), case-insensitive. A code outside the group's types matches nothing. Several values OR together: pass an array, or join them with `|`. */
  assistance_type?: string | string[];
  /** Record type: `1` aggregate, `2` non-aggregate, `3` individual recipient (PII-redacted). Several values OR together: pass an array, or join them with `|`. */
  record_type?: string | string[];
  /** Business funds indicator: `NON` (not Recovery Act) or `REC` (Recovery Act), case-insensitive. */
  business_funds_indicator?: string | string[];
  /** Disaster Emergency Fund Code, e.g. `L`, case-insensitive; matches the code as a whole within the award's list. Several values OR together: pass an array, or join them with `|`. */
  disaster_emergency_fund_code?: string | string[];

  /** Award date, exact (YYYY-MM-DD). */
  award_date?: string;
  /** Award date on or after (YYYY-MM-DD). */
  award_date_gte?: string;
  /** Award date on or before (YYYY-MM-DD). */
  award_date_lte?: string;
  /** Federal fiscal year of the award, exact. */
  fiscal_year?: number | string;
  fiscal_year_gte?: number | string;
  fiscal_year_lte?: number | string;
  /** Period of performance start date on or after (YYYY-MM-DD). */
  pop_start_date_gte?: string;
  /** Period of performance start date on or before (YYYY-MM-DD). */
  pop_start_date_lte?: string;
  /** Period of performance current end date on or after (YYYY-MM-DD). */
  pop_end_date_gte?: string;
  /** Period of performance current end date on or before (YYYY-MM-DD). */
  pop_end_date_lte?: string;

  /** Place of performance state code, e.g. `VA`, case-insensitive. Several values OR together: pass an array, or join them with `|`. */
  pop_state?: string | string[];
  /** Place of performance country code, ISO 3166 alpha-3, e.g. `USA`, case-insensitive. Several values OR together: pass an array, or join them with `|`. */
  pop_country?: string | string[];
  /** Place of performance five-digit ZIP code, exact. Several values OR together: pass an array, or join them with `|`. */
  pop_zip?: string | string[];

  /** Obligated amount greater than or equal to (USD). */
  obligated_gte?: number | string;
  /** Obligated amount less than or equal to (USD). */
  obligated_lte?: number | string;

  /** Full-text search over identifiers, recipient names, assistance listing titles and award descriptions. Web-search syntax: `a b`, `a or b`, `a -b`. */
  search?: string;
  /** `award_date`, `obligated` or `pragmatic_obligations`; prefix `-` for descending. Defaults to `-award_date`. Order by `pragmatic_obligations` to compare across groups. */
  ordering?: string | string[];

  [key: string]: unknown;
}

/** Pagination for an assistance award's `/transactions/` and `/listings/` sub-routes, which are page-numbered. */
export interface AssistanceAwardSubresourceOptions {
  page?: number;
  /** Page size. `/transactions/` defaults to 100 and the API caps it at 500; `/listings/` defaults to 10 and the API caps it at 100. */
  limit?: number;
}

export interface ListItDashboardOptions extends ListOptionsBase {
  search?: string | string[];
  /** Agency by name, abbreviation, code or organization key (e.g. `EPA`); a department includes its sub-agencies. Available at every plan. Requires Tango API 5.3.0. Several values OR together: pass an array, or join them with `|`. */
  agency?: string | string[];
  agency_code?: string;
  agency_name?: string | string[];
  type_of_investment?: string;
  updated_time_after?: string;
  updated_time_before?: string;
  cio_rating?: string | number;
  cio_rating_max?: string | number;
  performance_risk?: string | number;
  /** Filter by an investment's prior-year UII. */
  previous_uii?: string;
  [key: string]: unknown;
}

/** The query params every metrics route reads; nothing else is sent. */
export interface MetricsQueryOptions {
  /** Fields to group by, e.g. `"agency"`, or several as an array the SDK joins with commas. The API skips rolling averages when this is set. */
  group_by?: string | string[];
  /** `true` buckets periods by federal fiscal year rather than calendar year. */
  fiscal_year?: boolean;
  /** `true` adds rolling averages; ignored when `group_by` is set. */
  rolling?: boolean;
}

/**
 * Metrics live under several owner types in the API:
 * `/api/naics/{code}/metrics/{months}/{period_grouping}/`
 * `/api/psc/{code}/metrics/{months}/{period_grouping}/`
 * `/api/entities/{uei}/metrics/{months}/{period_grouping}/`
 */
export interface ListMetricsOptions extends MetricsQueryOptions {
  ownerType: "naics" | "psc" | "entity";
  ownerId: string;
  months: number | string;
  periodGrouping: string;
}

/** The body of `resolve()`. These five fields are all the API reads; the SDK sends nothing else. */
export interface ResolveInput {
  name: string;
  target_type: "entity" | "organization";
  state?: string;
  city?: string;
  context?: string;
}

export interface ValidateInput {
  type: "piid" | "solicitation" | "uei";
  value: string;
}

// ---------------------------------------------------------------------------
// Entity / IDV / Agency sub-resource option interfaces
// ---------------------------------------------------------------------------

export interface EntitySubresourceOptions extends CursorListOptionsBase {
  ordering?: string | string[];
  search?: string;
  [key: string]: unknown;
}

export interface EntitySubawardsOptions extends ListOptionsBase {
  award_key?: string;
  prime_uei?: string;
  sub_uei?: string;
  awarding_agency?: string | string[];
  funding_agency?: string | string[];
  fiscal_year?: number | string;
  fiscal_year_gte?: number | string;
  fiscal_year_lte?: number | string;
  recipient?: string | string[];
  /** `last_modified_date` or `-last_modified_date`. */
  ordering?: string | string[];
  [key: string]: unknown;
}

/** Options for `getEntityBudgetFlows()`. */
export interface EntityBudgetFlowsOptions {
  /** Narrow to one fiscal year. */
  fiscal_year?: number | string;
  page?: number;
  limit?: number;
}

export interface EntityLcatsOptions extends ListOptionsBase {
  ordering?: string | string[];
  search?: string;
  [key: string]: unknown;
}

export interface AgencyContractsOptions extends CursorListOptionsBase {
  ordering?: string | string[];
  search?: string;
  [key: string]: unknown;
}

export class TangoClient {
  private readonly http: HttpClient;
  private readonly shapeParser: ShapeParser;
  private readonly modelFactory: ModelFactory;
  private readonly defaultShapeMode: DefaultShapeMode;

  constructor(options: TangoClientOptions = {}) {
    const { apiKey, baseUrl, timeoutMs, timeout, fetchImpl, retries = 3, retryBackoffMs = 250, defaultShapeMode = "minimal", userAgent } = options;

    if (defaultShapeMode !== "minimal" && defaultShapeMode !== "api_default") {
      throw new RangeError(`defaultShapeMode must be "minimal" or "api_default", got ${JSON.stringify(defaultShapeMode)}`);
    }
    this.defaultShapeMode = defaultShapeMode;
    if (userAgent !== undefined && (typeof userAgent !== "string" || !userAgent.trim())) {
      throw new RangeError(`userAgent must be a non-empty string, got ${JSON.stringify(userAgent)}`);
    }

    let envKey: string | null = null;
    let envBaseUrl: string | null = null;
    try {
      // In some environments process may not exist (e.g. browser), so guard it.
      if (typeof process !== "undefined" && process.env) {
        envKey = process.env.TANGO_API_KEY ?? null;
        envBaseUrl = process.env.TANGO_BASE_URL ?? null;
      }
    } catch {
      // ignore
    }

    const keyToUse = apiKey ?? envKey ?? null;
    // Precedence: explicit `baseUrl` option > `TANGO_BASE_URL` env > default.
    const baseUrlToUse = baseUrl ?? envBaseUrl ?? DEFAULT_BASE_URL;

    // Accept either `timeoutMs` (canonical) or `timeout` (shorthand) — both in ms.
    // If both are supplied, the canonical name wins.
    const resolvedTimeoutMs = timeoutMs ?? timeout ?? 30000;

    this.http = new HttpClient({
      baseUrl: baseUrlToUse,
      apiKey: keyToUse,
      timeoutMs: resolvedTimeoutMs,
      fetchImpl,
      retries,
      retryBackoffMs,
      userAgent,
    });

    this.shapeParser = new ShapeParser();
    this.modelFactory = new ModelFactory();
  }

  /**
   * Snapshot of rate-limit headers from the most recent API response.
   * `null` until the first request completes.
   *
   * Mirrors `tango_python.TangoClient.rate_limit_info`.
   */
  get rateLimitInfo(): RateLimitInfo | null {
    return this.http.rateLimitInfo;
  }

  /**
   * Lowercased headers from the most recent response. Useful for inspecting
   * `x-request-id`, `x-tango-trace-id`, etc.
   * `null` until the first request completes.
   *
   * Mirrors `tango_python.TangoClient.last_response_headers`.
   */
  get lastResponseHeaders(): Record<string, string> | null {
    return this.http.lastResponseHeaders;
  }

  // ---------------------------------------------------------------------------
  // Agencies
  // ---------------------------------------------------------------------------

  /** List agencies (`/api/agencies/`). The list is not shaped. */
  async listAgencies(options: ListAgenciesOptions = {}): Promise<PaginatedResponse<Agency>> {
    return this._list("/api/agencies/", options, { paging: "page", model: "Agency", lists: SEARCH_LISTS });
  }

  async getAgency(code: string, options: ShapeOptions = {}): Promise<Agency> {
    if (!code) {
      throw new TangoValidationError("Agency code is required");
    }

    return this._get(`/api/agencies/${encodeURIComponent(code)}/`, options, { model: "Agency" });
  }

  async listBusinessTypes(options: ListOptionsBase = {}): Promise<PaginatedResponse<BusinessType>> {
    return this._list("/api/business_types/", options, { paging: "page", model: "BusinessType" });
  }

  // ---------------------------------------------------------------------------
  // Contracts
  // ---------------------------------------------------------------------------

  async listContracts(options: ListContractsOptions = {}): Promise<PaginatedResponse<Contract>> {
    return this._list("/api/contracts/", contractListOptions(options), {
      paging: "cursor",
      model: "Contract",
      defaultShape: ShapeConfig.CONTRACTS_MINIMAL,
      lists: AWARD_LISTS,
    });
  }

  /** Get a single contract by its key (`/api/contracts/{key}/`). */
  async getContract(key: string, options: ShapeOptions = {}): Promise<Contract> {
    if (!key) throw new TangoValidationError("Contract key is required");
    return this._get(`/api/contracts/${encodeURIComponent(key)}/`, options, { model: "Contract", defaultShape: ShapeConfig.CONTRACTS_MINIMAL });
  }

  /** List subawards under a contract (`/api/contracts/{key}/subawards/`). */
  async getContractSubawards(key: string, options: ListSubawardsOptions = {}): Promise<PaginatedResponse<Subaward>> {
    if (!key) throw new TangoValidationError("Contract key is required");
    return this._list(`/api/contracts/${encodeURIComponent(key)}/subawards/`, options, {
      paging: "page",
      defaultShape: ShapeConfig.SUBAWARDS_MINIMAL,
      lists: SUBAWARD_LISTS,
      model: "Subaward",
    });
  }

  /** List transactions under a contract (`/api/contracts/{key}/transactions/`). The route is unshaped and reads only `page` and `limit`; the API rejects a `shape` here. */
  async getContractTransactions(key: string, options: TransactionListOptions = {}): Promise<PaginatedResponse<AwardTransaction>> {
    if (!key) throw new TangoValidationError("Contract key is required");
    return this._list(`/api/contracts/${encodeURIComponent(key)}/transactions/`, options, {
      paging: "page",
      shaped: false,
      defaultLimit: 100,
      model: "AwardTransaction",
    });
  }

  // ---------------------------------------------------------------------------
  // Entities
  // ---------------------------------------------------------------------------

  async listEntities(options: ListEntitiesOptions = {}): Promise<PaginatedResponse<Entity>> {
    return this._list("/api/entities/", options, {
      paging: "page",
      model: "Entity",
      defaultShape: ShapeConfig.ENTITIES_MINIMAL,
      lists: { pipe: ["naics", "psc", "search", "socioeconomic"] },
    });
  }

  async getEntity(key: string, options: ShapeOptions = {}): Promise<Entity> {
    if (!key) {
      throw new TangoValidationError("Entity key (UEI or CAGE) is required");
    }
    return this._get(`/api/entities/${encodeURIComponent(key)}/`, options, { model: "Entity", defaultShape: ShapeConfig.ENTITIES_COMPREHENSIVE });
  }

  // ---------------------------------------------------------------------------
  // Forecasts
  // ---------------------------------------------------------------------------

  async listForecasts(options: ListForecastsOptions = {}): Promise<PaginatedResponse<Forecast>> {
    return this._list("/api/forecasts/", options, {
      paging: "page",
      model: "Forecast",
      defaultShape: ShapeConfig.FORECASTS_MINIMAL,
      lists: { pipe: ["agency", "id", "naics_code", "naics_starts_with", "search", "source_system", "status"], comma: ["ordering"] },
    });
  }

  /** Get a single forecast by id (`/api/forecasts/{id}/`). */
  async getForecast(id: string, options: ShapeOptions = {}): Promise<Forecast> {
    if (!id) throw new TangoValidationError("Forecast id is required");
    return this._get(`/api/forecasts/${encodeURIComponent(id)}/`, options, { model: "Forecast", defaultShape: ShapeConfig.FORECASTS_MINIMAL });
  }

  // ---------------------------------------------------------------------------
  // Opportunities
  // ---------------------------------------------------------------------------

  /**
   * List contract opportunities (`/api/opportunities/`), shaped by `shape`.
   *
   * Rows from the eBuy listing (`domain` set to `ebuy` or `sam,ebuy`) come back as `EbuyOpportunityRecord`, the fixed form the API always sends them in; `isEbuyOpportunity()` narrows a row to it.
   * `domain=ebuy` needs eBuy access (a linked GSA Schedule contract): without it the API returns 403, and where eBuy isn't enabled it returns 400.
   * When the combined listing returns SAM rows, the API does not apply `shape` to them, so the client parses them against the whole `Opportunity` schema, with `domain: "sam"` in `extra`.
   * Every other row is parsed through the shape.
   * `upstreamWarnings` on the page lists the parts of a combined listing the API could not include, such as `ebuy: unavailable`.
   */
  async listOpportunities(options: ListOpportunitiesOptions = {}): Promise<PaginatedResponse<Opportunity | EbuyOpportunityRecord>> {
    return this._list("/api/opportunities/", options, {
      paging: "page",
      defaultShape: ShapeConfig.OPPORTUNITIES_MINIMAL,
      lists: {
        pipe: ["agency", "awardee_uei", "naics", "notice_type", "opportunity_id", "place_of_performance", "psc", "set_aside", "solicitation_number"],
        comma: ["domain", "ordering"],
      },
      rows: (shapeSpec, rawItems, flat, joiner) => this.materializeOpportunityRows(shapeSpec, rawItems, flat, joiner),
    });
  }

  /** Get a single opportunity by id (`/api/opportunities/{opportunity_id}/`). */
  async getOpportunity(opportunityId: string, options: ShapeOptions = {}): Promise<Opportunity> {
    if (!opportunityId) throw new TangoValidationError("opportunity_id is required");
    return this._get(`/api/opportunities/${encodeURIComponent(opportunityId)}/`, options, {
      model: "Opportunity",
      defaultShape: ShapeConfig.OPPORTUNITIES_MINIMAL,
    });
  }

  // ---------------------------------------------------------------------------
  // Notices
  // ---------------------------------------------------------------------------

  async listNotices(options: ListNoticesOptions = {}): Promise<PaginatedResponse<Notice>> {
    return this._list("/api/notices/", options, {
      paging: "page",
      model: "Notice",
      defaultShape: ShapeConfig.NOTICES_MINIMAL,
      lists: { pipe: ["agency", "naics", "notice_type", "psc", "set_aside", "solicitation_number"] },
    });
  }

  /** Get a single notice by id (`/api/notices/{notice_id}/`). */
  async getNotice(noticeId: string, options: ShapeOptions = {}): Promise<Notice> {
    if (!noticeId) throw new TangoValidationError("notice_id is required");
    return this._get(`/api/notices/${encodeURIComponent(noticeId)}/`, options, { model: "Notice", defaultShape: ShapeConfig.NOTICES_MINIMAL });
  }

  // ---------------------------------------------------------------------------
  // Grants
  // ---------------------------------------------------------------------------

  async listGrants(options: ListGrantsOptions = {}): Promise<PaginatedResponse<Grant>> {
    const { grantId, ...rest } = options;
    // SDK-friendly camelCase alias maps to the snake_case API param.
    if (grantId !== undefined && rest.grant_id === undefined) rest.grant_id = grantId;
    return this._list("/api/grants/", rest, {
      paging: "page",
      model: "Grant",
      defaultShape: ShapeConfig.GRANTS_MINIMAL,
      lists: { pipe: ["grant_id", "agency", "search"], comma: ["ordering"] },
    });
  }

  /** Get a single grant by its grant id (`/api/grants/{grant_id}/`). */
  async getGrant(grantId: string, options: ShapeOptions = {}): Promise<Grant> {
    if (!grantId) throw new TangoValidationError("grant_id is required");
    return this._get(`/api/grants/${encodeURIComponent(grantId)}/`, options, { model: "Grant", defaultShape: ShapeConfig.GRANTS_MINIMAL });
  }

  // ---------------------------------------------------------------------------
  // Vehicles (Awards)
  // ---------------------------------------------------------------------------

  async listVehicles(options: ListVehiclesOptions = {}): Promise<PaginatedResponse<Vehicle>> {
    return this._list("/api/vehicles/", options, {
      paging: "page",
      model: "Vehicle",
      defaultShape: ShapeConfig.VEHICLES_MINIMAL,
      lists: { pipe: ["vehicle_type", "type_of_idc", "contract_type", "set_aside", "agency"], comma: ["ordering"] },
    });
  }

  async getVehicle(uuid: string, options: ShapeOptions & { search?: string } = {}): Promise<Vehicle> {
    if (!uuid) {
      throw new TangoValidationError("Vehicle uuid is required");
    }
    // On vehicle detail, `search` filters expanded awardees when shaping includes `awardees(...)`.
    return this._get(`/api/vehicles/${encodeURIComponent(uuid)}/`, options, { model: "Vehicle", defaultShape: ShapeConfig.VEHICLES_COMPREHENSIVE });
  }

  async listVehicleAwardees(
    uuid: string,
    options: {
      page?: number;
      limit?: number;
      shape?: string | null;
      flat?: boolean;
      flatLists?: boolean;
      joiner?: string;
      /** Full-text search over the vehicle's awardees. */
      search?: string;
    } = {},
  ): Promise<PaginatedResponse<IDV>> {
    if (!uuid) {
      throw new TangoValidationError("Vehicle uuid is required");
    }
    return this._list(`/api/vehicles/${encodeURIComponent(uuid)}/awardees/`, options, {
      paging: "page",
      model: "IDV",
      defaultShape: ShapeConfig.VEHICLE_AWARDEES_MINIMAL,
    });
  }

  /**
   * List task orders under a Vehicle's IDVs (`/api/vehicles/{uuid}/orders/`).
   *
   * `ordering` allows server-side sort: `award_date` (default), `obligated`,
   * `total_contract_value`. Prefix with `-` for descending.
   */
  async listVehicleOrders(
    uuid: string,
    options: {
      page?: number;
      limit?: number;
      shape?: string | null;
      flat?: boolean;
      flatLists?: boolean;
      joiner?: string;
      ordering?: string | string[];
    } = {},
  ): Promise<PaginatedResponse<Contract>> {
    if (!uuid) {
      throw new TangoValidationError("Vehicle uuid is required");
    }
    return this._list(`/api/vehicles/${encodeURIComponent(uuid)}/orders/`, options, {
      paging: "page",
      model: "Contract",
      defaultShape: ShapeConfig.VEHICLE_ORDERS_MINIMAL,
      lists: ORDERING,
    });
  }

  // ---------------------------------------------------------------------------
  // IDVs (Awards)
  // ---------------------------------------------------------------------------

  async listIdvs(options: ListIdvsOptions = {}): Promise<PaginatedResponse<IDV>> {
    return this._list("/api/idvs/", options, { paging: "cursor", model: "IDV", defaultShape: ShapeConfig.IDVS_MINIMAL, lists: AWARD_LISTS });
  }

  async getIdv(key: string, options: ShapeOptions = {}): Promise<IDV> {
    if (!key) {
      throw new TangoValidationError("IDV key is required");
    }
    return this._get(`/api/idvs/${encodeURIComponent(key)}/`, options, { model: "IDV", defaultShape: ShapeConfig.IDVS_COMPREHENSIVE });
  }

  async listIdvAwards(key: string, options: ListContractsOptions = {}): Promise<PaginatedResponse<Contract>> {
    if (!key) {
      throw new TangoValidationError("IDV key is required");
    }
    return this._list(`/api/idvs/${encodeURIComponent(key)}/awards/`, contractListOptions(options), {
      paging: "cursor",
      model: "Contract",
      defaultShape: ShapeConfig.CONTRACTS_MINIMAL,
      lists: AWARD_LISTS,
    });
  }

  async listIdvChildIdvs(options: ListIdvChildIdvsOptions): Promise<PaginatedResponse<IDV>> {
    const { key, idv_key, ...rest } = options;
    if (!key) {
      throw new TangoValidationError("IDV key is required");
    }
    return this._list(
      `/api/idvs/${encodeURIComponent(key)}/idvs/`,
      { ...rest, key: idv_key },
      {
        paging: "cursor",
        model: "IDV",
        defaultShape: ShapeConfig.IDVS_MINIMAL,
        lists: AWARD_LISTS,
      },
    );
  }

  /** List an IDV's transactions (`/api/idvs/{key}/transactions/`), page-numbered like every other transactions route. */
  async listIdvTransactions(key: string, options: TransactionListOptions = {}): Promise<PaginatedResponse<AwardTransaction>> {
    if (!key) {
      throw new TangoValidationError("IDV key is required");
    }
    return this._list(`/api/idvs/${encodeURIComponent(key)}/transactions/`, options, {
      paging: "page",
      shaped: false,
      defaultLimit: 100,
      model: "AwardTransaction",
    });
  }

  // ---------------------------------------------------------------------------
  // Webhooks (v2)
  // ---------------------------------------------------------------------------

  async listWebhookEventTypes(): Promise<WebhookEventTypesResponse> {
    return await this.http.get<WebhookEventTypesResponse>("/api/webhooks/event-types/");
  }

  async listWebhookEndpoints(options: { page?: number; limit?: number } = {}): Promise<PaginatedResponse<WebhookEndpoint>> {
    const { page = 1, limit = 25 } = options;
    const params: AnyRecord = { page, limit };
    const data = await this.http.get<AnyRecord>("/api/webhooks/endpoints/", params);

    // Endpoints are commonly paginated like other Tango resources, but keep this resilient.
    const body = Array.isArray(data) ? { results: data } : data;
    const results = Array.isArray(body.results) ? (body.results as AnyRecord[]).map(toWebhookEndpoint) : [];
    return buildPaginatedResponse<WebhookEndpoint>({ ...body, results });
  }

  async getWebhookEndpoint(id: string): Promise<WebhookEndpoint> {
    if (!id) throw new TangoValidationError("Webhook endpoint id is required");
    return toWebhookEndpoint(await this.http.get<AnyRecord>(`/api/webhooks/endpoints/${encodeURIComponent(id)}/`));
  }

  /**
   * Create a webhook endpoint.
   *
   * Accepts canonical `{ name, callback_url, is_active }` and the legacy SDK
   * shape `{ callbackUrl, isActive }`. `name` is required by the API; if not
   * given via the canonical shape, falls back to the URL host as a sensible
   * default rather than failing.
   *
   * The response carries the endpoint's signing `secret`; store it, since only this call and `rotateWebhookEndpointSecret()` return it.
   */
  async createWebhookEndpoint(
    input: WebhookEndpointCreateInput | { callbackUrl: string; isActive?: boolean; name: string },
  ): Promise<WebhookEndpointWithSecret> {
    const body = toEndpointRequestBody(input as AnyRecord);
    if (!body.callback_url) {
      throw new TangoValidationError("Webhook callback_url is required");
    }
    // `name` is required as of 1.0.0 (was a silent URL-host fallback in 0.4.x,
    // which masked the server's unique(user, name) constraint until first
    // duplicate). Raising client-side gives a clearer error and matches the
    // Python SDK's 1.0.0 behavior.
    if (!body.name) {
      throw new TangoValidationError("createWebhookEndpoint: `name` is required. The Tango API enforces unique(user, name) on endpoints.");
    }
    // Preserve historical default for create: active endpoints unless caller opts out.
    if (body.is_active === undefined) {
      body.is_active = true;
    }
    return toWebhookEndpoint(await this.http.post<AnyRecord>("/api/webhooks/endpoints/", body)) as WebhookEndpointWithSecret;
  }

  async updateWebhookEndpoint(
    id: string,
    patch: WebhookEndpointUpdateInput | { callbackUrl?: string; isActive?: boolean; name?: string },
  ): Promise<WebhookEndpoint> {
    if (!id) throw new TangoValidationError("Webhook endpoint id is required");
    const body = toEndpointRequestBody(patch);
    return toWebhookEndpoint(await this.http.patch<AnyRecord>(`/api/webhooks/endpoints/${encodeURIComponent(id)}/`, body));
  }

  /**
   * Issue a new signing secret for an endpoint and return it with the endpoint. This and `createWebhookEndpoint()` are the only calls that return a secret.
   *
   * The old secret keeps signing deliveries alongside the new one for `overlapHours` (API default 24, at most 168; 0 retires it at once), so a receiver verifying `X-Tango-Webhook-Signature` can deploy the new secret without dropping deliveries.
   */
  async rotateWebhookEndpointSecret(
    id: string,
    options: RotateWebhookEndpointSecretOptions = {},
  ): Promise<WebhookEndpointWithSecret> {
    if (!id) throw new TangoValidationError("Webhook endpoint id is required");
    const body: AnyRecord = {};
    const { overlapHours } = options;
    if (overlapHours !== undefined) {
      if (!Number.isInteger(overlapHours) || overlapHours < 0 || overlapHours > 168) {
        throw new TangoValidationError("overlapHours must be an integer from 0 to 168");
      }
      body.overlap_hours = overlapHours;
    }
    const path = `/api/webhooks/endpoints/${encodeURIComponent(id)}/rotate-secret/`;
    return toWebhookEndpoint(await this.http.post<AnyRecord>(path, body)) as WebhookEndpointWithSecret;
  }

  async deleteWebhookEndpoint(id: string): Promise<void> {
    if (!id) throw new TangoValidationError("Webhook endpoint id is required");
    await this.http.delete(`/api/webhooks/endpoints/${encodeURIComponent(id)}/`);
  }

  /**
   * Trigger a test delivery against an endpoint.
   *
   * Sends `{ endpoint: <uuid> }`, the canonical request key. The API still accepts the legacy `endpoint_id` alias for backward compatibility, but the SDK sends the canonical key.
   */
  async testWebhookEndpoint(endpointId: string): Promise<WebhookTestDeliveryResult> {
    if (!endpointId) throw new TangoValidationError("endpointId is required");
    return await this.http.post<WebhookTestDeliveryResult>("/api/webhooks/endpoints/test-delivery/", {
      endpoint: endpointId,
    });
  }

  /**
   * Auto-resolving variant of `testWebhookEndpoint`. Accepts an options bag;
   * `endpointId` may be omitted, in which case the API auto-resolves the
   * user's only endpoint (404 if 0, 400 if >1). When provided, the SDK
   * sends `{ endpoint: <uuid> }` (the canonical key).
   */
  async testWebhookDelivery(options: { endpointId?: string } = {}): Promise<WebhookTestDeliveryResult> {
    const body: AnyRecord = {};
    if (options.endpointId) body.endpoint = options.endpointId;
    return await this.http.post<WebhookTestDeliveryResult>("/api/webhooks/endpoints/test-delivery/", body);
  }

  // ---------------------------------------------------------------------------
  // Webhook Alerts (filter-subscription convenience API)
  // ---------------------------------------------------------------------------

  /**
   * Create a filter-based subscription via the alerts API.
   *
   * `query_type` is SINGULAR (e.g. `"contract"`, not `"contracts"`).
   *
   * For accounts with multiple webhook endpoints, pass `endpoint: <uuid>`
   * to choose which one receives matches. Single-endpoint accounts may
   * omit it (the API auto-resolves).
   */
  async createWebhookAlert(input: WebhookAlertCreateInput): Promise<WebhookAlert> {
    if (!input?.name) throw new TangoValidationError("Webhook alert name is required");
    if (!input.query_type) throw new TangoValidationError('Webhook alert query_type is required (singular, e.g. "contract")');
    if (!input.filters || typeof input.filters !== "object" || Array.isArray(input.filters) || Object.keys(input.filters).length === 0) {
      throw new TangoValidationError("Webhook alert filters must be a non-empty plain object");
    }

    const body: AnyRecord = {
      name: input.name,
      query_type: input.query_type,
      filters: input.filters,
    };
    if (input.frequency !== undefined) body.frequency = input.frequency;
    if (input.cron_expression !== undefined) body.cron_expression = input.cron_expression;
    if (input.endpoint !== undefined) body.endpoint = input.endpoint;

    return toWebhookAlert(await this.http.post<AnyRecord>("/api/webhooks/alerts/", body));
  }

  async deleteWebhookAlert(id: string): Promise<void> {
    if (!id) throw new TangoValidationError("Webhook alert id is required");
    await this.http.delete(`/api/webhooks/alerts/${encodeURIComponent(id)}/`);
  }

  async getWebhookSamplePayload(options: { eventType?: string } = {}): Promise<WebhookSamplePayloadResponse> {
    const params: AnyRecord = {};
    if (options.eventType) params.event_type = options.eventType;
    return toSamplePayload(await this.http.get<AnyRecord>("/api/webhooks/endpoints/sample-payload/", params));
  }

  // ---------------------------------------------------------------------------
  // Async iteration helpers
  //
  // Sequential by design — Tango rate limits would crush concurrent paginate,
  // and serial matches user expectations for `for await`. Each iterator follows
  // either offset-based pagination (page / limit) or cursor-based (cursor /
  // limit) by inspecting the `next` URL returned by the API.
  // ---------------------------------------------------------------------------

  /**
   * Iterate through every result of a paginated list endpoint.
   *
   * Walks pages serially (no concurrency), starting at the caller's `page` or `cursor` when given, then following the API's `next` URL: it reads `page` (page-numbered routes) or `cursor` (keyset routes) from it and re-calls the underlying method with the caller's other options, `limit` included. Stops when `next` is null.
   * A sub-resource list takes its parent id before the options, as the list method does.
   *
   * Example:
   * ```ts
   * for await (const contract of client.iterate("listContracts", { awarding_agency: "9700" })) {
   *   console.log(contract.piid);
   * }
   * for await (const contract of client.iterate("listEntityContracts", "ABCDEF123456", { limit: 100 })) {
   *   console.log(contract.piid);
   * }
   * ```
   */
  iterate<M extends IterableListMethod>(method: M, options?: Parameters<TangoClient[M]>[0]): AsyncIterableIterator<IteratedRow<M>>;
  iterate<M extends IterableSubresourceMethod>(
    method: M,
    parentId: Parameters<TangoClient[M]>[0],
    options?: Parameters<TangoClient[M]>[1],
  ): AsyncIterableIterator<IteratedRow<M>>;
  async *iterate(method: IterableListMethod | IterableSubresourceMethod, ...args: unknown[]): AsyncIterableIterator<unknown> {
    type PageFn = (...fnArgs: unknown[]) => Promise<{ results?: unknown; next?: unknown }>;
    const fn = (this as unknown as Record<string, unknown>)[method] as PageFn | undefined;
    if (!ITERABLE_METHODS.has(method) || typeof fn !== "function") {
      throw new TangoValidationError(`Unknown list method for iterate(): ${method}`);
    }
    const takesParent = SUBRESOURCE_METHODS.has(method);
    const parentId = takesParent ? args[0] : undefined;
    const options = ((takesParent ? args[1] : args[0]) ?? {}) as AnyRecord;
    yield* this._paginate((pageOptions) => (takesParent ? fn.call(this, parentId, pageOptions) : fn.call(this, pageOptions)), options);
  }

  private async *_paginate<T>(
    fetchPage: (options: AnyRecord) => Promise<{ results?: unknown; next?: unknown }>,
    options: AnyRecord,
  ): AsyncIterableIterator<T> {
    // The first page starts where the caller's `page` or `cursor` says; after that the iterator owns the paging param and every other option rides along.
    const callerOptions: AnyRecord = { ...options };
    delete callerOptions.page;
    delete callerOptions.cursor;

    let pageOptions: AnyRecord = { ...options };

    while (true) {
      const response = await fetchPage(pageOptions);
      const results = Array.isArray(response?.results) ? (response.results as T[]) : [];
      for (const item of results) {
        yield item;
      }

      const next = typeof response?.next === "string" ? response.next : null;
      if (!next) return;

      // A malformed `next` stops the walk rather than looping on the same page.
      let parsed: URL;
      try {
        parsed = new URL(next, "http://_/");
      } catch {
        return;
      }
      const pageParam = parsed.searchParams.get("page");
      const cursorParam = parsed.searchParams.get("cursor");

      if (cursorParam) {
        pageOptions = { ...callerOptions, cursor: cursorParam };
      } else if (pageParam) {
        const asInt = Number.parseInt(pageParam, 10);
        if (!Number.isFinite(asInt)) return;
        pageOptions = { ...callerOptions, page: asInt };
      } else {
        return;
      }
    }
  }

  iterateContracts(options: ListContractsOptions = {}): AsyncIterableIterator<Contract> {
    return this.iterate("listContracts", options);
  }

  iterateEntities(options: ListEntitiesOptions = {}): AsyncIterableIterator<Entity> {
    return this.iterate("listEntities", options);
  }

  iterateOpportunities(options: ListOpportunitiesOptions = {}): AsyncIterableIterator<Opportunity | EbuyOpportunityRecord> {
    return this.iterate("listOpportunities", options);
  }

  iterateNotices(options: ListNoticesOptions = {}): AsyncIterableIterator<Notice> {
    return this.iterate("listNotices", options);
  }

  iterateGrants(options: ListGrantsOptions = {}): AsyncIterableIterator<Grant> {
    return this.iterate("listGrants", options);
  }

  iterateForecasts(options: ListForecastsOptions = {}): AsyncIterableIterator<Forecast> {
    return this.iterate("listForecasts", options);
  }

  iterateIdvs(options: ListIdvsOptions = {}): AsyncIterableIterator<IDV> {
    return this.iterate("listIdvs", options);
  }

  iterateVehicles(options: ListVehiclesOptions = {}): AsyncIterableIterator<Vehicle> {
    return this.iterate("listVehicles", options);
  }

  iterateDibbsRfqs(options: ListDibbsRfqsOptions = {}): AsyncIterableIterator<DibbsRfq> {
    return this.iterate("listDibbsRfqs", options);
  }

  iterateDibbsRfps(options: ListDibbsRfpsOptions = {}): AsyncIterableIterator<DibbsRfp> {
    return this.iterate("listDibbsRfps", options);
  }

  iterateDibbsAwards(options: ListDibbsAwardsOptions = {}): AsyncIterableIterator<DibbsAward> {
    return this.iterate("listDibbsAwards", options);
  }

  iterateExclusions(options: ListExclusionsOptions = {}): AsyncIterableIterator<Exclusion> {
    return this.iterate("listExclusions", options);
  }

  iterateSbirTopics(options: ListSbirTopicsOptions = {}): AsyncIterableIterator<SbirTopic> {
    return this.iterate("listSbirTopics", options);
  }

  iterateSbirSolicitations(options: ListSbirSolicitationsOptions = {}): AsyncIterableIterator<SbirSolicitation> {
    return this.iterate("listSbirSolicitations", options);
  }

  iterateSledOpportunities(options: ListSledOpportunitiesOptions = {}): AsyncIterableIterator<SledOpportunity> {
    return this.iterate("listSledOpportunities", options);
  }

  iterateSledForecasts(options: ListSledForecastsOptions = {}): AsyncIterableIterator<SledForecast> {
    return this.iterate("listSledForecasts", options);
  }

  iterateAssistanceGrants(options: ListAssistanceAwardsOptions = {}): AsyncIterableIterator<AssistanceAward> {
    return this.iterate("listAssistanceGrants", options);
  }

  iterateAssistanceLoans(options: ListAssistanceAwardsOptions = {}): AsyncIterableIterator<AssistanceAward> {
    return this.iterate("listAssistanceLoans", options);
  }

  iterateAssistanceDirectPayments(options: ListAssistanceAwardsOptions = {}): AsyncIterableIterator<AssistanceAward> {
    return this.iterate("listAssistanceDirectPayments", options);
  }

  iterateAssistanceOther(options: ListAssistanceAwardsOptions = {}): AsyncIterableIterator<AssistanceAward> {
    return this.iterate("listAssistanceOther", options);
  }

  /** Walk every page of `listAgencies()`, yielding each row. */
  iterateAgencies(options: ListAgenciesOptions = {}): AsyncIterableIterator<Agency> {
    return this.iterate("listAgencies", options);
  }

  /** Walk every page of `listAssistanceListings()`, yielding each row. */
  iterateAssistanceListings(options: ListAssistanceListingsOptions = {}): AsyncIterableIterator<AssistanceListing> {
    return this.iterate("listAssistanceListings", options);
  }

  /** Walk every page of `listBudgetAccounts()`, yielding each row. */
  iterateBudgetAccounts(options: ListBudgetAccountsOptions = {}): AsyncIterableIterator<BudgetAccount> {
    return this.iterate("listBudgetAccounts", options);
  }

  /** Walk every page of `listBusinessTypes()`, yielding each row. */
  iterateBusinessTypes(options: ListOptionsBase = {}): AsyncIterableIterator<BusinessType> {
    return this.iterate("listBusinessTypes", options);
  }

  /** Walk every page of `listContractAppeals()`, yielding each row. */
  iterateContractAppeals(options: ListContractAppealsOptions = {}): AsyncIterableIterator<ContractAppealRecord> {
    return this.iterate("listContractAppeals", options);
  }

  /** @deprecated Use `iterateOrganizations({ level: 1 })`; the departments endpoint is retained only for backward compatibility. */
  iterateDepartments(options: ListDepartmentsOptions = {}): AsyncIterableIterator<Department> {
    return this.iterate("listDepartments", options);
  }

  /** Walk every page of `listEbuyRequests()`, yielding each row. */
  iterateEbuyRequests(options: ListEbuyRequestsOptions = {}): AsyncIterableIterator<EbuyRequestRecord> {
    return this.iterate("listEbuyRequests", options);
  }

  /** Walk every page of `listFederalRegisterDocuments()`, yielding each row. */
  iterateFederalRegisterDocuments(options: ListFederalRegisterDocumentsOptions = {}): AsyncIterableIterator<FederalRegisterDocument> {
    return this.iterate("listFederalRegisterDocuments", options);
  }

  /** Walk every page of `listGsaElibraryContracts()`, yielding each row. */
  iterateGsaElibraryContracts(options: ListGsaElibraryContractsOptions = {}): AsyncIterableIterator<GsaElibraryContract> {
    return this.iterate("listGsaElibraryContracts", options);
  }

  /** Walk every page of `listIdvChildIdvs()`, yielding each row. */
  iterateIdvChildIdvs(options: ListIdvChildIdvsOptions): AsyncIterableIterator<IDV> {
    return this.iterate("listIdvChildIdvs", options);
  }

  /** Walk every page of `listItDashboard()`, yielding each row. */
  iterateItDashboard(options: ListItDashboardOptions = {}): AsyncIterableIterator<ITDashboardInvestment> {
    return this.iterate("listItDashboard", options);
  }

  /** Walk every page of `listMasSins()`, yielding each row. */
  iterateMasSins(options: ListMasSinsOptions = {}): AsyncIterableIterator<MasSin> {
    return this.iterate("listMasSins", options);
  }

  /** Walk every page of `listNaics()`, yielding each row. */
  iterateNaics(options: ListNaicsOptions = {}): AsyncIterableIterator<Naics> {
    return this.iterate("listNaics", options);
  }

  /** Walk every page of `listAwardAnnouncements()`, yielding each row. */
  iterateAwardAnnouncements(options: ListAwardAnnouncementsOptions = {}): AsyncIterableIterator<AwardAnnouncement> {
    return this.iterate("listAwardAnnouncements", options);
  }

  /** Walk every page of `listOffices()`, yielding each row. */
  iterateOffices(options: ListOfficesOptions = {}): AsyncIterableIterator<Office> {
    return this.iterate("listOffices", options);
  }

  /** Walk every page of `listOrganizations()`, yielding each row. */
  iterateOrganizations(options: ListOrganizationsOptions = {}): AsyncIterableIterator<Organization> {
    return this.iterate("listOrganizations", options);
  }

  /** Walk every page of `listOtas()`, yielding each row. */
  iterateOtas(options: ListOtasOptions = {}): AsyncIterableIterator<OTA> {
    return this.iterate("listOtas", options);
  }

  /** Walk every page of `listOtidvs()`, yielding each row. */
  iterateOtidvs(options: ListOtidvsOptions = {}): AsyncIterableIterator<OTIDV> {
    return this.iterate("listOtidvs", options);
  }

  /** Walk every page of `listProtests()`, yielding each row. */
  iterateProtests(options: ListProtestsOptions = {}): AsyncIterableIterator<ProtestRecord> {
    return this.iterate("listProtests", options);
  }

  /** Walk every page of `listPsc()`, yielding each row. */
  iteratePsc(options: ListPscOptions = {}): AsyncIterableIterator<Psc> {
    return this.iterate("listPsc", options);
  }

  /** Walk every page of `listSubawards()`, yielding each row. */
  iterateSubawards(options: ListSubawardsOptions = {}): AsyncIterableIterator<Subaward> {
    return this.iterate("listSubawards", options);
  }

  /** Walk every page of `listWebhookAlerts()`, yielding each row. */
  iterateWebhookAlerts(options: Parameters<TangoClient["listWebhookAlerts"]>[0] = {}): AsyncIterableIterator<WebhookAlert> {
    return this.iterate("listWebhookAlerts", options);
  }

  /** Walk every page of `listWebhookEndpoints()`, yielding each row. */
  iterateWebhookEndpoints(options: Parameters<TangoClient["listWebhookEndpoints"]>[0] = {}): AsyncIterableIterator<WebhookEndpoint> {
    return this.iterate("listWebhookEndpoints", options);
  }

  /** Walk every page of `listAgencyAwardingContracts()`, yielding each row. */
  iterateAgencyAwardingContracts(code: string, options: AgencyContractsOptions = {}): AsyncIterableIterator<Contract> {
    return this.iterate("listAgencyAwardingContracts", code, options);
  }

  /** Walk every page of `listAgencyFundingContracts()`, yielding each row. */
  iterateAgencyFundingContracts(code: string, options: AgencyContractsOptions = {}): AsyncIterableIterator<Contract> {
    return this.iterate("listAgencyFundingContracts", code, options);
  }

  /** Walk every page of `listAssistanceGrantListings()`, yielding each row. */
  iterateAssistanceGrantListings(key: string, options: AssistanceAwardSubresourceOptions = {}): AsyncIterableIterator<AssistanceAwardListing> {
    return this.iterate("listAssistanceGrantListings", key, options);
  }

  /** Walk every page of `listAssistanceGrantTransactions()`, yielding each row. */
  iterateAssistanceGrantTransactions(key: string, options: AssistanceAwardSubresourceOptions = {}): AsyncIterableIterator<AssistanceTransaction> {
    return this.iterate("listAssistanceGrantTransactions", key, options);
  }

  /** Walk every page of `listAssistanceLoanListings()`, yielding each row. */
  iterateAssistanceLoanListings(key: string, options: AssistanceAwardSubresourceOptions = {}): AsyncIterableIterator<AssistanceAwardListing> {
    return this.iterate("listAssistanceLoanListings", key, options);
  }

  /** Walk every page of `listAssistanceLoanTransactions()`, yielding each row. */
  iterateAssistanceLoanTransactions(key: string, options: AssistanceAwardSubresourceOptions = {}): AsyncIterableIterator<AssistanceTransaction> {
    return this.iterate("listAssistanceLoanTransactions", key, options);
  }

  /** Walk every page of `listAssistanceDirectPaymentListings()`, yielding each row. */
  iterateAssistanceDirectPaymentListings(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): AsyncIterableIterator<AssistanceAwardListing> {
    return this.iterate("listAssistanceDirectPaymentListings", key, options);
  }

  /** Walk every page of `listAssistanceDirectPaymentTransactions()`, yielding each row. */
  iterateAssistanceDirectPaymentTransactions(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): AsyncIterableIterator<AssistanceTransaction> {
    return this.iterate("listAssistanceDirectPaymentTransactions", key, options);
  }

  /** Walk every page of `listAssistanceOtherListings()`, yielding each row. */
  iterateAssistanceOtherListings(key: string, options: AssistanceAwardSubresourceOptions = {}): AsyncIterableIterator<AssistanceAwardListing> {
    return this.iterate("listAssistanceOtherListings", key, options);
  }

  /** Walk every page of `listAssistanceOtherTransactions()`, yielding each row. */
  iterateAssistanceOtherTransactions(key: string, options: AssistanceAwardSubresourceOptions = {}): AsyncIterableIterator<AssistanceTransaction> {
    return this.iterate("listAssistanceOtherTransactions", key, options);
  }

  /** Walk every page of `getBudgetAccountQuarters()`, yielding each row. */
  iterateBudgetAccountQuarters(
    id: string | number,
    options: Parameters<TangoClient["getBudgetAccountQuarters"]>[1] = {},
  ): AsyncIterableIterator<BudgetAccountQuarter> {
    return this.iterate("getBudgetAccountQuarters", id, options);
  }

  /** Walk every page of `getBudgetAccountRecipients()`, yielding each row. */
  iterateBudgetAccountRecipients(
    id: string | number,
    options: Parameters<TangoClient["getBudgetAccountRecipients"]>[1] = {},
  ): AsyncIterableIterator<BudgetAccountRecipient> {
    return this.iterate("getBudgetAccountRecipients", id, options);
  }

  /** Walk every page of `getContractSubawards()`, yielding each row. */
  iterateContractSubawards(key: string, options: ListSubawardsOptions = {}): AsyncIterableIterator<Subaward> {
    return this.iterate("getContractSubawards", key, options);
  }

  /** Walk every page of `getContractTransactions()`, yielding each row. */
  iterateContractTransactions(key: string, options: TransactionListOptions = {}): AsyncIterableIterator<AwardTransaction> {
    return this.iterate("getContractTransactions", key, options);
  }

  /** Walk every page of `getEntityBudgetFlows()`, yielding each row. */
  iterateEntityBudgetFlows(uei: string, options: EntityBudgetFlowsOptions = {}): AsyncIterableIterator<EntityBudgetFlow> {
    return this.iterate("getEntityBudgetFlows", uei, options);
  }

  /** Walk every page of `listEntityContracts()`, yielding each row. */
  iterateEntityContracts(uei: string, options: EntitySubresourceOptions = {}): AsyncIterableIterator<Contract> {
    return this.iterate("listEntityContracts", uei, options);
  }

  /** Walk every page of `listEntityIdvs()`, yielding each row. */
  iterateEntityIdvs(uei: string, options: EntitySubresourceOptions = {}): AsyncIterableIterator<IDV> {
    return this.iterate("listEntityIdvs", uei, options);
  }

  /** Walk every page of `listEntityOtas()`, yielding each row. */
  iterateEntityOtas(uei: string, options: EntitySubresourceOptions = {}): AsyncIterableIterator<OTA> {
    return this.iterate("listEntityOtas", uei, options);
  }

  /** Walk every page of `listEntityOtidvs()`, yielding each row. */
  iterateEntityOtidvs(uei: string, options: EntitySubresourceOptions = {}): AsyncIterableIterator<OTIDV> {
    return this.iterate("listEntityOtidvs", uei, options);
  }

  /** Walk every page of `listEntitySubawards()`, yielding each row. */
  iterateEntitySubawards(uei: string, options: EntitySubawardsOptions = {}): AsyncIterableIterator<Subaward> {
    return this.iterate("listEntitySubawards", uei, options);
  }

  /** Walk every page of `listEntityLcats()`, yielding each row. */
  iterateEntityLcats(uei: string, options: EntityLcatsOptions = {}): AsyncIterableIterator<Lcat> {
    return this.iterate("listEntityLcats", uei, options);
  }

  /** Walk every page of `listIdvAwards()`, yielding each row. */
  iterateIdvAwards(key: string, options: Parameters<TangoClient["listIdvAwards"]>[1] = {}): AsyncIterableIterator<Contract> {
    return this.iterate("listIdvAwards", key, options);
  }

  /** Walk every page of `listIdvLcats()`, yielding each row. */
  iterateIdvLcats(key: string, options: EntityLcatsOptions = {}): AsyncIterableIterator<Lcat> {
    return this.iterate("listIdvLcats", key, options);
  }

  /** Walk every page of `listIdvTransactions()`, yielding each row. */
  iterateIdvTransactions(key: string, options: TransactionListOptions = {}): AsyncIterableIterator<AwardTransaction> {
    return this.iterate("listIdvTransactions", key, options);
  }

  /** Walk every page of `listOtidvAwards()`, yielding each row. */
  iterateOtidvAwards(key: string, options: ListOtidvAwardsOptions = {}): AsyncIterableIterator<OTA> {
    return this.iterate("listOtidvAwards", key, options);
  }

  /** Walk every page of `listSledOpportunityRevisions()`, yielding each row. */
  iterateSledOpportunityRevisions(
    opportunityId: string,
    options: ListSledOpportunityRevisionsOptions = {},
  ): AsyncIterableIterator<SledOpportunityRevision> {
    return this.iterate("listSledOpportunityRevisions", opportunityId, options);
  }

  /** Walk every page of `listVehicleAwardees()`, yielding each row. */
  iterateVehicleAwardees(uuid: string, options: Parameters<TangoClient["listVehicleAwardees"]>[1] = {}): AsyncIterableIterator<IDV> {
    return this.iterate("listVehicleAwardees", uuid, options);
  }

  /** Walk every page of `listVehicleOrders()`, yielding each row. */
  iterateVehicleOrders(uuid: string, options: Parameters<TangoClient["listVehicleOrders"]>[1] = {}): AsyncIterableIterator<Contract> {
    return this.iterate("listVehicleOrders", uuid, options);
  }

  /** Walk every page of `listSubgrants()`, yielding each row. */
  iterateSubgrants(options: ListSubgrantsOptions = {}): AsyncIterableIterator<Subgrant> {
    return this.iterate("listSubgrants", options);
  }

  /** Walk every page of `listAssistanceGrantSubgrants()`, yielding each row. */
  iterateAssistanceGrantSubgrants(key: string, options: ListSubgrantsOptions = {}): AsyncIterableIterator<Subgrant> {
    return this.iterate("listAssistanceGrantSubgrants", key, options);
  }

  /** Walk every page of `listAssistanceLoanSubgrants()`, yielding each row. */
  iterateAssistanceLoanSubgrants(key: string, options: ListSubgrantsOptions = {}): AsyncIterableIterator<Subgrant> {
    return this.iterate("listAssistanceLoanSubgrants", key, options);
  }

  /** Walk every page of `listAssistanceDirectPaymentSubgrants()`, yielding each row. */
  iterateAssistanceDirectPaymentSubgrants(key: string, options: ListSubgrantsOptions = {}): AsyncIterableIterator<Subgrant> {
    return this.iterate("listAssistanceDirectPaymentSubgrants", key, options);
  }

  /** Walk every page of `listAssistanceOtherSubgrants()`, yielding each row. */
  iterateAssistanceOtherSubgrants(key: string, options: ListSubgrantsOptions = {}): AsyncIterableIterator<Subgrant> {
    return this.iterate("listAssistanceOtherSubgrants", key, options);
  }

  /** Walk every page of `listEntitySubgrants()`, yielding each row. */
  iterateEntitySubgrants(uei: string, options: ListSubgrantsOptions = {}): AsyncIterableIterator<Subgrant> {
    return this.iterate("listEntitySubgrants", uei, options);
  }

  // ---------------------------------------------------------------------------
  // Lookups
  // ---------------------------------------------------------------------------

  /**
   * Shared list flow: paging, the default limit, the shaping params, the remaining options as filters, and row materialization.
   * A page-numbered route sends `page` (default 1) and a keyset route `cursor`; the other paging key, or a shaping option on an unshaped route, throws rather than being dropped.
   */
  private async _list<T = AnyRecord>(path: string, options: object, route: ListRoute): Promise<PaginatedResponse<T>> {
    const { page, cursor, limit = route.defaultLimit ?? 25, shape, flat = false, flatLists = false, joiner = ".", ...filters } = options as AnyRecord;
    if (route.paging === "cursor" && page !== undefined) {
      throw new TangoValidationError(`${path} is a keyset list: it reads \`cursor\`, not \`page\``);
    }
    if (route.paging === "page" && cursor !== undefined) {
      throw new TangoValidationError(`${path} is a page-numbered list: it reads \`page\`, not \`cursor\``);
    }
    const shaped = route.shaped ?? true;
    if (
      !shaped &&
      [shape, (options as AnyRecord).flat, (options as AnyRecord).flatLists, (options as AnyRecord).joiner].some((v) => v !== undefined)
    ) {
      throw new TangoValidationError(`${path} is not shaped: it reads no \`shape\`, \`flat\`, \`flatLists\`, or \`joiner\``);
    }
    const params: AnyRecord = route.paging === "page" ? { page: page ?? 1, limit } : { limit };
    if (route.paging === "cursor" && cursor) params.cursor = cursor;

    const shapeToUse = shaped ? this.applyShapeParams(params, { shape, flat, flatLists, joiner }, route.defaultShape ?? null) : null;
    const shapeSpec = this.parseShape(shapeToUse, Boolean(flat), Boolean(flatLists));

    for (const [k, v] of Object.entries(filters)) {
      if (v !== undefined && v !== null) params[k] = Array.isArray(v) ? encodeList(k, v, route.lists) : v;
    }

    const data = await this.http.get<AnyRecord>(path, params);
    const rawResults = Array.isArray(data?.results) ? (data.results as AnyRecord[]) : [];
    const results = route.rows
      ? route.rows(shapeSpec, rawResults, Boolean(flat), String(joiner))
      : route.model
        ? this.materializeList(route.model, shapeSpec, rawResults, Boolean(flat), String(joiner))
        : rawResults;
    return { ...buildPaginatedResponse<T>({ ...data, results }), ...route.page?.(data) };
  }

  /** Shared detail flow: the shaping params, any other option as a query param, and materialization through `model` when the route names one. */
  private async _get<T = AnyRecord>(path: string, options: object, route: { model?: string; defaultShape?: string | null } = {}): Promise<T> {
    const { shape, flat = false, flatLists = false, joiner = ".", ...rest } = options as AnyRecord;
    const params: AnyRecord = {};
    const shapeToUse = this.applyShapeParams(params, { shape, flat, flatLists, joiner }, route.defaultShape ?? null);
    for (const [k, v] of Object.entries(rest)) {
      if (v !== undefined && v !== null) params[k] = v;
    }
    const data = await this.http.get<AnyRecord>(path, params);
    if (!route.model) return data as T;
    return this.materializeOne(route.model, this.parseShape(shapeToUse, Boolean(flat), Boolean(flatLists)), data, Boolean(flat), String(joiner)) as T;
  }

  /** Sets a request's shaping params and returns the shape sent; `flat` (with `joiner`) and `flat_lists` go even when no shape does. */
  private applyShapeParams(params: AnyRecord, options: AnyRecord, defaultShape: string | null = null): string | null {
    const { shape, flat, flatLists, joiner } = options;
    const shapeToUse = this.resolveShape(shape as string | null | undefined, defaultShape);
    if (shapeToUse) params.shape = shapeToUse;
    if (flat) {
      params.flat = "true";
      if (joiner) params.joiner = joiner;
    }
    if (flatLists) params.flat_lists = "true";
    return shapeToUse;
  }

  /** List NAICS codes. */
  async listNaics(options: ListNaicsOptions = {}): Promise<PaginatedResponse<Naics>> {
    return this._list("/api/naics/", options, { paging: "page", model: "Naics" });
  }

  /** Get a single NAICS code by its 6-digit code. */
  async getNaics(code: string, options: ShapeOptions = {}): Promise<Naics> {
    if (!code) throw new TangoValidationError("NAICS code is required");
    return this._get(`/api/naics/${encodeURIComponent(code)}/`, options, { model: "Naics" });
  }

  /** List PSC (Product/Service) codes. */
  async listPsc(options: ListPscOptions = {}): Promise<PaginatedResponse<Psc>> {
    return this._list("/api/psc/", options, { paging: "page", model: "PSC" });
  }

  /** Get a single PSC code. */
  async getPsc(code: string, options: ShapeOptions = {}): Promise<Psc> {
    if (!code) throw new TangoValidationError("PSC code is required");
    return this._get(`/api/psc/${encodeURIComponent(code)}/`, options, { model: "PSC" });
  }

  /** List GSA MAS SINs. */
  async listMasSins(options: ListMasSinsOptions = {}): Promise<PaginatedResponse<MasSin>> {
    return this._list("/api/mas_sins/", options, { paging: "page", model: "MasSin" });
  }

  /** Get a single MAS SIN by its identifier. */
  async getMasSin(sin: string, options: ShapeOptions = {}): Promise<MasSin> {
    if (!sin) throw new TangoValidationError("MAS SIN is required");
    return this._get(`/api/mas_sins/${encodeURIComponent(sin)}/`, options, { model: "MasSin" });
  }

  /** List CFDA / Assistance Listings. */
  async listAssistanceListings(options: ListAssistanceListingsOptions = {}): Promise<PaginatedResponse<AssistanceListing>> {
    return this._list("/api/assistance_listings/", options, { paging: "page", model: "AssistanceListing" });
  }

  /** Get a single Assistance Listing by CFDA number. */
  async getAssistanceListing(number: string, options: ShapeOptions = {}): Promise<AssistanceListing> {
    if (!number) throw new TangoValidationError("Assistance listing number is required");
    return this._get(`/api/assistance_listings/${encodeURIComponent(number)}/`, options, { model: "AssistanceListing" });
  }

  /** List organizations (the canonical agency/dept/office hierarchy). */
  async listOrganizations(options: ListOrganizationsOptions = {}): Promise<PaginatedResponse<Organization>> {
    const { type, ...rest } = options;
    return this._list(
      "/api/organizations/",
      { ...rest, type },
      { paging: "page", defaultShape: ShapeConfig.ORGANIZATIONS_MINIMAL, lists: { pipe: ["search"], repeated: ["type"] }, model: "Organization" },
    );
  }

  /**
   * Get a single organization by identifier. The API accepts multiple identifier
   * shapes (CGAC, FPDS, short code, slug, etc.).
   */
  async getOrganization(identifier: string, options: ShapeOptions = {}): Promise<Organization> {
    if (!identifier) throw new TangoValidationError("Organization identifier is required");
    return this._get(`/api/organizations/${encodeURIComponent(identifier)}/`, options, {
      defaultShape: ShapeConfig.ORGANIZATIONS_MINIMAL,
      model: "Organization",
    });
  }

  /** List offices. */
  async listOffices(options: ListOfficesOptions = {}): Promise<PaginatedResponse<Office>> {
    return this._list("/api/offices/", options, { paging: "page", model: "Office", lists: SEARCH_LISTS });
  }

  /** Get a single office by code. */
  async getOffice(code: string, options: ShapeOptions = {}): Promise<Office> {
    if (!code) throw new TangoValidationError("Office code is required");
    return this._get(`/api/offices/${encodeURIComponent(code)}/`, options, { model: "Office" });
  }

  /**
   * List departments.
   *
   * @deprecated Use `listOrganizations({ level: 1 })` instead. The standalone
   * departments endpoint is retained for backward compatibility and will be
   * removed in a future API version. See #1461 (legacy agency tables retirement).
   */
  async listDepartments(options: ListDepartmentsOptions = {}): Promise<PaginatedResponse<Department>> {
    return this._list("/api/departments/", options, { paging: "page", model: "Department" });
  }

  // ---------------------------------------------------------------------------
  // Awards completeness: OTAs, OTIDVs, Subawards, GSA eLibrary, LCATs
  // ---------------------------------------------------------------------------

  /** List OTA (Other Transaction Authority) award actions. */
  async listOtas(options: ListOtasOptions = {}): Promise<PaginatedResponse<OTA>> {
    return this._list("/api/otas/", options, { paging: "cursor", defaultShape: ShapeConfig.OTAS_MINIMAL, lists: OTA_LISTS, model: "OTA" });
  }

  /** Get a single OTA by its key. */
  async getOta(key: string, options: ShapeOptions = {}): Promise<OTA> {
    if (!key) throw new TangoValidationError("OTA key is required");
    return this._get(`/api/otas/${encodeURIComponent(key)}/`, options, { defaultShape: ShapeConfig.OTAS_MINIMAL, model: "OTA" });
  }

  /** List OTIDV (Other Transaction IDV) parents. */
  async listOtidvs(options: ListOtidvsOptions = {}): Promise<PaginatedResponse<OTIDV>> {
    return this._list("/api/otidvs/", options, { paging: "cursor", defaultShape: ShapeConfig.OTIDVS_MINIMAL, lists: OTA_LISTS, model: "OTIDV" });
  }

  /** Get a single OTIDV by its key. */
  async getOtidv(key: string, options: ShapeOptions = {}): Promise<OTIDV> {
    if (!key) throw new TangoValidationError("OTIDV key is required");
    return this._get(`/api/otidvs/${encodeURIComponent(key)}/`, options, { defaultShape: ShapeConfig.OTIDVS_MINIMAL, model: "OTIDV" });
  }

  /** List child awards under an OTIDV. */
  async listOtidvAwards(key: string, options: ListOtidvAwardsOptions = {}): Promise<PaginatedResponse<OTA>> {
    if (!key) throw new TangoValidationError("OTIDV key is required");
    return this._list(`/api/otidvs/${encodeURIComponent(key)}/awards/`, options, {
      paging: "cursor",
      defaultShape: ShapeConfig.CONTRACTS_MINIMAL,
      lists: OTA_LISTS,
      model: "OTA",
    });
  }

  /** List subawards (FSRS / USAspending-derived). */
  async listSubawards(options: ListSubawardsOptions = {}): Promise<PaginatedResponse<Subaward>> {
    return this._list("/api/subawards/", options, {
      paging: "page",
      defaultShape: ShapeConfig.SUBAWARDS_MINIMAL,
      lists: SUBAWARD_LISTS,
      model: "Subaward",
    });
  }

  /** Get a single subaward by its key (`/api/subawards/{key}/`). */
  async getSubaward(key: string, options: ShapeOptions = {}): Promise<Subaward> {
    if (!key) throw new TangoValidationError("Subaward key is required");
    return this._get(`/api/subawards/${encodeURIComponent(key)}/`, options, { defaultShape: ShapeConfig.SUBAWARDS_MINIMAL, model: "Subaward" });
  }

  // ---------------------------------------------------------------------------
  // Subgrants (subawards under federal grants and cooperative agreements)
  // ---------------------------------------------------------------------------

  /** List subgrants (`/api/assistance/subgrants/`). Defaults to `ShapeConfig.SUBGRANTS_MINIMAL`; retired reports are hidden unless `include_retired` is `true`. */
  async listSubgrants(options: ListSubgrantsOptions = {}): Promise<PaginatedResponse<Subgrant>> {
    return this._list("/api/assistance/subgrants/", options, {
      paging: "page",
      defaultShape: ShapeConfig.SUBGRANTS_MINIMAL,
      lists: SUBGRANT_LISTS,
      model: "Subgrant",
    });
  }

  /** Get a single subgrant by its report UUID (`/api/assistance/subgrants/{key}/`). Answers retired reports too. */
  async getSubgrant(key: string, options: ShapeOptions = {}): Promise<Subgrant> {
    if (!key) throw new TangoValidationError("Subgrant key is required");
    return this._get(`/api/assistance/subgrants/${encodeURIComponent(key)}/`, options, {
      defaultShape: ShapeConfig.SUBGRANTS_MINIMAL,
      model: "Subgrant",
    });
  }

  /** List the subgrants reported under a grant award (`/api/assistance/grants/{key}/subgrants/`). A retired award key still resolves. */
  async listAssistanceGrantSubgrants(key: string, options: ListSubgrantsOptions = {}): Promise<PaginatedResponse<Subgrant>> {
    return this._assistanceAwardSubgrants("grants", key, options);
  }

  /** List the subgrants reported under a loan award (`/api/assistance/loans/{key}/subgrants/`). */
  async listAssistanceLoanSubgrants(key: string, options: ListSubgrantsOptions = {}): Promise<PaginatedResponse<Subgrant>> {
    return this._assistanceAwardSubgrants("loans", key, options);
  }

  /** List the subgrants reported under a direct-payment award (`/api/assistance/direct_payments/{key}/subgrants/`). */
  async listAssistanceDirectPaymentSubgrants(key: string, options: ListSubgrantsOptions = {}): Promise<PaginatedResponse<Subgrant>> {
    return this._assistanceAwardSubgrants("direct_payments", key, options);
  }

  /** List the subgrants reported under an other-assistance award (`/api/assistance/other/{key}/subgrants/`). */
  async listAssistanceOtherSubgrants(key: string, options: ListSubgrantsOptions = {}): Promise<PaginatedResponse<Subgrant>> {
    return this._assistanceAwardSubgrants("other", key, options);
  }

  /** List the subgrants an entity received, by the subgrantee's UEI (`/api/entities/{uei}/subgrants/`). */
  async listEntitySubgrants(uei: string, options: ListSubgrantsOptions = {}): Promise<PaginatedResponse<Subgrant>> {
    if (!uei) throw new TangoValidationError("UEI is required");
    return this._list(`/api/entities/${encodeURIComponent(uei)}/subgrants/`, options, {
      paging: "page",
      defaultShape: ShapeConfig.SUBGRANTS_MINIMAL,
      lists: SUBGRANT_LISTS,
      model: "Subgrant",
    });
  }

  private async _assistanceAwardSubgrants(
    group: AssistanceAwardGroup,
    key: string,
    options: ListSubgrantsOptions,
  ): Promise<PaginatedResponse<Subgrant>> {
    if (!key) throw new TangoValidationError("Assistance award key is required");
    return this._list(`/api/assistance/${group}/${encodeURIComponent(key)}/subgrants/`, options, {
      paging: "page",
      defaultShape: ShapeConfig.SUBGRANTS_MINIMAL,
      lists: SUBGRANT_LISTS,
      model: "Subgrant",
    });
  }

  /** List GSA eLibrary contracts. Returns only active contracts unless `active` or `delisted` is passed. */
  async listGsaElibraryContracts(options: ListGsaElibraryContractsOptions = {}): Promise<PaginatedResponse<GsaElibraryContract>> {
    return this._list("/api/gsa_elibrary_contracts/", options, {
      paging: "page",
      defaultShape: ShapeConfig.GSA_ELIBRARY_CONTRACTS_MINIMAL,
      lists: { pipe: ["uei", "sin", "search"], comma: ["ordering"] },
      model: "GsaElibraryContract",
    });
  }

  /** Get a single GSA eLibrary contract by uuid (`/api/gsa_elibrary_contracts/{uuid}/`), whatever its status. */
  async getGsaElibraryContract(
    uuid: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<GsaElibraryContract> {
    if (!uuid) throw new TangoValidationError("GSA eLibrary contract uuid is required");
    return this._get(`/api/gsa_elibrary_contracts/${encodeURIComponent(uuid)}/`, options, {
      model: "GsaElibraryContract",
      defaultShape: ShapeConfig.GSA_ELIBRARY_CONTRACTS_MINIMAL,
    });
  }

  /**
   * List Labor Categories (LCATs) for an entity or IDV.
   *
   * LCATs live under owner resources in the API. Pass either:
   *   - `{ uei: "..." }` to fetch labor categories for an entity, or
   *   - `{ idvKey: "..." }` to fetch labor categories for an IDV.
   *
   * @example
   *   await client.listLcats({ uei: "ABCDEF123456" });
   *   await client.listLcats({ idvKey: "GS-00F-XXXX" });
   */
  async listLcats(options: ListLcatsOptions & { uei?: string; idvKey?: string }): Promise<PaginatedResponse<Lcat>> {
    const { uei, idvKey, ...rest } = options ?? {};
    if (!uei && !idvKey) {
      throw new TangoValidationError("listLcats requires either { uei } or { idvKey }");
    }
    const path = uei ? `/api/entities/${encodeURIComponent(uei)}/lcats/` : `/api/idvs/${encodeURIComponent(idvKey as string)}/lcats/`;
    return this._list(path, rest, { paging: "page", model: "Lcat" });
  }

  // ---------------------------------------------------------------------------
  // Budget (federal account x fiscal year rollups)
  // ---------------------------------------------------------------------------

  /** List budget accounts (`/api/budget/accounts/`). One row per federal account x fiscal year. */
  async listBudgetAccounts(options: ListBudgetAccountsOptions = {}): Promise<PaginatedResponse<BudgetAccount>> {
    const { fiscal_year_gte, fiscal_year_lte, account_title, ...rest } = options;
    const params: AnyRecord = { ...rest };
    // Legacy aliases predate the explicit dunder surface; the API only understands the dunder forms.
    if (fiscal_year_gte !== undefined && params.fiscal_year__gte === undefined) params.fiscal_year__gte = fiscal_year_gte;
    if (fiscal_year_lte !== undefined && params.fiscal_year__lte === undefined) params.fiscal_year__lte = fiscal_year_lte;
    if (account_title !== undefined && params.account_title__icontains === undefined) params.account_title__icontains = account_title;
    return this._list("/api/budget/accounts/", params, {
      paging: "page",
      defaultShape: ShapeConfig.BUDGET_ACCOUNTS_MINIMAL,
      lists: BUDGET_ACCOUNT_LISTS,
      model: "BudgetAccount",
    });
  }

  /** Get a single budget account by id (`/api/budget/accounts/{id}/`). */
  async getBudgetAccount(id: string | number, options: ShapeOptions = {}): Promise<BudgetAccount> {
    if (id === undefined || id === null || id === "") {
      throw new TangoValidationError("Budget account id is required");
    }
    return this._get(`/api/budget/accounts/${encodeURIComponent(String(id))}/`, options, {
      defaultShape: ShapeConfig.BUDGET_ACCOUNTS_MINIMAL,
      model: "BudgetAccount",
    });
  }

  /**
   * Get quarterly TAS-grain obligation / outlay flow for a budget account
   * (`/api/budget/accounts/{id}/quarters/`). FY21+ only.
   *
   * `tas` narrows to a single Treasury Account Symbol.
   */
  async getBudgetAccountQuarters(
    id: string | number,
    options: { tas?: string; page?: number; limit?: number } = {},
  ): Promise<BudgetAccountPage<BudgetAccountQuarter>> {
    if (id === undefined || id === null || id === "") {
      throw new TangoValidationError("Budget account id is required");
    }
    return this._list(`/api/budget/accounts/${encodeURIComponent(String(id))}/quarters/`, options, {
      paging: "page",
      shaped: false,
      model: "BudgetAccountQuarter",
      page: budgetAccountPage,
    }) as Promise<BudgetAccountPage<BudgetAccountQuarter>>;
  }

  /**
   * Get funding-office x recipient contract-flow detail for a budget account
   * (`/api/budget/accounts/{id}/recipients/`).
   *
   * `funding_organization_id` narrows to a single funding office (Organization UUID).
   */
  async getBudgetAccountRecipients(
    id: string | number,
    options: { funding_organization_id?: string; page?: number; limit?: number } = {},
  ): Promise<BudgetAccountPage<BudgetAccountRecipient>> {
    if (id === undefined || id === null || id === "") {
      throw new TangoValidationError("Budget account id is required");
    }
    return this._list(`/api/budget/accounts/${encodeURIComponent(String(id))}/recipients/`, options, {
      paging: "page",
      shaped: false,
      model: "BudgetAccountRecipient",
      page: budgetAccountPage,
    }) as Promise<BudgetAccountPage<BudgetAccountRecipient>>;
  }

  // ---------------------------------------------------------------------------
  // DLA DIBBS (RFQs, RFPs, awards)
  // ---------------------------------------------------------------------------

  /**
   * List DLA DIBBS request-for-quote solicitations (`/api/dibbs/rfqs/`).
   *
   * `is_open` is derived at query time from `return_by_date`, so filter with the `open` option rather than shaping on `is_open`.
   */
  async listDibbsRfqs(options: ListDibbsRfqsOptions = {}): Promise<PaginatedResponse<DibbsRfq>> {
    return this._list("/api/dibbs/rfqs/", options, {
      paging: "page",
      model: "DibbsRfq",
      defaultShape: ShapeConfig.DIBBS_RFQS_MINIMAL,
      lists: DIBBS_RFQ_LISTS,
    });
  }

  /** Get a single DIBBS RFQ by uuid (`/api/dibbs/rfqs/{uuid}/`). */
  async getDibbsRfq(uuid: string, options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {}): Promise<DibbsRfq> {
    if (!uuid) throw new TangoValidationError("DIBBS RFQ uuid is required");
    return this._get(`/api/dibbs/rfqs/${encodeURIComponent(uuid)}/`, options, { model: "DibbsRfq", defaultShape: ShapeConfig.DIBBS_RFQS_MINIMAL });
  }

  /**
   * List DLA DIBBS request-for-proposal solicitations (`/api/dibbs/rfps/`).
   *
   * `is_open` is derived at query time from `closes_date`, so filter with the `open` option rather than shaping on `is_open`.
   */
  async listDibbsRfps(options: ListDibbsRfpsOptions = {}): Promise<PaginatedResponse<DibbsRfp>> {
    return this._list("/api/dibbs/rfps/", options, {
      paging: "page",
      model: "DibbsRfp",
      defaultShape: ShapeConfig.DIBBS_RFPS_MINIMAL,
      lists: DIBBS_RFP_LISTS,
    });
  }

  /** Get a single DIBBS RFP by uuid (`/api/dibbs/rfps/{uuid}/`). */
  async getDibbsRfp(uuid: string, options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {}): Promise<DibbsRfp> {
    if (!uuid) throw new TangoValidationError("DIBBS RFP uuid is required");
    return this._get(`/api/dibbs/rfps/${encodeURIComponent(uuid)}/`, options, { model: "DibbsRfp", defaultShape: ShapeConfig.DIBBS_RFPS_MINIMAL });
  }

  /**
   * List DLA DIBBS awards (`/api/dibbs/awards/`).
   *
   * WARNING: `total_contract_price` is the *order* total repeated on every line item of the award.
   * Never sum it across rows — doing so multiplies the value by the line-item count.
   * Deduplicate on `award_number` + `delivery_order_number` first.
   */
  async listDibbsAwards(options: ListDibbsAwardsOptions = {}): Promise<PaginatedResponse<DibbsAward>> {
    return this._list("/api/dibbs/awards/", options, {
      paging: "page",
      model: "DibbsAward",
      defaultShape: ShapeConfig.DIBBS_AWARDS_MINIMAL,
      lists: DIBBS_AWARD_LISTS,
    });
  }

  /** Get a single DIBBS award by uuid (`/api/dibbs/awards/{uuid}/`). */
  async getDibbsAward(
    uuid: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<DibbsAward> {
    if (!uuid) throw new TangoValidationError("DIBBS award uuid is required");
    return this._get(`/api/dibbs/awards/${encodeURIComponent(uuid)}/`, options, {
      model: "DibbsAward",
      defaultShape: ShapeConfig.DIBBS_AWARDS_MINIMAL,
    });
  }

  // ---------------------------------------------------------------------------
  // Exclusions (SAM.gov debarments)
  // ---------------------------------------------------------------------------

  /**
   * List SAM.gov exclusion (debarment) records (`/api/exclusions/`).
   *
   * `is_currently_excluded` is derived at query time from the activate/termination dates, so filter with the `active` option rather than shaping on `is_currently_excluded`.
   */
  async listExclusions(options: ListExclusionsOptions = {}): Promise<PaginatedResponse<Exclusion>> {
    return this._list("/api/exclusions/", options, {
      paging: "page",
      model: "Exclusion",
      defaultShape: ShapeConfig.EXCLUSIONS_MINIMAL,
      lists: EXCLUSION_LISTS,
    });
  }

  /** Get a single exclusion by its deterministic exclusion_key (`/api/exclusions/{exclusion_key}/`). */
  async getExclusion(
    exclusionKey: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<Exclusion> {
    if (!exclusionKey) throw new TangoValidationError("exclusion_key is required");
    return this._get(`/api/exclusions/${encodeURIComponent(exclusionKey)}/`, options, {
      model: "Exclusion",
      defaultShape: ShapeConfig.EXCLUSIONS_MINIMAL,
    });
  }

  // ---------------------------------------------------------------------------
  // SBIR/STTR (topics, DoD DSIP solicitations)
  // ---------------------------------------------------------------------------

  /** List SBIR/STTR topics (`/api/sbir/topics/`). */
  async listSbirTopics(options: ListSbirTopicsOptions = {}): Promise<PaginatedResponse<SbirTopic>> {
    return this._list("/api/sbir/topics/", options, {
      paging: "page",
      model: "SbirTopic",
      defaultShape: ShapeConfig.SBIR_TOPICS_MINIMAL,
      lists: { pipe: ["agency"], comma: ["ordering"] },
    });
  }

  /** Get a single SBIR/STTR topic by topic_id (`/api/sbir/topics/{topic_id}/`). */
  async getSbirTopic(
    topicId: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<SbirTopic> {
    if (!topicId) throw new TangoValidationError("topic_id is required");
    return this._get(`/api/sbir/topics/${encodeURIComponent(topicId)}/`, options, {
      model: "SbirTopic",
      defaultShape: ShapeConfig.SBIR_TOPICS_MINIMAL,
    });
  }

  /** List DoD DSIP SBIR/STTR solicitations (`/api/sbir/solicitations/`). */
  async listSbirSolicitations(options: ListSbirSolicitationsOptions = {}): Promise<PaginatedResponse<SbirSolicitation>> {
    return this._list("/api/sbir/solicitations/", options, {
      paging: "page",
      model: "SbirSolicitation",
      defaultShape: ShapeConfig.SBIR_SOLICITATIONS_MINIMAL,
      lists: ORDERING,
    });
  }

  /** Get a single DoD DSIP SBIR/STTR solicitation by solicitation_id (`/api/sbir/solicitations/{solicitation_id}/`). */
  async getSbirSolicitation(
    solicitationId: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<SbirSolicitation> {
    if (!solicitationId) throw new TangoValidationError("solicitation_id is required");
    return this._get(`/api/sbir/solicitations/${encodeURIComponent(solicitationId)}/`, options, {
      model: "SbirSolicitation",
      defaultShape: ShapeConfig.SBIR_SOLICITATIONS_MINIMAL,
    });
  }

  // ---------------------------------------------------------------------------
  // State, local and education (SLED) procurement
  // ---------------------------------------------------------------------------

  /**
   * List state, local and education solicitations (`/api/sled/opportunities/`).
   *
   * Beta. Coverage is partial and grows one jurisdiction at a time, so a thin per-state result is at least as likely to be a portal Tango does not read as a quiet market — call `getSledCoverage()` before treating a per-state count as market size.
   *
   * Passing neither `status` nor `active` returns open solicitations only; that default is the API's, and this method deliberately does not synthesize one, since doing so would make `active: false` unreachable.
   */
  async listSledOpportunities(options: ListSledOpportunitiesOptions = {}): Promise<PaginatedResponse<SledOpportunity>> {
    const { verbose, shape } = options;
    // The API reads `verbose` only when no shape is sent, so a verbose call sends no default shape and can't take one.
    if (verbose && shape)
      throw new TangoValidationError("listSledOpportunities: `verbose` applies only when no `shape` is sent; pass one or the other");
    return this._list("/api/sled/opportunities/", options, {
      paging: "page",
      model: "SledOpportunity",
      defaultShape: verbose ? null : ShapeConfig.SLED_OPPORTUNITIES_MINIMAL,
      lists: SLED_OPPORTUNITY_LISTS,
    });
  }

  /**
   * Get a single SLED solicitation by `opportunity_id` (`/api/sled/opportunities/{opportunity_id}/`).
   *
   * The open-only default applies to the list endpoint, not here — a closed solicitation still resolves on its own URL.
   */
  async getSledOpportunity(
    opportunityId: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<SledOpportunity> {
    if (!opportunityId) throw new TangoValidationError("opportunity_id is required");
    return this._get(`/api/sled/opportunities/${encodeURIComponent(opportunityId)}/`, options, {
      model: "SledOpportunity",
      defaultShape: ShapeConfig.SLED_OPPORTUNITIES_COMPREHENSIVE,
    });
  }

  /**
   * List one solicitation's observed revision history (`/api/sled/opportunities/{opportunity_id}/revisions/`).
   *
   * `observed_at` is the scrape that saw the change, not the date the agency made it: no state portal emits amendment notices, so resolution is that state's crawl cadence and history starts when Tango began reading the jurisdiction.
   *
   * Unlike the `revisions(*)` expand, this route serves `enrichment` rows — Tango's own detail fetch filling in coverage rather than an agency amendment. Pass `kind: "enrichment"` for only those.
   *
   * The route is not shaped; each row carries `observed_at` (parsed to a `Date`), `sequence`, `kind`, `changed_fields`, `changes` (Small plan and above), and `source_declared`.
   */
  async listSledOpportunityRevisions(
    opportunityId: string,
    options: ListSledOpportunityRevisionsOptions = {},
  ): Promise<PaginatedResponse<SledOpportunityRevision>> {
    if (!opportunityId) throw new TangoValidationError("opportunity_id is required");
    return this._list(`/api/sled/opportunities/${encodeURIComponent(opportunityId)}/revisions/`, options, {
      paging: "page",
      shaped: false,
      lists: { pipe: ["kind"] },
      model: "SledOpportunityRevision",
    });
  }

  /**
   * Get the per-state SLED coverage rollup (`/api/sled/opportunities/coverage/`).
   *
   * Corpus totals plus one row per jurisdiction — the total, the count in each of the five statuses, the jurisdiction levels present, and when a solicitation there last changed. It answers one question: whether a thin result for a state is a thin market or a portal Tango does not read.
   *
   * Every state row carries all five status buckets whether or not they have rows, so a total and two buckets never invite subtraction. Takes no parameters and is neither shaped nor paginated.
   */
  async getSledCoverage(): Promise<SledCoverage> {
    return this._get<SledCoverage>("/api/sled/opportunities/coverage/", {}, { model: "SledCoverage" });
  }

  /**
   * List planned state procurements (`/api/sled/forecasts/`).
   *
   * Forecasts carry no liveness at all — there is no deadline to have passed, so there is no `status` option and no open-only default. Currency is the caller's call from `estimated_advertisement_date`, which is the START of the published quarter rather than a posting date.
   */
  async listSledForecasts(options: ListSledForecastsOptions = {}): Promise<PaginatedResponse<SledForecast>> {
    return this._list("/api/sled/forecasts/", options, {
      paging: "page",
      model: "SledForecast",
      defaultShape: ShapeConfig.SLED_FORECASTS_MINIMAL,
      lists: {
        pipe: ["state", "agency", "procurement_category", "procurement_method", "contract_number", "incumbent_name", "search"],
        comma: ["ordering"],
      },
    });
  }

  /** Get a single SLED forecast by `forecast_id` (`/api/sled/forecasts/{forecast_id}/`). */
  async getSledForecast(
    forecastId: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<SledForecast> {
    if (!forecastId) throw new TangoValidationError("forecast_id is required");
    return this._get(`/api/sled/forecasts/${encodeURIComponent(forecastId)}/`, options, {
      model: "SledForecast",
      defaultShape: ShapeConfig.SLED_FORECASTS_COMPREHENSIVE,
    });
  }

  // ---------------------------------------------------------------------------
  // Protests + IT Dashboard + Metrics
  // ---------------------------------------------------------------------------

  /** List bid protests from GAO, the Court of Federal Claims (COFC) and SBA OHA. */
  async listProtests(options: ListProtestsOptions = {}): Promise<PaginatedResponse<ProtestRecord>> {
    return this._list("/api/protests/", options, {
      paging: "page",
      defaultShape: ShapeConfig.PROTESTS_MINIMAL,
      model: "Protest",
      lists: { pipe: ["source_system", "outcome", "case_type", "agency", "case_number", "solicitation_number", "protester", "search"] },
    });
  }

  /**
   * Get a single protest case by its `case_id` UUID (`/api/protests/{case_id}/`).
   *
   * The route accepts only the UUID. A case number such as `B-423456` or `26-1391` is not an id — find the case with `listProtests({ case_number })` and use its `case_id`.
   */
  async getProtest(caseId: string, options: ShapeOptions = {}): Promise<ProtestRecord> {
    if (!caseId) throw new TangoValidationError("Protest case_id is required");
    return this._get(`/api/protests/${encodeURIComponent(caseId)}/`, options, { defaultShape: ShapeConfig.PROTESTS_MINIMAL, model: "Protest" });
  }

  /**
   * List boards-of-contract-appeals decisions (`/api/contract_appeals/`).
   *
   * These are Contract Disputes Act appeals decided by the CBCA (civilian) and the ASBCA (defense) — a dispute under an existing contract, not a challenge to an award. Bid protests are `listProtests()`.
   *
   * Without a `shape` the API returns a core subset of the decision, so shape explicitly for the rest. `decision_text` is Enterprise-only and its key is absent, not null, below that tier.
   */
  async listContractAppeals(options: ListContractAppealsOptions = {}): Promise<PaginatedResponse<ContractAppealRecord>> {
    return this._list("/api/contract_appeals/", options, {
      paging: "page",
      defaultShape: ShapeConfig.CONTRACT_APPEALS_MINIMAL,
      lists: { pipe: ["board", "docket", "appellant", "judge", "decision_type"], comma: ["ordering"] },
      model: "ContractAppeal",
    });
  }

  /** Get a single contract-appeal decision by uuid (`/api/contract_appeals/{uuid}/`). */
  async getContractAppeal(
    uuid: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<ContractAppealRecord> {
    if (!uuid) throw new TangoValidationError("Contract appeal uuid is required");
    return this._get(`/api/contract_appeals/${encodeURIComponent(uuid)}/`, options, {
      defaultShape: ShapeConfig.CONTRACT_APPEALS_COMPREHENSIVE,
      model: "ContractAppeal",
    });
  }

  /**
   * List Federal Register documents (`/api/federal_register/`).
   *
   * Rules, proposed rules, notices and presidential documents published in the Federal Register since 1994.
   *
   * `document_number` is not unique on its own: the Federal Register reused some numbers before 2016, so `document_number` can match more than one document.
   */
  async listFederalRegisterDocuments(options: ListFederalRegisterDocumentsOptions = {}): Promise<PaginatedResponse<FederalRegisterDocument>> {
    return this._list("/api/federal_register/", options, {
      paging: "page",
      model: "FederalRegisterDocument",
      defaultShape: ShapeConfig.FEDERAL_REGISTER_MINIMAL,
      lists: { pipe: ["document_number", "type", "agency", "fr_agency", "rin"], comma: ["ordering"] },
    });
  }

  /**
   * Get a single Federal Register document by uuid (`/api/federal_register/{uuid}/`).
   *
   * The route takes the document's `uuid`, not its `document_number`, which is not unique on its own. To look a document up by number, use `listFederalRegisterDocuments({ document_number })`.
   *
   * Name `full_text` in `shape` to get the document's plain text. It can run to several MB, so the default shape leaves it out.
   */
  async getFederalRegisterDocument(
    uuid: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<FederalRegisterDocument> {
    if (!uuid) throw new TangoValidationError("Federal Register document uuid is required");
    return this._get(`/api/federal_register/${encodeURIComponent(uuid)}/`, options, {
      model: "FederalRegisterDocument",
      defaultShape: ShapeConfig.FEDERAL_REGISTER_COMPREHENSIVE,
    });
  }

  // ---------------------------------------------------------------------------
  // Financial-assistance awards (`/api/assistance/{group}/`)
  //
  // Four groups by GSDM assistance type, one shape, one filter set. The lists
  // are cursor-paginated; the `/transactions/` and `/listings/` sub-routes are
  // page-numbered.
  // ---------------------------------------------------------------------------

  /**
   * List grant and cooperative-agreement awards (`/api/assistance/grants/`; assistance types `F001`, `F002`). Requires Tango API 5.12.0.
   *
   * These are awards an agency has already obligated, from USAspending. Grant opportunities you can apply for are `listGrants()`; an award's `funding_opportunity_number` names the opportunity it was made under.
   */
  async listAssistanceGrants(options: ListAssistanceAwardsOptions = {}): Promise<PaginatedResponse<AssistanceAward>> {
    return this._assistanceAwardList("grants", options);
  }

  /** Get a grant or cooperative-agreement award by `key` (`/api/assistance/grants/{key}/`). A retired key resolves to the award that carries it now. */
  async getAssistanceGrant(
    key: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<AssistanceAward> {
    return this._assistanceAwardGet("grants", key, options);
  }

  /** List a grant award's transactions, latest first (`/api/assistance/grants/{key}/transactions/`). */
  async listAssistanceGrantTransactions(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): Promise<PaginatedResponse<AssistanceTransaction>> {
    return this._assistanceAwardSubresource("grants", key, "transactions", options);
  }

  /** List a grant award's money by assistance listing, primary listing first (`/api/assistance/grants/{key}/listings/`). */
  async listAssistanceGrantListings(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): Promise<PaginatedResponse<AssistanceAwardListing>> {
    return this._assistanceAwardSubresource("grants", key, "listings", options);
  }

  /**
   * List loan awards (`/api/assistance/loans/`; direct loans and loan guarantees, `F003`, `F004`). Requires Tango API 5.12.0.
   *
   * On a loan, `pragmatic_obligations` is the subsidy cost, the figure comparable with the other groups; `face_value_of_loan` is the loan's face value.
   */
  async listAssistanceLoans(options: ListAssistanceAwardsOptions = {}): Promise<PaginatedResponse<AssistanceAward>> {
    return this._assistanceAwardList("loans", options);
  }

  /** Get a loan award by `key` (`/api/assistance/loans/{key}/`). A retired key resolves to the award that carries it now. */
  async getAssistanceLoan(
    key: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<AssistanceAward> {
    return this._assistanceAwardGet("loans", key, options);
  }

  /** List a loan award's transactions, latest first (`/api/assistance/loans/{key}/transactions/`). */
  async listAssistanceLoanTransactions(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): Promise<PaginatedResponse<AssistanceTransaction>> {
    return this._assistanceAwardSubresource("loans", key, "transactions", options);
  }

  /** List a loan award's money by assistance listing, primary listing first (`/api/assistance/loans/{key}/listings/`). */
  async listAssistanceLoanListings(key: string, options: AssistanceAwardSubresourceOptions = {}): Promise<PaginatedResponse<AssistanceAwardListing>> {
    return this._assistanceAwardSubresource("loans", key, "listings", options);
  }

  /** List direct-payment awards (`/api/assistance/direct_payments/`; direct payments for specified or unrestricted use, `F006`, `F007`). Requires Tango API 5.12.0. */
  async listAssistanceDirectPayments(options: ListAssistanceAwardsOptions = {}): Promise<PaginatedResponse<AssistanceAward>> {
    return this._assistanceAwardList("direct_payments", options);
  }

  /** Get a direct-payment award by `key` (`/api/assistance/direct_payments/{key}/`). A retired key resolves to the award that carries it now. */
  async getAssistanceDirectPayment(
    key: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<AssistanceAward> {
    return this._assistanceAwardGet("direct_payments", key, options);
  }

  /** List a direct-payment award's transactions, latest first (`/api/assistance/direct_payments/{key}/transactions/`). */
  async listAssistanceDirectPaymentTransactions(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): Promise<PaginatedResponse<AssistanceTransaction>> {
    return this._assistanceAwardSubresource("direct_payments", key, "transactions", options);
  }

  /** List a direct-payment award's money by assistance listing, primary listing first (`/api/assistance/direct_payments/{key}/listings/`). */
  async listAssistanceDirectPaymentListings(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): Promise<PaginatedResponse<AssistanceAwardListing>> {
    return this._assistanceAwardSubresource("direct_payments", key, "listings", options);
  }

  /** List other assistance awards (`/api/assistance/other/`; insurance, asset forfeiture, property sales and other financial assistance, `F005`, `F008`-`F010`). Requires Tango API 5.12.0. */
  async listAssistanceOther(options: ListAssistanceAwardsOptions = {}): Promise<PaginatedResponse<AssistanceAward>> {
    return this._assistanceAwardList("other", options);
  }

  /** Get an other-assistance award by `key` (`/api/assistance/other/{key}/`). A retired key resolves to the award that carries it now. */
  async getAssistanceOther(
    key: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<AssistanceAward> {
    return this._assistanceAwardGet("other", key, options);
  }

  /** List an other-assistance award's transactions, latest first (`/api/assistance/other/{key}/transactions/`). */
  async listAssistanceOtherTransactions(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): Promise<PaginatedResponse<AssistanceTransaction>> {
    return this._assistanceAwardSubresource("other", key, "transactions", options);
  }

  /** List an other-assistance award's money by assistance listing, primary listing first (`/api/assistance/other/{key}/listings/`). */
  async listAssistanceOtherListings(
    key: string,
    options: AssistanceAwardSubresourceOptions = {},
  ): Promise<PaginatedResponse<AssistanceAwardListing>> {
    return this._assistanceAwardSubresource("other", key, "listings", options);
  }

  /** Cursor-paginated shaped list shared by the four groups. `page` is dropped: the lists are keyset-only. */
  private async _assistanceAwardList(group: AssistanceAwardGroup, options: ListAssistanceAwardsOptions): Promise<PaginatedResponse<AssistanceAward>> {
    return this._list(`/api/assistance/${group}/`, options, {
      paging: "cursor",
      model: "AssistanceAward",
      defaultShape: ShapeConfig.ASSISTANCE_AWARDS_MINIMAL,
      lists: ASSISTANCE_AWARD_LISTS,
    });
  }

  private async _assistanceAwardGet(group: AssistanceAwardGroup, key: string, options: ShapeOptions): Promise<AssistanceAward> {
    if (!key) throw new TangoValidationError("Assistance award key is required");
    return this._get(`/api/assistance/${group}/${encodeURIComponent(key)}/`, options, {
      model: "AssistanceAward",
      defaultShape: ShapeConfig.ASSISTANCE_AWARDS_MINIMAL,
    });
  }

  private async _assistanceAwardSubresource<T>(
    group: AssistanceAwardGroup,
    key: string,
    segment: "transactions" | "listings",
    options: AssistanceAwardSubresourceOptions,
  ): Promise<PaginatedResponse<T>> {
    if (!key) throw new TangoValidationError("Assistance award key is required");
    return this._list(`/api/assistance/${group}/${encodeURIComponent(key)}/${segment}/`, options, {
      paging: "page",
      shaped: false,
      model: segment === "transactions" ? "AssistanceTransaction" : "AssistanceAwardListing",
      defaultLimit: segment === "transactions" ? 100 : 10,
    });
  }

  /**
   * List award announcements (`/api/news/award_announcements/`). Available at every tier.
   *
   * `official_release` rows are the awards of $7.5 million or more that the Department of War publishes in its daily contracts release, with the text as published.
   * `makegov_generated` rows cover new civilian IDVs of $25 million or more and every new OTA and OT IDV; they are written by MakeGov from FPDS data with a language model and are not government text.
   *
   * A generated announcement is dropped when an official release covers the same award. Announcements DoD later withdrew are hidden unless `include_withdrawn` is `true`.
   */
  async listAwardAnnouncements(options: ListAwardAnnouncementsOptions = {}): Promise<PaginatedResponse<AwardAnnouncement>> {
    return this._list("/api/news/award_announcements/", options, {
      paging: "page",
      model: "AwardAnnouncement",
      defaultShape: ShapeConfig.AWARD_ANNOUNCEMENTS_MINIMAL,
      lists: { pipe: ["agency", "component", "piid", "action_type", "announcement_type"], comma: ["ordering"] },
    });
  }

  /**
   * Get a single award announcement by uuid (`/api/news/award_announcements/{uuid}/`).
   *
   * A withdrawn announcement stays retrievable here. Check `source` before quoting `text`: `makegov_generated` rows are written by MakeGov from FPDS data with a language model and are not government text.
   */
  async getAwardAnnouncement(
    uuid: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<AwardAnnouncement> {
    if (!uuid) throw new TangoValidationError("Award announcement uuid is required");
    return this._get(`/api/news/award_announcements/${encodeURIComponent(uuid)}/`, options, {
      model: "AwardAnnouncement",
      defaultShape: ShapeConfig.AWARD_ANNOUNCEMENTS_COMPREHENSIVE,
    });
  }

  /**
   * List GSA eBuy requests (`/api/ebuy/requests/`). Requires the Pro tier or above.
   *
   * Scoped to the GSA schedule contracts linked to the caller's account: with no linked contract this returns an empty page, not an error. `getEbuyAccess()` tells the two apart.
   *
   * `status` is frozen at the last-seen state — a request that closes stops appearing rather than getting a final row, so `Open` means "open the last time it was seen". Use `last_seen` for staleness.
   */
  async listEbuyRequests(options: ListEbuyRequestsOptions = {}): Promise<PaginatedResponse<EbuyRequestRecord>> {
    return this._list("/api/ebuy/requests/", options, {
      paging: "page",
      defaultShape: ShapeConfig.EBUY_REQUESTS_MINIMAL,
      lists: {
        pipe: ["rfq_id", "reference_number", "request_type", "status", "sin", "schedule", "buyer_agency", "agency", "contract_number", "search"],
        comma: ["ordering"],
      },
      model: "EbuyRequest",
    });
  }

  /**
   * Get one GSA eBuy request by its request id (`/api/ebuy/requests/{rfq_id}/`).
   *
   * The default shape is every field plus `organization(*)` and `attachments(*)`. A request outside the caller's contract scope raises `TangoNotFoundError`, the same as an id that does not exist.
   */
  async getEbuyRequest(
    rfqId: string,
    options: { shape?: string | null; flat?: boolean; flatLists?: boolean; joiner?: string } = {},
  ): Promise<EbuyRequestRecord> {
    if (!rfqId) throw new TangoValidationError("eBuy rfq_id is required");
    return this._get(`/api/ebuy/requests/${encodeURIComponent(rfqId)}/`, options, {
      defaultShape: ShapeConfig.EBUY_REQUESTS_COMPREHENSIVE,
      model: "EbuyRequest",
    });
  }

  /**
   * Get a short-lived download URL for one eBuy attachment (`/api/ebuy/requests/{rfq_id}/attachments/{doc_seq_num}/download/`).
   *
   * Returns the redirect target without downloading the document. The URL is presigned and expires after about five minutes, so fetch it promptly.
   *
   * Throws `TangoEbuyAttachmentLinkError` (carrying the link's `url`) when the entry is an external link rather than a stored document, and `TangoNotFoundError` when the document has not been captured yet or the request is out of scope.
   */
  async getEbuyAttachmentUrl(rfqId: string, docSeqNum: number | string): Promise<string> {
    if (!rfqId) throw new TangoValidationError("eBuy rfq_id is required");
    if (docSeqNum === undefined || docSeqNum === null || docSeqNum === "") {
      throw new TangoValidationError("eBuy attachment doc_seq_num is required");
    }
    const path = `/api/ebuy/requests/${encodeURIComponent(rfqId)}/attachments/${encodeURIComponent(String(docSeqNum))}/download/`;
    try {
      return await this.http.getRedirectLocation(path);
    } catch (err) {
      if (err instanceof TangoValidationError && isRecord(err.responseData) && typeof err.responseData.url === "string") {
        const detail = typeof err.responseData.detail === "string" ? err.responseData.detail : undefined;
        throw new TangoEbuyAttachmentLinkError(err.responseData.url, detail, err.statusCode, err.responseData);
      }
      throw err;
    }
  }

  /**
   * Whether the caller can read eBuy requests (`/api/ebuy/access/`).
   *
   * `enabled` is false with `reason: "tier_required"` below the Pro tier, or `reason: "no_contract_grant"` when no contract is linked to the account. `contracts` lists the caller's own active grants.
   */
  async getEbuyAccess(): Promise<EbuyAccess> {
    return await this.http.get<EbuyAccess>("/api/ebuy/access/");
  }

  /** List IT Dashboard investments. */
  async listItDashboard(options: ListItDashboardOptions = {}): Promise<PaginatedResponse<ITDashboardInvestment>> {
    return this._list("/api/itdashboard/", options, {
      paging: "page",
      defaultShape: ShapeConfig.ITDASHBOARD_INVESTMENTS_MINIMAL,
      lists: { pipe: ["agency", "agency_name", "search"], comma: ["ordering"] },
      model: "ITDashboardInvestment",
    });
  }

  /** Get a single IT Dashboard investment by UII. */
  async getItDashboard(uii: string, options: ShapeOptions = {}): Promise<ITDashboardInvestment> {
    if (!uii) throw new TangoValidationError("IT Dashboard UII is required");
    return this._get(`/api/itdashboard/${encodeURIComponent(uii)}/`, options, {
      defaultShape: ShapeConfig.ITDASHBOARD_INVESTMENTS_COMPREHENSIVE,
      model: "ITDashboardInvestment",
    });
  }

  /**
   * List metrics for an owner (NAICS, PSC, or entity).
   *
   * Metrics live under owner resources in Tango. Provide `ownerType`,
   * `ownerId`, `months`, and `periodGrouping`.
   *
   * @example
   *   await client.listMetrics({
   *     ownerType: "naics",
   *     ownerId: "541511",
   *     months: 12,
   *     periodGrouping: "month",
   *   });
   */
  async listMetrics(options: ListMetricsOptions): Promise<MetricsResponse> {
    const { ownerType, ownerId, months, periodGrouping, ...query } = options ?? ({} as ListMetricsOptions);
    if (!ownerType) throw new TangoValidationError("ownerType is required (naics | psc | entity)");
    if (!ownerId) throw new TangoValidationError("ownerId is required");

    const ownerPath = ownerType === "entity" ? "entities" : ownerType;
    return this._metrics(ownerPath, ownerId, months, periodGrouping, query);
  }

  private async _metrics(
    ownerPath: string,
    ownerId: string,
    months: number | string,
    periodGrouping: string,
    options: MetricsQueryOptions,
  ): Promise<MetricsResponse> {
    if (months === undefined || months === null) throw new TangoValidationError("months is required");
    if (!periodGrouping) throw new TangoValidationError("periodGrouping is required");
    const path = `/api/${ownerPath}/${encodeURIComponent(ownerId)}/metrics/${encodeURIComponent(String(months))}/${encodeURIComponent(periodGrouping)}/`;

    const { group_by, fiscal_year, rolling } = options ?? {};
    const params: AnyRecord = {};
    if (group_by !== undefined && group_by !== null && group_by !== "")
      params.group_by = Array.isArray(group_by) ? new CommaParam(group_by) : group_by;
    if (fiscal_year !== undefined && fiscal_year !== null) params.fiscal_year = fiscal_year;
    if (rolling !== undefined && rolling !== null) params.rolling = rolling;
    return this._get<MetricsResponse>(path, params, { model: "MetricsResponse" });
  }

  // ---------------------------------------------------------------------------
  // Resolve + Validate (POST)
  // ---------------------------------------------------------------------------

  /**
   * Resolve a freeform name to candidate entities or organizations.
   *
   * @example
   *   await client.resolve({ name: "Lockheed Martin", target_type: "entity" });
   */
  async resolve(input: ResolveInput): Promise<ResolveResult> {
    if (!input || !input.name) throw new TangoValidationError("resolve: 'name' is required");
    if (!input?.target_type) throw new TangoValidationError("resolve: 'target_type' is required");
    const body: AnyRecord = { name: input.name, target_type: input.target_type };
    for (const field of ["state", "city", "context"] as const) {
      if (input[field] !== undefined && input[field] !== null) body[field] = input[field];
    }
    return await this.http.post<ResolveResult>("/api/resolve/", body);
  }

  /**
   * Validate an identifier (PIID, solicitation, or UEI) against Tango's records.
   *
   * @example
   *   await client.validate({ type: "uei", value: "ABCDEF123456" });
   */
  async validate(input: ValidateInput): Promise<ValidateResult> {
    if (!input || !input.type) throw new TangoValidationError("validate: 'type' is required");
    if (!input?.value) throw new TangoValidationError("validate: 'value' is required");
    return await this.http.post<ValidateResult>("/api/validate/", input);
  }

  // ---------------------------------------------------------------------------
  // Sub-detail methods (Department, BusinessType)
  // ---------------------------------------------------------------------------

  /** Get a single department by code. */
  async getDepartment(code: string, options: ShapeOptions = {}): Promise<Department> {
    if (!code) throw new TangoValidationError("Department code is required");
    return this._get(`/api/departments/${encodeURIComponent(code)}/`, options, { model: "Department" });
  }

  /** Get a single business type by code. */
  async getBusinessType(code: string, options: ShapeOptions = {}): Promise<BusinessType> {
    if (!code) throw new TangoValidationError("Business type code is required");
    return this._get(`/api/business_types/${encodeURIComponent(code)}/`, options, { model: "BusinessType" });
  }

  // ---------------------------------------------------------------------------
  // Entity sub-resources
  // ---------------------------------------------------------------------------

  private async _entitySubresource<T>(
    uei: string,
    segment: string,
    model: string,
    options: EntitySubresourceOptions,
    defaultShape: string,
  ): Promise<PaginatedResponse<T>> {
    if (!uei) throw new TangoValidationError("UEI is required");
    return this._list(`/api/entities/${encodeURIComponent(uei)}/${segment}/`, options, { paging: "cursor", model, defaultShape, lists: ORDERING });
  }

  /** List contracts awarded to an entity (`/api/entities/{uei}/contracts/`). */
  async listEntityContracts(uei: string, options: EntitySubresourceOptions = {}): Promise<PaginatedResponse<Contract>> {
    return this._entitySubresource(uei, "contracts", "Contract", options, ShapeConfig.CONTRACTS_MINIMAL);
  }

  /** List IDVs held by an entity (`/api/entities/{uei}/idvs/`). */
  async listEntityIdvs(uei: string, options: EntitySubresourceOptions = {}): Promise<PaginatedResponse<IDV>> {
    return this._entitySubresource(uei, "idvs", "IDV", options, ShapeConfig.IDVS_MINIMAL);
  }

  /** List OTAs held by an entity (`/api/entities/{uei}/otas/`). */
  async listEntityOtas(uei: string, options: EntitySubresourceOptions = {}): Promise<PaginatedResponse<OTA>> {
    return this._entitySubresource(uei, "otas", "OTA", options, ShapeConfig.OTAS_MINIMAL);
  }

  /** List OTIDVs held by an entity (`/api/entities/{uei}/otidvs/`). */
  async listEntityOtidvs(uei: string, options: EntitySubresourceOptions = {}): Promise<PaginatedResponse<OTIDV>> {
    return this._entitySubresource(uei, "otidvs", "OTIDV", options, ShapeConfig.OTIDVS_MINIMAL);
  }

  /** List subawards for an entity (`/api/entities/{uei}/subawards/`). */
  async listEntitySubawards(uei: string, options: EntitySubawardsOptions = {}): Promise<PaginatedResponse<Subaward>> {
    if (!uei) throw new TangoValidationError("UEI is required");
    return this._list(`/api/entities/${encodeURIComponent(uei)}/subawards/`, options, {
      paging: "page",
      defaultShape: ShapeConfig.SUBAWARDS_MINIMAL,
      lists: SUBAWARD_LISTS,
      model: "Subaward",
    });
  }

  /** List Labor Categories (LCATs) for an entity (`/api/entities/{uei}/lcats/`). */
  async listEntityLcats(uei: string, options: EntityLcatsOptions = {}): Promise<PaginatedResponse<Lcat>> {
    if (!uei) throw new TangoValidationError("UEI is required");
    return this._list(`/api/entities/${encodeURIComponent(uei)}/lcats/`, options, { paging: "page", lists: ORDERING, model: "Lcat" });
  }

  /**
   * Get the federal accounts that paid an entity, with budget context (`/api/entities/{uei}/budget-flows/`).
   *
   * Returns a `PaginatedResponse` like the other paged lists; rows are sorted by `contract_obligated`, largest first.
   */
  async getEntityBudgetFlows(uei: string, options: EntityBudgetFlowsOptions = {}): Promise<EntityBudgetFlowsPage> {
    if (!uei) throw new TangoValidationError("UEI is required");
    const { fiscal_year, ...rest } = options;
    return this._list(`/api/entities/${encodeURIComponent(uei)}/budget-flows/`, fiscal_year === "" ? rest : options, {
      paging: "page",
      shaped: false,
      model: "EntityBudgetFlow",
      page: entityBudgetFlowsPage,
    }) as Promise<EntityBudgetFlowsPage>;
  }

  /** Get rolling metrics for an entity (`/api/entities/{uei}/metrics/{months}/{periodGrouping}/`). */
  async getEntityMetrics(uei: string, months: number | string, periodGrouping: string, options: MetricsQueryOptions = {}): Promise<MetricsResponse> {
    if (!uei) throw new TangoValidationError("UEI is required");
    return this._metrics("entities", uei, months, periodGrouping, options);
  }

  // ---------------------------------------------------------------------------
  // IDV sub-resources
  // ---------------------------------------------------------------------------

  /** List Labor Categories under an IDV (`/api/idvs/{key}/lcats/`). */
  async listIdvLcats(key: string, options: EntityLcatsOptions = {}): Promise<PaginatedResponse<Lcat>> {
    if (!key) throw new TangoValidationError("IDV key is required");
    return this._list(`/api/idvs/${encodeURIComponent(key)}/lcats/`, options, { paging: "page", lists: ORDERING, model: "Lcat" });
  }

  // ---------------------------------------------------------------------------
  // Agency sub-resources
  // ---------------------------------------------------------------------------

  private async _agencyContracts(
    code: string,
    which: "awarding" | "funding",
    options: AgencyContractsOptions = {},
  ): Promise<PaginatedResponse<Contract>> {
    if (!code) throw new TangoValidationError("Agency code is required");
    return this._list(`/api/agencies/${encodeURIComponent(code)}/contracts/${which}/`, options, {
      paging: "cursor",
      defaultShape: ShapeConfig.CONTRACTS_MINIMAL,
      lists: ORDERING,
      model: "Contract",
    });
  }

  /** List contracts where this agency is the awarding agency. */
  async listAgencyAwardingContracts(code: string, options: AgencyContractsOptions = {}): Promise<PaginatedResponse<Contract>> {
    return this._agencyContracts(code, "awarding", options);
  }

  /** List contracts where this agency is the funding agency. */
  async listAgencyFundingContracts(code: string, options: AgencyContractsOptions = {}): Promise<PaginatedResponse<Contract>> {
    return this._agencyContracts(code, "funding", options);
  }

  // ---------------------------------------------------------------------------
  // Typed metrics wrappers
  // ---------------------------------------------------------------------------

  /** Get rolling NAICS metrics (`/api/naics/{code}/metrics/{months}/{periodGrouping}/`). */
  async getNaicsMetrics(code: string, months: number | string, periodGrouping: string, options: MetricsQueryOptions = {}): Promise<MetricsResponse> {
    if (!code) throw new TangoValidationError("NAICS code is required");
    return this._metrics("naics", code, months, periodGrouping, options);
  }

  /** Get rolling PSC metrics (`/api/psc/{code}/metrics/{months}/{periodGrouping}/`). */
  async getPscMetrics(code: string, months: number | string, periodGrouping: string, options: MetricsQueryOptions = {}): Promise<MetricsResponse> {
    if (!code) throw new TangoValidationError("PSC code is required");
    return this._metrics("psc", code, months, periodGrouping, options);
  }

  // ---------------------------------------------------------------------------
  // Webhook alerts — list/get/update parity
  // ---------------------------------------------------------------------------

  /** List filter-based webhook subscriptions (alerts). */
  async listWebhookAlerts(options: { page?: number; pageSize?: number } = {}): Promise<PaginatedResponse<WebhookAlert>> {
    const params: AnyRecord = { page: options.page ?? 1 };
    if (options.pageSize !== undefined) params.page_size = options.pageSize;
    const data = await this.http.get<AnyRecord>("/api/webhooks/alerts/", params);
    const results = Array.isArray(data?.results) ? (data.results as AnyRecord[]).map(toWebhookAlert) : [];
    return buildPaginatedResponse<WebhookAlert>({ ...data, results });
  }

  /** Get a single filter-based webhook subscription by id. */
  async getWebhookAlert(id: string): Promise<WebhookAlert> {
    if (!id) throw new TangoValidationError("Webhook alert id is required");
    return toWebhookAlert(await this.http.get<AnyRecord>(`/api/webhooks/alerts/${encodeURIComponent(id)}/`));
  }

  /**
   * Patch a webhook alert (filter subscription).
   *
   * Only name, frequency, cron_expression, and is_active are writable.
   * query_type and filters are read-only after creation.
   */
  async updateWebhookAlert(
    id: string,
    input: {
      name?: string;
      frequency?: string;
      cronExpression?: string;
      isActive?: boolean;
    },
  ): Promise<WebhookAlert> {
    if (!id) throw new TangoValidationError("Webhook alert id is required");
    const body: AnyRecord = {};
    if (input.name !== undefined) body.name = input.name;
    if (input.frequency !== undefined) body.frequency = input.frequency;
    if (input.cronExpression !== undefined) body.cron_expression = input.cronExpression;
    if (input.isActive !== undefined) body.is_active = input.isActive;
    return toWebhookAlert(await this.http.patch<AnyRecord>(`/api/webhooks/alerts/${encodeURIComponent(id)}/`, body));
  }

  // ---------------------------------------------------------------------------
  // Misc
  // ---------------------------------------------------------------------------

  /** Get the Tango API version info (`/api/version/`). */
  async getVersion(): Promise<ApiVersion> {
    return await this.http.get<ApiVersion>("/api/version/");
  }

  /** List the authenticated user's API keys (`/api/api-keys/`). The API returns a bare array, not a paginated page. */
  async listApiKeys(): Promise<ApiKeyRecord[]> {
    const data = await this.http.get<unknown>("/api/api-keys/");
    return Array.isArray(data) ? data.filter(isRecord).map((key) => ({ ...key, created: parseDateTime(key.created) }) as ApiKeyRecord) : [];
  }

  /** The shape a request sends: the caller's when given (`""` sends none), else the route's `sdkDefault` in `minimal` mode or none in `api_default` mode. */
  private resolveShape(shape: string | null | undefined, sdkDefault: string | null): string | null {
    if (shape !== undefined && shape !== null) return shape;
    return this.defaultShapeMode === "api_default" ? "" : sdkDefault;
  }

  private parseShape(shape: string | null | undefined, flat: boolean, flatLists: boolean): ShapeSpec | null {
    if (!shape) return null;
    return this.shapeParser.parseWithFlags(shape, flat, flatLists);
  }

  /** Rebuild flat rows with the caller's `joiner`, then parse them through the shape sent, or against the model's schema when none was. */
  private materializeList(baseModel: string, shapeSpec: ShapeSpec | null, rawItems: AnyRecord[], flat: boolean, joiner = "."): AnyRecord[] {
    const prepared = flat ? rawItems.map((item) => unflattenResponse(item, joiner)) : rawItems;
    return this.modelFactory.createList(baseModel, shapeSpec, prepared);
  }

  private materializeOne(baseModel: string, shapeSpec: ShapeSpec | null, rawItem: AnyRecord, flat: boolean, joiner = "."): AnyRecord {
    const prepared = flat ? unflattenResponse(rawItem, joiner) : rawItem;
    return this.modelFactory.createOne(baseModel, shapeSpec, prepared);
  }

  // The API shapes only rows without a `domain` key: a combined listing's SAM row arrives unshaped and parses against the whole Opportunity schema, and an eBuy row against its own fixed form.
  private materializeOpportunityRows(shapeSpec: ShapeSpec | null, rawItems: AnyRecord[], flat: boolean, joiner = "."): AnyRecord[] {
    return rawItems.map((row) => {
      if (isEbuyOpportunity(row)) return this.materializeOne("EbuyOpportunity", null, row, flat, joiner);
      return this.materializeOne("Opportunity", "domain" in row ? null : shapeSpec, row, flat, joiner);
    });
  }
}
