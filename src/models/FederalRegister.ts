/**
 * Federal Register document (`/api/federal_register/`): a rule, proposed rule, notice or presidential document published since 1994.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * A document is identified by `uuid`. `document_number` is not unique on its own: the Federal Register reused some numbers before 2016.
 *
 * `agencies`, `cfr_references`, `dockets` and `topics` are the Federal Register's own structures, served as published. `agencies` carries Federal Register agency slugs, not Tango organization keys.
 */
export interface FederalRegisterDocument {
  abstract?: string | null;
  action?: string | null;
  agencies?: FederalRegisterAgency[] | null;
  body_html_url?: string | null;
  cfr_references?: Record<string, unknown>[] | null;
  citation?: string | null;
  comment_url?: string | null;
  comments_close_on?: Date | null;
  correction_of?: string | null;
  corrections?: string[] | null;
  dates?: string | null;
  disposition_notes?: string | null;
  docket_ids?: string[] | null;
  dockets?: Record<string, unknown>[] | null;
  document_number?: string | null;
  effective_on?: Date | null;
  end_page?: number | null;
  executive_order_notes?: string | null;
  executive_order_number?: string | null;
  html_url?: string | null;
  not_received_for_publication?: string | null;
  page_length?: number | null;
  pdf_url?: string | null;
  presidential_document_number?: string | null;
  proclamation_number?: string | null;
  public_inspection_pdf_url?: string | null;
  publication_date?: Date | null;
  raw_text_url?: string | null;
  regulation_id_number_info?: Record<string, unknown> | null;
  regulation_id_numbers?: string[] | null;
  regulations_dot_gov_info?: Record<string, unknown> | null;
  regulations_dot_gov_url?: string | null;
  /** Significant under Executive Order 12866. */
  significant?: boolean | null;
  signing_date?: Date | null;
  start_page?: number | null;
  subtype?: string | null;
  title?: string | null;
  toc_doc?: string | null;
  toc_subject?: string | null;
  topics?: string[] | null;
  /** `Notice`, `Rule`, `Proposed Rule`, `Presidential Document`, `Correction`, `Sunshine Act Document` or `Uncategorized Document`. Documents published before 2008 are mostly `Uncategorized Document`. */
  type?: string | null;
  uuid?: string | null;
  volume?: number | null;
  /** The document's plain text. Served by `getFederalRegisterDocument()` only, and only when named in `shape`; it can run to several MB. */
  full_text?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `FederalRegisterDocument.agencies`, as the Federal Register publishes it. */
export interface FederalRegisterAgency {
  /** The Federal Register's own agency id, not a Tango organization key. */
  id?: number | null;
  json_url?: string | null;
  name?: string | null;
  parent_id?: number | null;
  raw_name?: string | null;
  slug?: string | null;
  url?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
