import type { EntityBasic } from "./Entity.js";

/**
 * A contract, from `listContracts()`, `getContract()`, `listIdvAwards()`, `listVehicleOrders()`, `listEntityContracts()`, `listAgencyAwardingContracts()`, and `listAgencyFundingContracts()`.
 *
 * Every field is optional: the shape decides which ones the API returns.
 */
export interface Contract {
  award_date?: Date | null;
  award_type?: CodeDescription | null;
  awarding_office?: OrganizationOfficePayload | null;
  base_and_exercised_options_value?: string | null;
  commercial_item_acquisition_procedures?: CodeDescription | null;
  competition?: Competition | null;
  consolidated_contract?: CodeDescription | null;
  contingency_humanitarian_or_peacekeeping_operation?: CodeDescription | null;
  contract_bundling?: CodeDescription | null;
  contract_financing?: string | null;
  cost_accounting_standards_clause?: CodeDescription | null;
  cost_or_pricing_data?: CodeDescription | null;
  description?: string | null;
  dod_acquisition_program?: string | null;
  dod_transaction_number?: string | null;
  domestic_or_foreign_entity?: CodeDescription | null;
  epa_designated_product?: CodeDescription | null;
  evaluated_preference?: CodeDescription | null;
  fair_opportunity_limited_sources?: CodeDescription | null;
  fed_biz_opps?: CodeDescription | null;
  fiscal_year?: number | null;
  foreign_funding?: CodeDescription | null;
  funding_office?: OrganizationOfficePayload | null;
  government_furnished_property?: boolean | null;
  information_technology_commercial_item_category?: CodeDescription | null;
  inherently_governmental_functions?: CodeDescription | null;
  key?: string | null;
  legislative_mandates?: LegislativeMandates | null;
  local_area_set_aside?: boolean | null;
  major_program?: string | null;
  naics?: CodeDescription | null;
  naics_code?: string | null;
  number_of_actions?: number | null;
  number_of_offers_source?: string | null;
  obligated?: string | null;
  /** Obligations per federal fiscal year, oldest first. Returned only when named in `shape`. The API sends null for a contract with no dated transactions, which the client's shaped response reads as `[]`, as it does for every nested list. Requires Tango API 5.11.0. */
  obligations_by_fiscal_year?: FiscalYearObligation[] | null;
  officers?: AwardOfficers | null;
  parent_award?: ParentAwardReference | null;
  performance_based_service_acquisition?: CodeDescription | null;
  period_of_performance?: AwardPeriodOfPerformance | null;
  piid?: string | null;
  place_of_manufacture?: CodeDescription | null;
  place_of_performance?: PlaceOfPerformance | null;
  price_evaluation_percent_difference?: string | null;
  psc?: CodeDescription | null;
  psc_code?: string | null;
  purchase_card_as_payment_method?: boolean | null;
  recipient?: EntityBasic | null;
  recovered_materials_sustainability?: CodeDescription | null;
  research?: CodeDescription | null;
  sam_exception?: CodeDescription | null;
  set_aside?: CodeDescription | null;
  simplified_procedures_for_certain_commercial_items?: boolean | null;
  small_business_competitiveness_demonstration_program?: string | null;
  solicitation_identifier?: string | null;
  subawards_summary?: SubawardsSummary | null;
  subcontracting_plan?: CodeDescription | null;
  total_contract_value?: string | null;
  tradeoff_process?: CodeDescription | null;
  transactions?: AwardTransaction[] | null;
  type_of_set_aside_source?: string | null;
  undefinitized_action?: CodeDescription | null;
  vehicle?: ContractVehicle | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** A code and its description: the form most FPDS and choice fields take when expanded. */
export interface CodeDescription {
  code?: string | null;
  description?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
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
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Contract.competition`, `IDV.competition`, `Vehicle.awardees.competition`, and `Vehicle.awardees.orders.competition`. */
export interface Competition {
  contract_type?: CodeDescription | null;
  extent_competed?: CodeDescription | null;
  number_of_offers_received?: number | null;
  other_than_full_and_open_competition?: CodeDescription | null;
  solicitation_date?: Date | null;
  solicitation_identifier?: string | null;
  solicitation_procedures?: CodeDescription | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Legislative-mandate flags on an award: most are FPDS `{code, description}` choices, two are booleans. */
export interface LegislativeMandates {
  clinger_cohen_act_planning?: CodeDescription | null;
  construction_wage_rate_requirements?: CodeDescription | null;
  employment_eligibility_verification?: boolean | null;
  interagency_contracting_authority?: CodeDescription | null;
  labor_standards?: CodeDescription | null;
  materials_supplies_articles_equipment?: CodeDescription | null;
  other_statutory_authority?: CodeDescription | null;
  service_contract_inventory?: boolean | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * One entry of an award's `obligations_by_fiscal_year` expand (Tango API 5.11.0): the obligations dated in one federal fiscal year, rounded to cents.
 *
 * `obligated` arrives as a JSON number; the client's shaped response parses it to a decimal string, as it does every money field. A de-obligation nets against its own year, so a year can be zero or negative.
 */
export interface FiscalYearObligation {
  fiscal_year?: number | null;
  obligated?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Contract.officers`, `IDV.officers`, `Vehicle.awardees.officers`, `Vehicle.awardees.orders.officers`, and 1 more. */
export interface AwardOfficers {
  highly_compensated_officer_1_amount?: string | null;
  highly_compensated_officer_1_name?: string | null;
  highly_compensated_officer_2_amount?: string | null;
  highly_compensated_officer_2_name?: string | null;
  highly_compensated_officer_3_amount?: string | null;
  highly_compensated_officer_3_name?: string | null;
  highly_compensated_officer_4_amount?: string | null;
  highly_compensated_officer_4_name?: string | null;
  highly_compensated_officer_5_amount?: string | null;
  highly_compensated_officer_5_name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Reference to a parent award (IDV) (API `ParentAwardReference` schema). */
export interface ParentAwardReference {
  key?: string | null;
  piid?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Contract.period_of_performance`, `OTA.period_of_performance`, `OTIDV.period_of_performance`, and `Vehicle.awardees.orders.period_of_performance`. */
export interface AwardPeriodOfPerformance {
  current_end_date?: Date | null;
  start_date?: Date | null;
  ultimate_completion_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Place-of-performance payload (API `PlaceOfPerformance` schema). */
export interface PlaceOfPerformance {
  city_name?: string | null;
  country_code?: string | null;
  country_name?: string | null;
  state_code?: string | null;
  state_name?: string | null;
  zip_code?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Subaward rollup attached to a contract (API `SubawardsSummary` schema). */
export interface SubawardsSummary {
  count?: number | null;
  total_amount?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * One transaction on a contract, IDV, or OTA: an entry of an award's `transactions`, including an IDV's child awards' (`awards(key,transactions)`), or a row of `getContractTransactions()` or `listIdvTransactions()`.
 *
 * The `/transactions/` routes and the `transactions(...)` expand send the first five fields; the bare `transactions` field sends the whole FPDS record, which adds the rest, each only on the award types FPDS records it for.
 * The FPDS choice fields are `{code, description}` pairs: the `/transactions/` routes send `action_type` as the pair, and an award's `transactions` sends only the codes, so `description` is absent there.
 */
export interface AwardTransaction {
  action_type?: CodeDescription | null;
  description?: string | null;
  modification_number?: string | null;
  obligated?: string | null;
  transaction_date?: Date | null;
  approval_date?: Date | null;
  approved_by?: string | null;
  base_and_all_options_value?: string | null;
  /** Contracts and OTAs only. */
  base_and_exercised_options_value?: string | null;
  closed_by?: string | null;
  closed_date?: Date | null;
  closed_status?: boolean | null;
  contingency_humanitarian_or_peacekeeping_operation?: CodeDescription | null;
  created_by?: string | null;
  created_date?: Date | null;
  current_completion_date?: Date | null;
  domestic_or_foreign_entity?: CodeDescription | null;
  /** IDVs only. */
  last_date_to_order?: Date | null;
  last_modified_by?: string | null;
  last_modified_date?: Date | null;
  /** OTAs and OTIDVs only. */
  non_governmental_dollars?: string | null;
  purchase_card_as_payment_method?: boolean | null;
  /** FPDS's record status, such as `"F"` for final. */
  status?: string | null;
  /** IDVs only. */
  total_estimated_order_value?: string | null;
  transaction_number?: string | null;
  ultimate_completion_date?: Date | null;
  undefinitized_action?: CodeDescription | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Contract.vehicle` and `Vehicle.awardees.orders.vehicle`. */
export interface ContractVehicle {
  agency_id?: string | null;
  award_date?: Date | null;
  contract_type?: CodeDescription | null;
  description?: string[] | null;
  fiscal_year?: number | null;
  last_date_to_order?: Date | null;
  naics_code?: string | null;
  /** A display name for the vehicle: its SAM.gov title, else its program acronym, else its solicitation identifier. */
  name?: string | null;
  program_acronym?: string | null;
  psc_code?: string | null;
  set_aside?: CodeDescription | null;
  solicitation_date?: Date | null;
  solicitation_description?: string | null;
  solicitation_identifier?: string | null;
  solicitation_title?: string | null;
  type_of_idc?: CodeDescription | null;
  uuid?: string | null;
  vehicle_type?: CodeDescription | null;
  who_can_use?: CodeDescription | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
