import type { OrganizationOfficePayload } from "./Contract.js";

/**
 * DLA DIBBS request-for-quote solicitation (`/api/dibbs/rfqs/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * `is_open` is derived at query time from `return_by_date`, so it is not filterable as a stored field — use the `open` filter instead.
 */
export interface DibbsRfq {
  /** Approved sources the solicitation names: the CAGE codes and part numbers DLA will accept. Small plan and above; requires Tango API 5.25.0. */
  approved_sources?: DibbsRfqApprovedSource[] | null;
  /** Fields parsed from the solicitation document, or null when the document has not been parsed. Small plan and above; requires Tango API 5.25.0. */
  details?: DibbsRfqDetails | null;
  document_url?: string | null;
  is_open?: boolean | null;
  issue_date?: Date | null;
  nomenclature?: string | null;
  nsn?: string | null;
  organization?: OrganizationOfficePayload | null;
  part_number?: string | null;
  /** Prior awards for the RFQ's NSN, newest first. Small plan and above; requires Tango API 5.25.0. */
  procurement_history?: DibbsProcurementHistoryEntry[] | null;
  purchase_request?: string | null;
  quantity?: number | null;
  /** Drawings the solicitation references. Small plan and above; requires Tango API 5.25.0. */
  reference_drawings?: DibbsRfqReferenceDrawing[] | null;
  return_by_date?: Date | null;
  /** Whether the solicitation is set aside; DIBBS sends `Y` or `N`, read as a boolean. */
  set_aside?: boolean | null;
  solicitation?: string | null;
  solicitation_formatted?: string | null;
  status_code?: string | null;
  /**
   * The text of the RFQ's solicitation document, or null until it has been extracted. Small plan and above; requires Tango API 5.26.0.
   *
   * `extracted_text` is served only by `getDibbsRfq()`: `listDibbsRfqs()` returns the counts and status, and naming `text(extracted_text)` in a list shape is a 400.
   */
  text?: DibbsRfqText | null;
  unit_of_issue?: string | null;
  uuid?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The `details(...)` expand on a DIBBS RFQ: fields parsed from its solicitation document. */
export interface DibbsRfqDetails {
  acceptance_point?: string | null;
  buyer_code?: string | null;
  buyer_email?: string | null;
  buyer_name?: string | null;
  buyer_phone?: string | null;
  clause_codes?: string[] | null;
  clin?: string | null;
  delivery_days?: number | null;
  dpas_rating?: string | null;
  /** The solicitation's own lines with boilerplate removed, at most 4,000 characters. */
  excerpt?: string | null;
  first_article_required?: boolean | null;
  fob?: string | null;
  form_type?: string | null;
  has_drawings?: boolean | null;
  inspection_point?: string | null;
  pack_code?: string | null;
  /** Every `LABEL: value` pair of the packaging block, keyed as printed. */
  packaging?: Record<string, unknown> | null;
  packaging_standard?: string | null;
  qup?: string | null;
  special_marking_code?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of a DIBBS RFQ's `approved_sources(...)` expand. */
export interface DibbsRfqApprovedSource {
  cage_code?: string | null;
  company_name?: string | null;
  part_number?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of a DIBBS RFQ's `reference_drawings(...)` expand. */
export interface DibbsRfqReferenceDrawing {
  /** The drawing owner's CAGE code. */
  cage_code?: string | null;
  /** `BASIC` or `REFERENCE`. */
  drawing_kind?: string | null;
  drawing_number?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of a DIBBS RFQ's `procurement_history(...)` expand: a prior award for the same NSN. */
export interface DibbsProcurementHistoryEntry {
  award_date?: Date | null;
  /** The prior awardee's CAGE code. */
  cage_code?: string | null;
  contract_number?: string | null;
  quantity?: string | null;
  surplus?: boolean | null;
  unit_cost?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The `text(...)` expand on a DIBBS RFQ: its solicitation document's extracted text. */
export interface DibbsRfqText {
  char_count?: number | null;
  extracted_at?: Date | null;
  /** The full text of the solicitation document, averaging ~68K characters. Retrieve-only: `getDibbsRfq()` serves it, `listDibbsRfqs()` rejects it. */
  extracted_text?: string | null;
  /** `completed`, `empty` (the document has no text layer) or `failed`. Treat it as an open string. */
  extraction_status?: "completed" | "empty" | "failed" | (string & {}) | null;
  page_count?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * DLA DIBBS request-for-proposal solicitation (`/api/dibbs/rfps/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * `is_open` is derived at query time from `closes_date` — use the `open` filter to select on it.
 */
export interface DibbsRfp {
  buyer_code?: string | null;
  closes_date?: Date | null;
  document_url?: string | null;
  is_open?: boolean | null;
  issued_date?: Date | null;
  nomenclature?: string | null;
  nsn?: string | null;
  organization?: OrganizationOfficePayload | null;
  part_number?: string | null;
  solicitation?: string | null;
  tech_docs_url?: string | null;
  uuid?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * DLA DIBBS award (`/api/dibbs/awards/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * WARNING: `total_contract_price` is the _order_ total repeated on every line item of the award — never sum it across rows, or you will multiply the value by the line-item count.
 */
export interface DibbsAward {
  award_date?: Date | null;
  award_number?: string | null;
  awardee?: DibbsAwardeePayload | null;
  awardee_cage?: string | null;
  delivery_order_counter?: string | null;
  delivery_order_number?: string | null;
  last_mod_posting_date?: Date | null;
  nomenclature?: string | null;
  nsn?: string | null;
  organization?: OrganizationOfficePayload | null;
  part_number?: string | null;
  posted_date?: Date | null;
  purchase_request?: string | null;
  solicitation?: string | null;
  total_contract_price?: string | null;
  total_contract_price_text?: string | null;
  uuid?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Awardee entity reference nested under DIBBS awards. */
export interface DibbsAwardeePayload {
  cage_code?: string | null;
  legal_business_name?: string | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
