import type {
  AwardOfficers,
  AwardTransaction,
  CodeDescription,
  Competition,
  FiscalYearObligation,
  LegislativeMandates,
  OrganizationOfficePayload,
  ParentAwardReference,
  PlaceOfPerformance,
  SubawardsSummary,
} from "./Contract.js";
import type { EntityBasic } from "./Entity.js";

/**
 * An indefinite-delivery vehicle (IDV), from `listIdvs()`, `getIdv()`, `listIdvChildIdvs()`, `listVehicleAwardees()`, and `listEntityIdvs()`.
 *
 * Every field is optional: the shape decides which ones the API returns.
 */
export interface IDV {
  award_date?: Date | null;
  awarding_office?: OrganizationOfficePayload | null;
  awards?: IDVAward[] | null;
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
  email_address?: string | null;
  epa_designated_product?: CodeDescription | null;
  evaluated_preference?: CodeDescription | null;
  fair_opportunity_limited_sources?: CodeDescription | null;
  fed_biz_opps?: CodeDescription | null;
  fee_range_lower_value?: string | null;
  fee_range_upper_value?: string | null;
  fiscal_year?: number | null;
  fixed_fee_value?: string | null;
  foreign_funding?: CodeDescription | null;
  funding_office?: OrganizationOfficePayload | null;
  government_furnished_property?: boolean | null;
  gsa_elibrary?: IDVGsaElibrary | null;
  idv_type?: CodeDescription | null;
  idv_website?: string | null;
  inherently_governmental_functions?: CodeDescription | null;
  key?: string | null;
  legislative_mandates?: LegislativeMandates | null;
  local_area_set_aside?: boolean | null;
  major_program?: string | null;
  multiple_or_single_award_idv?: CodeDescription | null;
  naics?: CodeDescription | null;
  naics_code?: string | null;
  number_of_actions?: number | null;
  number_of_offers_source?: string | null;
  obligated?: string | null;
  /** The API always sends null on an IDV (read as `[]` by the client's shaped response), because an IDV's transactions report a running lifetime total rather than each action's obligation. Accepted in `shape` for parity with contracts. Requires Tango API 5.11.0. */
  obligations_by_fiscal_year?: FiscalYearObligation[] | null;
  officers?: AwardOfficers | null;
  ordering_procedure?: string | null;
  parent_award?: ParentAwardReference | null;
  performance_based_service_acquisition?: CodeDescription | null;
  period_of_performance?: IDVPeriodOfPerformance | null;
  piid?: string | null;
  place_of_performance?: PlaceOfPerformance | null;
  program_acronym?: string | null;
  psc?: CodeDescription | null;
  psc_code?: string | null;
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
  total_estimated_order_value?: string | null;
  tradeoff_process?: CodeDescription | null;
  transactions?: AwardTransaction[] | null;
  type_of_fee_for_use_of_service?: string | null;
  type_of_idc?: CodeDescription | null;
  undefinitized_action?: CodeDescription | null;
  vehicle_uuid?: string | null;
  who_can_use?: CodeDescription | null;
  /** Present on `listVehicleAwardees()` rows, with the four rollups below; the IDV routes key IDVs by `key`. */
  uuid?: string | null;
  title?: string | null;
  order_count?: number | null;
  idv_obligations?: string | null;
  idv_contracts_value?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `IDV.awards` and `Vehicle.awardees.awards`. */
export interface IDVAward {
  award_date?: Date | null;
  base_and_exercised_options_value?: string | null;
  description?: string | null;
  fiscal_year?: number | null;
  key?: string | null;
  naics_code?: string | null;
  obligated?: string | null;
  piid?: string | null;
  psc_code?: string | null;
  total_contract_value?: string | null;
  transactions?: AwardTransaction[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `IDV.gsa_elibrary` and `Vehicle.awardees.gsa_elibrary`. */
export interface IDVGsaElibrary {
  /** Whether GSA still lists the contract and its current option period ends today or later. */
  active?: boolean | null;
  contract_number?: string | null;
  cooperative_purchasing?: boolean | null;
  current_option_period_end_date?: Date | null;
  /** When GSA stopped listing the contract on eLibrary; null while it is still listed. */
  delisted_on?: Date | null;
  disaster_recovery_purchasing?: boolean | null;
  external_id?: string | null;
  extracted_text?: string | null;
  file_urls?: string[] | null;
  /** Whether GSA still lists the contract on eLibrary. */
  listed?: boolean | null;
  schedule?: string | null;
  sins?: string[] | null;
  source_data?: Record<string, unknown> | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `IDV.period_of_performance` and `Vehicle.awardees.period_of_performance`. */
export interface IDVPeriodOfPerformance {
  last_date_to_order?: Date | null;
  start_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
