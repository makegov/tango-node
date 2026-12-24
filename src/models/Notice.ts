import type { CodeDescription, OrganizationOfficePayload } from "./Contract.js";
import type { NoticeType, OpportunityContact, OpportunityPlaceOfPerformance } from "./Opportunity.js";

/**
 * An opportunity notice, from `listNotices()` and `getNotice()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Notice {
  active?: boolean | null;
  address?: NoticeAddress | null;
  archive?: NoticeArchive | null;
  /** Every attachment on the notice, links included. */
  attachment_count?: number | null;
  attachments?: NoticeAttachment[] | null;
  award_amount?: string | null;
  award_date?: Date | null;
  award_number?: string | null;
  awardee?: string | null;
  awardee_uei?: string | null;
  /** True when `response_deadline` looks a year too late, as a mistyped year would make it; the deadline is served as SAM.gov sent it. */
  deadline_suspect?: boolean | null;
  /** A short code for why `deadline_suspect` is true; null when it is false. */
  deadline_suspect_reason?: string | null;
  description?: string | null;
  /** Attachments whose `type` is `file`. An attachment of any other type counts only in `attachment_count`, so `file_count + link_count` need not equal it. Null until the notice has been counted: read null as unknown, not zero. Requires Tango API 5.9.0. */
  file_count?: number | null;
  last_updated?: Date | null;
  /** Attachments whose `type` is `link`. Null until the notice has been counted. Requires Tango API 5.9.0. */
  link_count?: number | null;
  meta?: NoticeMeta | null;
  naics_code?: string | null;
  /** Where `naics_code` came from: `structured` for SAM.gov's NAICS field, `description` for a NAICS line in the description; null with no NAICS. */
  naics_source?: string | null;
  notice_id?: string | null;
  office?: OrganizationOfficePayload | null;
  opportunity?: NoticeOpportunity | null;
  opportunity_id?: string | null;
  place_of_performance?: OpportunityPlaceOfPerformance | null;
  posted_date?: Date | null;
  primary_contact?: OpportunityContact | null;
  psc_code?: string | null;
  response_deadline?: Date | null;
  /** SAM.gov's time zone name for the deadline, as sent; `response_deadline` itself is UTC. */
  response_timezone?: string | null;
  sam_url?: string | null;
  secondary_contact?: OpportunityContact | null;
  set_aside?: CodeDescription | string | null;
  solicitation_number?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Notice.address`. */
export interface NoticeAddress {
  city?: string | null;
  country?: string | null;
  state?: string | null;
  zip?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Notice.archive`. */
export interface NoticeArchive {
  date?: Date | null;
  type?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Notice.attachments`. */
export interface NoticeAttachment {
  attachment_id?: string | null;
  doc_role?: string | null;
  doc_role_alt?: string | null;
  extracted_text?: string | null;
  extraction_status?: string | null;
  file_size?: number | null;
  mime_type?: string | null;
  name?: string | null;
  posted_date?: Date | null;
  resource_id?: string | null;
  type?: string | null;
  url?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Notice.meta`. */
export interface NoticeMeta {
  link?: string | null;
  notice_type?: NoticeType | null;
  parent_notice_id?: string | null;
  related_notice_id?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Notice.opportunity`. */
export interface NoticeOpportunity {
  link?: string | null;
  opportunity_id?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
