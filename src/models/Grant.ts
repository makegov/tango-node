import type { AssistanceListingRef } from "./AssistanceAward.js";
import type { CodeDescription } from "./Contract.js";
import type { AgencyOfficePayload } from "./Forecast.js";

/**
 * A grant opportunity, from `listGrants()` and `getGrant()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Grant {
  additional_info?: GrantAdditionalInfo | null;
  agency_code?: string | null;
  applicant_eligibility_description?: string | null;
  applicant_types?: CodeDescription[] | null;
  attachments?: GrantAttachment[] | null;
  category?: CodeDescription | null;
  cfda_numbers?: AssistanceListingRef[] | null;
  description?: string | null;
  forecast?: Record<string, unknown> | null;
  funding_activity_category_description?: string | null;
  funding_categories?: CodeDescription[] | null;
  funding_details?: GrantFundingDetails | null;
  funding_instruments?: CodeDescription[] | null;
  grant_id?: number | null;
  grantor_contact?: GrantContact | null;
  important_dates?: GrantImportantDates | null;
  last_updated?: Date | null;
  opportunity_history?: Record<string, unknown>[] | null;
  opportunity_number?: string | null;
  organization?: AgencyOfficePayload | null;
  organization_id?: string | null;
  status?: CodeDescription | null;
  synopsis?: Record<string, unknown> | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Grant.additional_info`. */
export interface GrantAdditionalInfo {
  description?: string | null;
  link?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Grant.attachments`. */
export interface GrantAttachment {
  mime_type?: string | null;
  name?: string | null;
  posted_date?: Date | null;
  resource_id?: string | null;
  type?: string | null;
  url?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Grant.funding_details`. */
export interface GrantFundingDetails {
  award_ceiling?: number | null;
  award_floor?: number | null;
  estimated_total_funding?: number | null;
  expected_number_of_awards?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Grant.grantor_contact`. */
export interface GrantContact {
  email?: string | null;
  name?: string | null;
  phone?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Grant.important_dates`. */
export interface GrantImportantDates {
  estimated_application_response_date?: Date | null;
  estimated_application_response_date_description?: string | null;
  estimated_project_start_date?: Date | null;
  estimated_synopsis_post_date?: Date | null;
  posted_date?: Date | null;
  response_date?: Date | null;
  response_date_description?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
