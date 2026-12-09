import type { OrganizationOfficePayload } from "./Contract.js";

/**
 * DLA DIBBS request-for-quote solicitation (`/api/dibbs/rfqs/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * `is_open` is derived at query time from `return_by_date`, so it is not filterable as a stored field — use the `open` filter instead.
 */
export interface DibbsRfq {
  document_url?: string | null;
  is_open?: boolean | null;
  issue_date?: Date | null;
  nomenclature?: string | null;
  nsn?: string | null;
  organization?: OrganizationOfficePayload | null;
  part_number?: string | null;
  purchase_request?: string | null;
  quantity?: number | null;
  return_by_date?: Date | null;
  set_aside?: string | null;
  solicitation?: string | null;
  solicitation_formatted?: string | null;
  status_code?: string | null;
  unit_of_issue?: string | null;
  uuid?: string | null;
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

/** @deprecated DIBBS records carry the shared `OrganizationOfficePayload`. */
export interface DibbsOrganizationPayload {
  organization_id?: string | null;
  agency_code?: string | null;
  agency_name?: string | null;
  department_code?: string | null;
  department_name?: string | null;
  office_code?: string | null;
  office_name?: string | null;
}
