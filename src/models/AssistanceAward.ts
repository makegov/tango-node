import type { AwardOfficers, CodeDescription, FiscalYearObligation, OrganizationOfficePayload } from "./Contract.js";

/** The catalog entry for the award's primary assistance listing. Null when the catalog doesn't list the award's `cfda_number`. */
export interface AssistanceListingRef {
  number?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A financial-assistance award (`/api/assistance/{grants,loans,direct_payments,other}/`), from USAspending. All four groups share this shape.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * `key` is the award identifier every detail and sub-route URL takes; a retired key in `former_award_keys` still resolves to the award that carries it now.
 *
 * To compare dollar amounts across the four groups, read `pragmatic_obligations`: the obligation for grants and payments, the subsidy cost for loans.
 */
export interface AssistanceAward {
  assistance_listing?: AssistanceListingRef | null;
  /** The GSDM assistance type (`F001`-`F010`) with its description. */
  assistance_type?: CodeDescription | string | null;
  assistance_types_count?: number | null;
  award_amount_basis?: string | null;
  award_date?: Date | null;
  award_recipient_basis?: string | null;
  award_total_face_value_of_loan?: string | null;
  award_total_loan_subsidy_cost?: string | null;
  award_total_non_federal_funding?: string | null;
  award_total_obligated?: string | null;
  award_total_outlayed?: string | null;
  awarding_office?: OrganizationOfficePayload | null;
  /** `NON` (not Recovery Act) or `REC` (Recovery Act). */
  business_funds_indicator?: string | null;
  /** The primary assistance listing (CFDA) number. */
  cfda_number?: string | null;
  covid19_obligated?: string | null;
  covid19_outlayed?: string | null;
  /** The Disaster Emergency Fund Codes as USAspending publishes them: free text such as `"AAK: Emergency P.L. 118-158"`, not a list. */
  disaster_emergency_fund_codes?: string | null;
  face_value_of_loan?: string | null;
  fain?: string | null;
  federal_accounts_funding_this_award?: string | null;
  fiscal_year?: number | null;
  /** Award IDs USAspending retired in favor of this award's `key`. */
  former_award_keys?: string[] | null;
  funding_office?: OrganizationOfficePayload | null;
  funding_opportunity_goals_text?: string | null;
  funding_opportunity_number?: string | null;
  iija_obligated?: string | null;
  iija_outlayed?: string | null;
  indirect_cost_federal_share_amount?: string | null;
  insurance_coverage_amount?: string | null;
  key?: string | null;
  last_action_date?: Date | null;
  last_modified_date?: Date | null;
  listings?: AssistanceAwardListing[] | null;
  listings_count?: number | null;
  loan_subsidy_cost?: string | null;
  non_federal_funding_amount?: string | null;
  object_classes_funding_this_award?: string | null;
  obligated?: string | null;
  obligations_by_fiscal_year?: FiscalYearObligation[] | null;
  officers?: AwardOfficers | null;
  period_of_performance?: AssistancePeriodOfPerformance | null;
  place_of_performance?: AssistancePlaceOfPerformance | null;
  pragmatic_obligations?: string | null;
  program_activities_funding_this_award?: string | null;
  purposes_differ?: boolean | null;
  recipient?: AssistanceRecipient | null;
  recipient_address?: AssistanceRecipientAddress | null;
  /** `1` aggregate, `2` non-aggregate, `3` individual recipient (PII-redacted). */
  record_type?: string | null;
  sai_number?: string | null;
  summary?: string | null;
  title?: string | null;
  transactions?: AssistanceTransaction[] | null;
  transactions_count?: number | null;
  treasury_accounts_funding_this_award?: string | null;
  uri?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * An award's money under one assistance listing: an element of the `listings(...)` expand, or a row of the `/listings/` sub-route. The primary listing comes first.
 */
export interface AssistanceAwardListing {
  cfda_number?: string | null;
  face_value_of_loan?: string | null;
  first_action_date?: Date | null;
  indirect_cost_federal_share_amount?: string | null;
  is_primary?: boolean | null;
  last_action_date?: Date | null;
  loan_subsidy_cost?: string | null;
  non_federal_funding_amount?: string | null;
  obligated?: string | null;
  pragmatic_obligations?: string | null;
  transactions_count?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `AssistanceAward.period_of_performance`. */
export interface AssistancePeriodOfPerformance {
  current_end_date?: Date | null;
  start_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Where an assistance award is performed. `country` is ISO 3166 alpha-3. */
export interface AssistancePlaceOfPerformance {
  city_name?: string | null;
  code?: string | null;
  country?: string | null;
  county_fips?: string | null;
  county_name?: string | null;
  foreign_location?: string | null;
  scope?: string | null;
  state_code?: string | null;
  state_fips?: string | null;
  state_name?: string | null;
  zip_code?: string | null;
  zip_plus_four?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * An award's recipient: a shared recipient record under `Entity`'s field names. Every award to the recipient points at the same record, including recipients with no UEI.
 *
 * Null on aggregate and PII-redacted records (record types `1` and `3`).
 */
export interface AssistanceRecipient {
  /** USAspending recipient-type codes, not SAM.gov's. */
  business_types?: CodeDescription[] | null;
  congressional_district?: string | null;
  congressional_district_original?: string | null;
  county?: string | null;
  duns?: string | null;
  /** The recipient's highest owner as filed. */
  highest_owner?: AssistanceRecipientOwner | null;
  legal_business_name?: string | null;
  legal_business_name_raw?: string | null;
  uei?: string | null;
  /** Tango's recipient identifier; for a recipient with a UEI it is the entity's uuid. */
  uuid?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `AssistanceRecipient.highest_owner`. */
export interface AssistanceRecipientOwner {
  duns?: string | null;
  legal_business_name?: string | null;
  legal_business_name_raw?: string | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The recipient record's address, plus the two congressional districts filed on this award. Null when every key is empty. */
export interface AssistanceRecipientAddress {
  address_line1?: string | null;
  address_line2?: string | null;
  city?: string | null;
  congressional_district_current?: string | null;
  congressional_district_original?: string | null;
  country_code?: string | null;
  county_fips?: string | null;
  foreign_city_name?: string | null;
  foreign_postal_code?: string | null;
  foreign_province_name?: string | null;
  state_fips?: string | null;
  state_or_province_code?: string | null;
  zip_code?: string | null;
  zip_code_plus4?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * One action on an assistance award: an element of the `transactions(...)` expand, or a row of the `/transactions/` sub-route.
 *
 * Money fields arrive as JSON numbers, which the client returns as decimal strings.
 */
export interface AssistanceTransaction {
  /** The API sends a number on the `/transactions/` sub-route and a digit string such as `"2027"` in the `transactions(...)` expand; the client reads both as a number. */
  action_date_fiscal_year?: number | null;
  action_type?: string | null;
  assistance_type_code?: string | null;
  award_amount_basis?: string | null;
  award_recipient_basis?: string | null;
  cfda_number?: string | null;
  correction_delete_indicator?: string | null;
  face_value_of_loan?: string | null;
  indirect_cost_federal_share_amount?: string | null;
  initial_report_date?: Date | null;
  key?: string | null;
  last_modified_date?: Date | null;
  loan_subsidy_cost?: string | null;
  modification_number?: string | null;
  non_federal_funding_amount?: string | null;
  obligated?: string | null;
  pragmatic_obligations?: string | null;
  transaction_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * The four financial-assistance award groups, one endpoint each under `/api/assistance/`.
 *
 * An award lives under the group of its latest action's assistance type; if that type moves to another group, the award moves endpoints with the same `key`.
 */
export type AssistanceAwardGroup = "grants" | "loans" | "direct_payments" | "other";
