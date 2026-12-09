import type { ParsedValues, ValueMode } from "./values.js";
import type { EntityBasic } from "./Entity.js";

/**
 * A contract, from `listContracts()`, `getContract()`, `listIdvAwards()`, `listVehicleOrders()`, `listEntityContracts()`, `listAgencyAwardingContracts()`, and `listAgencyFundingContracts()`.
 *
 * Every field is optional: the shape decides which ones the API returns.
 * `V` is how dates and decimals arrive: `ParsedValues` (the default; `Date` objects and decimal strings) from the methods that parse the shaped response, and `WireValues` (ISO strings and JSON numbers) from `listEntityContracts()` and the two agency lists, which return the API's JSON as sent.
 */
export interface Contract<V extends ValueMode = ParsedValues> {
  award_date?: V["date"] | null;
  award_type?: CodeDescription | string | null;
  awarding_office?: OrganizationOfficePayload | null;
  base_and_exercised_options_value?: V["decimal"] | null;
  commercial_item_acquisition_procedures?: CodeDescription | null;
  competition?: Competition<V> | null;
  consolidated_contract?: CodeDescription | null;
  contingency_humanitarian_or_peacekeeping_operation?: CodeDescription | null;
  contract_bundling?: CodeDescription | null;
  contract_financing?: string | null;
  cost_accounting_standards_clause?: CodeDescription | null;
  cost_or_pricing_data?: CodeDescription | null;
  description?: string | null;
  dod_acquisition_program?: string | null;
  dod_transaction_number?: number | null;
  domestic_or_foreign_entity?: CodeDescription | null;
  epa_designated_product?: CodeDescription | null;
  evaluated_preference?: CodeDescription | null;
  fair_opportunity_limited_sources?: CodeDescription | null;
  fed_biz_opps?: CodeDescription | null;
  fiscal_year?: number | null;
  foreign_funding?: CodeDescription | null;
  funding_office?: OrganizationOfficePayload | null;
  government_furnished_property?: string | null;
  information_technology_commercial_item_category?: CodeDescription | null;
  inherently_governmental_functions?: CodeDescription | null;
  key?: string | null;
  legislative_mandates?: LegislativeMandates | null;
  local_area_set_aside?: string | null;
  major_program?: string | null;
  naics?: CodeDescription | null;
  naics_code?: number | null;
  number_of_actions?: number | null;
  number_of_offers_source?: string | null;
  obligated?: V["decimal"] | null;
  /** Obligations per federal fiscal year, oldest first. Returned only when named in `shape`. The API sends null for a contract with no dated transactions, which the client's shaped response reads as `[]`, as it does for every nested list. Requires Tango API 5.11.0. */
  obligations_by_fiscal_year?: FiscalYearObligation<V>[] | null;
  officers?: AwardOfficers<V> | null;
  parent_award?: ParentAwardReference | null;
  performance_based_service_acquisition?: CodeDescription | null;
  period_of_performance?: AwardPeriodOfPerformance<V> | null;
  piid?: string | null;
  place_of_manufacture?: CodeDescription | null;
  place_of_performance?: PlaceOfPerformance | null;
  price_evaluation_percent_difference?: string | null;
  psc?: CodeDescription | null;
  psc_code?: string | null;
  purchase_card_as_payment_method?: string | null;
  recipient?: EntityBasic | null;
  recovered_materials_sustainability?: CodeDescription | null;
  research?: CodeDescription | null;
  sam_exception?: CodeDescription | null;
  set_aside?: CodeDescription | string | null;
  simplified_procedures_for_certain_commercial_items?: string | null;
  small_business_competitiveness_demonstration_program?: string | null;
  solicitation_identifier?: string | null;
  subawards_summary?: SubawardsSummary<V> | null;
  subcontracting_plan?: CodeDescription | null;
  total_contract_value?: V["decimal"] | null;
  tradeoff_process?: CodeDescription | null;
  transactions?: ContractTransaction<V>[] | null;
  type_of_set_aside_source?: string | null;
  undefinitized_action?: CodeDescription | null;
  vehicle?: ContractVehicle<V> | null;
  /** @deprecated Never returned by the API; removed in v2.0.0. */
  id?: string;
  /** @deprecated Never returned by the API; removed in v2.0.0. */
  award_id?: string;
  /** @deprecated Never returned by the API. Use `recipient.display_name`. Removed in v2.0.0. */
  recipient_name?: string;
  /** @deprecated Never returned by the API. Use `obligated` / `total_contract_value`. Removed in v2.0.0. */
  award_amount?: string | null;
  /** @deprecated Never returned by the API. Use `awarding_office`. Removed in v2.0.0. */
  awarding_agency?: unknown;
  /** @deprecated Never returned by the API. Use `funding_office`. Removed in v2.0.0. */
  funding_agency?: unknown;
  [key: string]: unknown;
}

/** A code and its description: the form most FPDS and choice fields take when expanded. */
export interface CodeDescription {
  code?: string | null;
  description?: string | null;
  [key: string]: unknown;
}

/** An office as the API reports it on an award, an announcement, or a solicitation: `awarding_office`, `funding_office`, `organization`, or `office`. */
export interface OrganizationOfficePayload {
  agency_code?: string | null;
  agency_name?: string | null;
  department_code?: string | null;
  department_name?: string | null;
  office_code?: string | null;
  office_name?: string | null;
  organization_id?: string | null;
  [key: string]: unknown;
}

/** The payload of `Contract.competition`, `IDV.competition`, `Vehicle.awardees.competition`, and `Vehicle.awardees.orders.competition`. */
export interface Competition<V extends ValueMode = ParsedValues> {
  contract_type?: Record<string, unknown> | null;
  extent_competed?: Record<string, unknown> | null;
  number_of_offers_received?: number | null;
  other_than_full_and_open_competition?: Record<string, unknown> | null;
  solicitation_date?: V["date"] | null;
  solicitation_identifier?: string | null;
  solicitation_procedures?: Record<string, unknown> | null;
  [key: string]: unknown;
}

/** Legislative-mandate flags on an award. Each value is an opaque object as the API returns it. */
export interface LegislativeMandates {
  clinger_cohen_act_planning?: Record<string, unknown> | null;
  construction_wage_rate_requirements?: Record<string, unknown> | null;
  employment_eligibility_verification?: Record<string, unknown> | null;
  interagency_contracting_authority?: Record<string, unknown> | null;
  labor_standards?: Record<string, unknown> | null;
  materials_supplies_articles_equipment?: Record<string, unknown> | null;
  other_statutory_authority?: Record<string, unknown> | null;
  service_contract_inventory?: Record<string, unknown> | null;
  [key: string]: unknown;
}

/**
 * One entry of an award's `obligations_by_fiscal_year` expand (Tango API 5.11.0): the obligations dated in one federal fiscal year, rounded to cents.
 *
 * `obligated` arrives as a JSON number; the client's shaped response parses it to a decimal string, as it does every money field. A de-obligation nets against its own year, so a year can be zero or negative.
 */
export interface FiscalYearObligation<V extends ValueMode = ParsedValues> {
  fiscal_year?: number | null;
  obligated?: V["decimal"] | null;
  [key: string]: unknown;
}

/** The payload of `Contract.officers`, `IDV.officers`, `Vehicle.awardees.officers`, `Vehicle.awardees.orders.officers`, and 1 more. */
export interface AwardOfficers<V extends ValueMode = ParsedValues> {
  highly_compensated_officer_1_amount?: V["decimal"] | null;
  highly_compensated_officer_1_name?: string | null;
  highly_compensated_officer_2_amount?: V["decimal"] | null;
  highly_compensated_officer_2_name?: string | null;
  highly_compensated_officer_3_amount?: V["decimal"] | null;
  highly_compensated_officer_3_name?: string | null;
  highly_compensated_officer_4_amount?: V["decimal"] | null;
  highly_compensated_officer_4_name?: string | null;
  highly_compensated_officer_5_amount?: V["decimal"] | null;
  highly_compensated_officer_5_name?: string | null;
  [key: string]: unknown;
}

/** Reference to a parent award (IDV) (API `ParentAwardReference` schema). */
export interface ParentAwardReference {
  key?: string | null;
  piid?: string | null;
  [key: string]: unknown;
}

/** The payload of `Contract.period_of_performance`, `OTA.period_of_performance`, `OTIDV.period_of_performance`, and `Vehicle.awardees.orders.period_of_performance`. */
export interface AwardPeriodOfPerformance<V extends ValueMode = ParsedValues> {
  current_end_date?: V["date"] | null;
  start_date?: V["date"] | null;
  ultimate_completion_date?: V["date"] | null;
  [key: string]: unknown;
}

/** Place-of-performance payload (API `PlaceOfPerformance` schema). */
export interface PlaceOfPerformance {
  city_name?: string | null;
  country_code?: string | null;
  country_name?: string | null;
  state_code?: string | null;
  state_name?: string | null;
  zip_code?: string | null;
  [key: string]: unknown;
}

/** Subaward rollup attached to a contract (API `SubawardsSummary` schema). */
export interface SubawardsSummary<V extends ValueMode = ParsedValues> {
  count?: number | null;
  total_amount?: V["decimal"] | null;
  [key: string]: unknown;
}

/** One entry of `Contract.transactions` and `Vehicle.awardees.orders.transactions`. */
export interface ContractTransaction<V extends ValueMode = ParsedValues> {
  action_type?: string | null;
  description?: string | null;
  modification_number?: number | null;
  obligated?: V["decimal"] | null;
  transaction_date?: V["date"] | null;
  [key: string]: unknown;
}

/** The payload of `Contract.vehicle` and `Vehicle.awardees.orders.vehicle`. */
export interface ContractVehicle<V extends ValueMode = ParsedValues> {
  agency_id?: number | null;
  award_date?: V["date"] | null;
  contract_type?: string | null;
  description?: string[] | null;
  fiscal_year?: number | null;
  last_date_to_order?: V["date"] | null;
  naics_code?: number | null;
  psc_code?: string | null;
  set_aside?: string | null;
  solicitation_date?: string | null;
  solicitation_description?: string | null;
  solicitation_identifier?: string | null;
  solicitation_title?: string | null;
  type_of_idc?: string | null;
  uuid?: string | null;
  vehicle_type?: string | null;
  who_can_use?: string | null;
  [key: string]: unknown;
}
