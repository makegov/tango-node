import type { CodeDescription, OrganizationOfficePayload } from "./Contract.js";

/**
 * A contract opportunity, from `listOpportunities()` and `getOpportunity()`. A `listOpportunities()` row from the eBuy listing is an `EbuyOpportunityRecord` instead; `isEbuyOpportunity()` tells them apart.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Opportunity {
  active?: boolean | null;
  agency?: OpportunityAgency | null;
  agency_id?: string | null;
  archive_date?: Date | null;
  attachments?: OpportunityAttachment[] | null;
  award_amount?: string | null;
  award_count?: number | null;
  award_date?: Date | null;
  award_number?: string | null;
  awarded?: boolean | null;
  awardee?: string | null;
  awardee_uei?: string | null;
  awards?: OpportunityAward[] | null;
  department?: OpportunityDepartment | null;
  department_id?: string | null;
  /** True when `response_deadline` looks a year too late, as a mistyped year would make it; the deadline is served as SAM.gov sent it. */
  deadline_suspect?: boolean | null;
  /** A short code for why `deadline_suspect` is true; null when it is false. */
  deadline_suspect_reason?: string | null;
  description?: string | null;
  first_notice_date?: Date | null;
  last_notice_date?: Date | null;
  latest_notice?: OpportunityLatestNotice | null;
  latest_notice_id?: string | null;
  meta?: OpportunityMeta | null;
  naics_code?: string | null;
  /** Where `naics_code` came from: `structured` for SAM.gov's NAICS field, `description` for a NAICS line in the description; null with no NAICS. */
  naics_source?: string | null;
  notice_history?: OpportunityNoticeHistoryEntry[] | null;
  office?: OrganizationOfficePayload | null;
  office_id?: string | null;
  opportunity_id?: string | null;
  place_of_performance?: OpportunityPlaceOfPerformance | null;
  primary_contact?: OpportunityContact | null;
  psc_code?: string | null;
  response_deadline?: Date | null;
  /** SAM.gov's time zone name for the deadline, as sent; `response_deadline` itself is UTC. */
  response_timezone?: string | null;
  sam_url?: string | null;
  secondary_contact?: OpportunityContact | null;
  set_aside?: CodeDescription | string | null;
  snippet?: string | null;
  solicitation_number?: string | null;
  solicitation_opportunity_id?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Opportunity.agency` and `Vehicle.opportunity.agency`. */
export interface OpportunityAgency {
  abbreviation?: string | null;
  code?: string | null;
  name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One document attached to a federal opportunity or notice (the `attachments(...)` expand). */
export interface OpportunityAttachment {
  attachment_id?: string | null;
  /**
   * The document's role in the package. Requires a Pro plan or above and must be named explicitly — `attachments(*)` does not carry it.
   *
   * The key is absent on attachments that have not been labeled.
   */
  doc_role?: AttachmentDocRole | null;
  /** The runner-up role, or null when there is none. Same plan gate and naming rule as `doc_role`. */
  doc_role_alt?: AttachmentDocRole | null;
  extracted_text?: string | null;
  /** Where text extraction stands for this attachment: `pending`, `extracting`, `completed`, `failed` or `unsupported`, so you can tell why `extracted_text` is missing. Treat it as an open string. Requires Tango API 5.11.0. */
  extraction_status?: "pending" | "extracting" | "completed" | "failed" | "unsupported" | (string & {}) | null;
  file_size?: number | null;
  mime_type?: string | null;
  name?: string | null;
  posted_date?: Date | null;
  resource_id?: string | null;
  /** `file` for a document, `link` for a URL the notice lists. Only a file has extracted text. */
  type?: string | null;
  url?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Opportunity.awards` and `Vehicle.opportunity.awards`. */
export interface OpportunityAward {
  award_amount?: string | null;
  award_date?: Date | null;
  award_number?: string | null;
  awardee?: string | null;
  awardee_uei?: string | null;
  notice_id?: string | null;
  opportunity_id?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Opportunity.department` and `Vehicle.opportunity.department`. */
export interface OpportunityDepartment {
  abbreviation?: string | null;
  cgac?: string | null;
  code?: string | null;
  congressional_justification?: string | null;
  description?: string | null;
  name?: string | null;
  website?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Opportunity.latest_notice` and `Vehicle.opportunity.latest_notice`. */
export interface OpportunityLatestNotice {
  link?: string | null;
  notice_id?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * Counts on an opportunity (the `meta(...)` expand).
 *
 * `files_count` and `links_count` are null until the opportunity has been counted, so read null as unknown, not zero.
 */
export interface OpportunityMeta {
  /** Every attachment across the opportunity's notices, links included. */
  attachments_count?: number | null;
  /** Attachments whose `type` is `file`. An attachment of any other type counts only in `attachments_count`, so `files_count + links_count` need not equal it. Requires Tango API 5.9.0. */
  files_count?: number | null;
  /** Attachments whose `type` is `link`. Requires Tango API 5.9.0. */
  links_count?: number | null;
  notice_type?: NoticeType | null;
  notices_count?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Opportunity.meta.notice_type`, `Notice.meta.notice_type`, and `Vehicle.opportunity.meta.notice_type`. */
export interface NoticeType {
  code?: string | null;
  type?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Opportunity.notice_history` and `Vehicle.opportunity.notice_history`. */
export interface OpportunityNoticeHistoryEntry {
  deleted?: boolean | null;
  index?: number | null;
  latest?: boolean | null;
  notice_id?: string | null;
  notice_type_code?: string | null;
  parent_notice_id?: string | null;
  posted_date?: Date | null;
  related_notice_id?: string | null;
  solicitation_number?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Opportunity.place_of_performance`, `Notice.place_of_performance`, and `Vehicle.opportunity.place_of_performance`. */
export interface OpportunityPlaceOfPerformance {
  city?: string | null;
  country?: string | null;
  state?: string | null;
  street_address?: string | null;
  zip?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Opportunity.primary_contact`, `Opportunity.secondary_contact`, `Notice.primary_contact`, `Notice.secondary_contact`, and 2 more. */
export interface OpportunityContact {
  email?: string | null;
  fax?: string | null;
  full_name?: string | null;
  phone?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** What job a document does inside its solicitation package, as the API labels it. */
export type AttachmentDocRole = "requirement" | "instructions" | "pricing" | "terms" | "reference" | "unknown";
