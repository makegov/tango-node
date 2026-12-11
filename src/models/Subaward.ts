/**
 * A subaward reported under a prime contract, from `listSubawards()`, `getSubaward()`, `getContractSubawards()`, and `listEntitySubawards()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Subaward {
  amount_suspect?: boolean | null;
  award_key?: string | null;
  awarding_office?: SubawardOffice | null;
  fsrs_details?: SubawardFsrsDetails | null;
  fsrs_report_id?: string | null;
  funding_office?: SubawardOffice | null;
  highly_compensated_officers?: SubawardOfficer[] | null;
  key?: string | null;
  piid?: string | null;
  place_of_performance?: SubawardPlaceOfPerformance | null;
  place_of_performance_id?: string | null;
  pop_cd_current?: string | null;
  pop_cd_original?: string | null;
  prime_awardee_uei?: string | null;
  prime_recipient?: EntityRef | null;
  prime_recipient_id?: string | null;
  recipient_id?: string | null;
  recipient_parent_id?: string | null;
  recipient_parent_uei?: string | null;
  recipient_uei?: string | null;
  retired_at?: Date | null;
  subaward_details?: SubawardDetails | null;
  subaward_recipient?: SubawardRecipient | null;
  usaspending_permalink?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Subaward.awarding_office`, `Subaward.funding_office`, `Subgrant.awarding_office`, and `Subgrant.funding_office`. */
export interface SubawardOffice {
  agency_code?: string | null;
  agency_name?: string | null;
  department_code?: string | null;
  department_name?: string | null;
  office_code?: string | null;
  office_name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Subaward.fsrs_details`. */
export interface SubawardFsrsDetails {
  id?: string | null;
  last_modified_date?: Date | null;
  month?: number | null;
  year?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Subaward.highly_compensated_officers`. */
export interface SubawardOfficer {
  amount?: string | null;
  name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Subaward.place_of_performance` and `Subgrant.place_of_performance`. */
export interface SubawardPlaceOfPerformance {
  city?: string | null;
  country_code?: string | null;
  state?: string | null;
  zip?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Subaward.prime_recipient`, `GsaElibraryContract.recipient`, `Lcat.recipient`, and `Subgrant.prime_recipient`. */
export interface EntityRef {
  display_name?: string | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Subaward.subaward_details`. */
export interface SubawardDetails {
  action_date?: Date | null;
  amount?: string | null;
  description?: string | null;
  fiscal_year?: number | null;
  number?: string | null;
  type?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Subaward.subaward_recipient` and `Subgrant.subgrant_recipient`. */
export interface SubawardRecipient {
  display_name?: string | null;
  duns?: string | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
