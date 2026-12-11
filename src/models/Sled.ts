/**
 * A state, local or education solicitation (`/api/sled/opportunities/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * Two behaviors have no federal equivalent.
 *
 * `status` is Tango-derived and refreshed every fifteen minutes. `source_status` is the portal's own word, frozen at last capture, and most of what it calls open already has a passed deadline — so never filter liveness on it.
 *
 * A list request passing neither `status` nor `active` returns open solicitations only, while a detail request returns the solicitation whatever its status.
 */
export interface SledOpportunity {
  agency?: string | null;
  attachments?: SledAttachmentPayload[] | null;
  bid_opening_date?: Date | null;
  bid_opening_raw?: string | null;
  /** Scheme tagging is mid-migration, so roughly half of all entries carry no scheme. */
  category_codes?: SledCategoryCode[] | null;
  contact?: SledContactPayload | null;
  /** When a complete crawl of the portal first omitted the solicitation, stamped only if that was before its deadline. Null when it was never delisted or has been seen again since. A set value derives `status_reason=delisted`. */
  delisted_at?: Date | null;
  /** Detail-only on the API — median around 550 characters, tail past 120,000. Reach it on a list with `verbose: true` or by naming it in a shape. */
  description?: string | null;
  /** When Tango first observed the solicitation. The polling primitive. */
  first_seen_at?: Date | null;
  has_documents?: boolean | null;
  /** `state`, `local` or `education`; null on aggregator portals that cannot distinguish. */
  jurisdiction?: string | null;
  /** When Tango OBSERVED the newest substantive change. A scrape date, not an amendment date. */
  last_change_seen_at?: Date | null;
  last_seen_at?: Date | null;
  meta?: SledMetaPayload | null;
  modified?: Date | null;
  opportunity_id?: string | null;
  organization?: SledOrganizationPayload | null;
  posted_date?: Date | null;
  /** The platform's unparsed payload. Requires a Small plan or above, and explicitly unstable: its shape varies by portal platform and is not a contract at any plan. */
  raw?: Record<string, unknown> | null;
  response_deadline?: Date | null;
  /** The first deadline ever observed, which is what makes a moved deadline legible. */
  response_deadline_original?: Date | null;
  revisions?: SledRevisionPayload[] | null;
  /** The passage that matched, present only under `search` and only on rows that matched on their description. A title-or-agency match honestly carries none. */
  snippet?: string | null;
  solicitation_number?: string | null;
  solicitation_type?: string | null;
  /** Where the type came from: `portal`, `title`, `description` or `none`. About half of type fill is inferred rather than published. */
  solicitation_type_source?: string | null;
  /** The portal's own status word, frozen at last capture. NOT liveness. */
  source_status?: string | null;
  source_url?: string | null;
  state?: string | null;
  /** Tango-derived liveness: `open`, `closed`, `awarded`, `cancelled`, `unknown`. */
  status?: string | null;
  status_computed_at?: Date | null;
  /** Which input decided `status`: `deadline_future`, `deadline_past`, `no_deadline`, `source_terminal`, `delisted`. */
  status_reason?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * One document a solicitation advertises — metadata and extraction stats, never the body.
 *
 * `size_bytes` and `char_count` only mean something as a pair: 3 MB that yielded no characters is a scan awaiting OCR, 3 MB that yielded 40,000 is a specification, and neither number says that alone.
 */
export interface SledAttachmentPayload {
  char_count?: number | null;
  checksum?: string | null;
  download_status?: string | null;
  extension?: string | null;
  /**
   * The document's extracted body. Requires a **Small plan or above**, Tango API 4.25.1+, and must be **named explicitly** — `attachments(*)` does not carry it.
   *
   * The key is ABSENT rather than null whenever the text is not being served to you: below Small (withheld and named in `meta.upgrade_hints`), on a contested document, or where the text could not be resolved. A contested document never returns text at any plan, because its stored bytes disagree with what the record advertised.
   */
  extracted_text?: string | null;
  /** `completed`, `empty` or `failed`. `empty` is extraction succeeding with zero characters — almost always a scan awaiting OCR, a different problem from one that threw. */
  extraction_status?: string | null;
  first_seen_at?: Date | null;
  /** The stored object's checksum disagrees with what this record advertised — another solicitation's bytes under the same key. Served as a name and an existence, never as content. */
  is_contested?: boolean | null;
  /** An auto-generated portal cover sheet rather than a document the agency wrote. Excluded from `meta.attachment_count` and `has_documents`. */
  is_generated_summary?: boolean | null;
  mime_type?: string | null;
  name?: string | null;
  pages?: number | null;
  /** The stored object's size. NULL means no blob is stored — never 0, which would read as an empty file. */
  size_bytes?: number | null;
  word_count?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Buyer contact as the portal publishes it. */
export interface SledContactPayload {
  email?: string | null;
  name?: string | null;
  phone?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Denormalized counts, costing no join. */
export interface SledMetaPayload {
  /**
   * Documents the record holds, EXCLUDING auto-generated portal cover sheets.
   *
   * This can be lower than `attachments.length` — a generated sheet is a file, not a document the agency wrote, so it is listed and flagged `is_generated_summary` but left out of the count. The count answers "does this record hold its solicitation package"; the array answers "what files exist".
   */
  attachment_count?: number | null;
  /** Whether a source stated the jurisdiction level — a portal field naming the issuer type, or a portal that belongs to one issuing government. False means Tango classified it from the issuer's name, which is the common case on a state's central portal. Null alongside a null level. */
  jurisdiction_declared?: boolean | null;
  /** Whether the portal's own amendment marker moved at the emission behind `last_change_seen_at`. False means Tango inferred the change by diffing consecutive scrapes, which is the common case. */
  last_change_source_declared?: boolean | null;
  last_revision_kind?: string | null;
  /** Substantive revisions, excluding `enrichment`. */
  revision_count?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The buyer — the government and the body within it. Not the federal office payload: no code resolution and no `organization_id` to join on. */
export interface SledOrganizationPayload {
  agency?: string | null;
  /** `state`, `local` or `education`; null where the portal cannot distinguish. */
  level?: string | null;
  state?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * One observed change to a solicitation.
 *
 * `observed_at` is the scrape that saw the change, not the date the agency made it — no state portal emits amendment notices, so `kind` is Tango's inference from the diff on about 95% of revisions and `source_declared` is true only where a portal's own amendment marker moved.
 */
export interface SledRevisionPayload {
  changed_fields?: string[] | null;
  /** The per-field before and after. Requires a Small plan or above; the key is absent below it. */
  changes?: SledRevisionChanges | null;
  /** `deadline_change`, `status_change`, `documents_added`, `documents_removed`, `documents_replaced`, `title_change`, `content_change` — plus `enrichment` on the nested revisions route only. */
  kind?: string | null;
  observed_at?: Date | null;
  /** 1-based within the record; what to page the history by. */
  sequence?: number | null;
  source_declared?: boolean | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * The payload of `SledRevisionPayload.changes`: each field the revision moved, with its value before and after.
 *
 * Only the fields that moved are present. `from` is null where the field was empty before, as on an `enrichment` revision.
 */
export interface SledRevisionChanges {
  agency?: SledRevisionTextChange | null;
  category_codes?: SledRevisionCodesChange | null;
  contact_email?: SledRevisionTextChange | null;
  contact_name?: SledRevisionTextChange | null;
  contact_phone?: SledRevisionTextChange | null;
  description?: SledRevisionDescriptionChange | null;
  due_date?: SledRevisionDateChange | null;
  files?: SledRevisionFilesChange | null;
  posted_date?: SledRevisionDateChange | null;
  solicitation_number?: SledRevisionTextChange | null;
  source_status?: SledRevisionTextChange | null;
  title?: SledRevisionTextChange | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** A text field's value before and after a revision. */
export interface SledRevisionTextChange {
  from?: string | null;
  to?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The description before and after a revision. A description over 500 characters comes as a `SledRevisionTruncatedText`, so check for a string before reading one as text. */
export interface SledRevisionDescriptionChange {
  from?: string | SledRevisionTruncatedText | null;
  to?: string | SledRevisionTruncatedText | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** A changed description over 500 characters: its first 500, and the whole description's length. */
export interface SledRevisionTruncatedText {
  length?: number | null;
  truncated?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** `due_date` or `posted_date` before and after a revision. */
export interface SledRevisionDateChange {
  from?: Date | null;
  to?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The category codes before and after a revision, sorted, without their schemes. An empty list on one side means Tango started or stopped reading the codes, not that the agency changed them. */
export interface SledRevisionCodesChange {
  from?: string[] | null;
  to?: string[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The documents a revision changed, by stored path; `replaced` is a path whose content changed under the same name. */
export interface SledRevisionFilesChange {
  added?: string[] | null;
  removed?: string[] | null;
  replaced?: string[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A planned state procurement (`/api/sled/forecasts/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * Forecasts carry no liveness at all: there is no deadline to have passed, so there is no `status` field and no `active` filter. `estimated_advertisement_date` is the START of the published quarter rather than a posting date.
 */
export interface SledForecast {
  agency?: string | null;
  contact?: SledContactPayload | null;
  contract_number?: string | null;
  contract_term?: string | null;
  delivery_location?: string | null;
  description?: string | null;
  /** The start of the published quarter, NOT a posting date. A large share of rows publish no quarter at all. */
  estimated_advertisement_date?: Date | null;
  /** The portal's own words, verbatim — e.g. `"Q3 (Jan.-March 2027)"`. */
  estimated_advertisement_raw?: string | null;
  estimated_value?: SledEstimatedValuePayload | null;
  first_seen_at?: Date | null;
  forecast_id?: string | null;
  has_documents?: boolean | null;
  /** Incumbent vendor name as published. NOT resolved to a Tango entity. */
  incumbent_name?: string | null;
  last_seen_at?: Date | null;
  mbe_dbe_goal?: string | null;
  modified?: Date | null;
  organization?: SledOrganizationPayload | null;
  procurement_category?: string | null;
  procurement_method?: string | null;
  /** Requires a Small plan or above, and unstable. */
  raw?: Record<string, unknown> | null;
  source_status?: string | null;
  source_url?: string | null;
  state?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** A `{min, max}` display range read off a forecast's free-text award band, with the portal's string kept beside it. */
export interface SledEstimatedValuePayload {
  /** Null when the band names only one number — that is a floor, not an unbounded ceiling. */
  max?: string | null;
  min?: string | null;
  /** The portal's free-text award band, verbatim. Always there to check the parse against. */
  raw?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One row of `listSledOpportunityRevisions()`, the `/api/sled/opportunities/{opportunity_id}/revisions/` route; the same fields as a `revisions(*)` expand entry. */
export type SledOpportunityRevision = SledRevisionPayload;

/** One entry of `SledOpportunity.category_codes`. */
export interface SledCategoryCode {
  code?: string | null;
  /** `nigp`, `unspsc`, `naics`, `text`, or `unknown`. */
  scheme?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * The response of `getSledCoverage()`: corpus totals and one row per state.
 *
 * Every `by_status` carries all five statuses, zero or not.
 */
export interface SledCoverage {
  generated_at?: Date | null;
  states?: SledCoverageState[] | null;
  totals?: SledCoverageTotals | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `SledCoverage.totals`. */
export interface SledCoverageTotals {
  by_status?: SledStatusCounts | null;
  forecasts?: number | null;
  /** How many states hold at least one solicitation. */
  jurisdictions_covered?: number | null;
  opportunities?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `SledCoverage.states`. */
export interface SledCoverageState {
  by_status?: SledStatusCounts | null;
  /** The jurisdiction levels present, such as `"state"` and `"county"`. */
  jurisdictions?: string[] | null;
  /** The latest time a solicitation in the state was seen to change. */
  last_change_observed_at?: Date | null;
  state?: string | null;
  total_count?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Solicitation counts by status, in `SledCoverageTotals` and `SledCoverageState`. */
export interface SledStatusCounts {
  awarded?: number | null;
  cancelled?: number | null;
  closed?: number | null;
  open?: number | null;
  unknown?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
