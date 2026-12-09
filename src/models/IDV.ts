import type {
  AwardNaics,
  AwardOfficers,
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
  commercial_item_acquisition_procedures?: string | null;
  competition?: Competition | null;
  consolidated_contract?: string | null;
  contingency_humanitarian_or_peacekeeping_operation?: string | null;
  contract_bundling?: string | null;
  contract_financing?: string | null;
  cost_accounting_standards_clause?: string | null;
  cost_or_pricing_data?: string | null;
  description?: string | null;
  dod_acquisition_program?: string | null;
  dod_transaction_number?: number | string | null;
  domestic_or_foreign_entity?: string | null;
  email_address?: string | null;
  epa_designated_product?: string | null;
  evaluated_preference?: string | null;
  fair_opportunity_limited_sources?: string | null;
  fed_biz_opps?: string | null;
  fee_range_lower_value?: number | string | null;
  fee_range_upper_value?: number | string | null;
  fiscal_year?: number | null;
  fixed_fee_value?: string | null;
  foreign_funding?: string | null;
  funding_office?: OrganizationOfficePayload | null;
  government_furnished_property?: string | null;
  gsa_elibrary?: IDVGsaElibrary | null;
  idv_type?: CodeDescription | string | null;
  idv_website?: string | null;
  inherently_governmental_functions?: string | null;
  key?: string | null;
  legislative_mandates?: LegislativeMandates | null;
  local_area_set_aside?: string | null;
  major_program?: string | null;
  multiple_or_single_award_idv?: CodeDescription | string | null;
  naics?: AwardNaics | null;
  naics_code?: number | null;
  number_of_actions?: number | string | null;
  number_of_offers_source?: string | null;
  obligated?: string | null;
  /** The API always sends null on an IDV (read as `[]` by the client's shaped response), because an IDV's transactions report a running lifetime total rather than each action's obligation. Accepted in `shape` for parity with contracts. Requires Tango API 5.11.0. */
  obligations_by_fiscal_year?: FiscalYearObligation[] | null;
  officers?: AwardOfficers | null;
  ordering_procedure?: string | null;
  parent_award?: ParentAwardReference | null;
  performance_based_service_acquisition?: string | null;
  period_of_performance?: IDVPeriodOfPerformance | null;
  piid?: string | null;
  place_of_performance?: PlaceOfPerformance | null;
  program_acronym?: string | null;
  psc?: CodeDescription | null;
  psc_code?: string | null;
  recipient?: EntityBasic | null;
  recovered_materials_sustainability?: string | null;
  research?: string | null;
  sam_exception?: string | null;
  set_aside?: CodeDescription | string | null;
  simplified_procedures_for_certain_commercial_items?: string | null;
  small_business_competitiveness_demonstration_program?: string | null;
  solicitation_identifier?: string | null;
  subawards_summary?: SubawardsSummary | null;
  subcontracting_plan?: string | null;
  total_contract_value?: string | null;
  total_estimated_order_value?: string | null;
  tradeoff_process?: string | null;
  transactions?: IDVTransaction[] | null;
  type_of_fee_for_use_of_service?: string | null;
  type_of_idc?: CodeDescription | string | null;
  undefinitized_action?: string | null;
  vehicle_uuid?: string | null;
  who_can_use?: string | null;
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
  naics_code?: number | null;
  obligated?: string | null;
  piid?: string | null;
  psc_code?: string | null;
  total_contract_value?: string | null;
  transactions?: Record<string, unknown>[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `IDV.gsa_elibrary` and `Vehicle.awardees.gsa_elibrary`. */
export interface IDVGsaElibrary {
  contract_number?: string | null;
  cooperative_purchasing?: boolean | null;
  disaster_recovery_purchasing?: boolean | null;
  external_id?: string | null;
  extracted_text?: string | null;
  file_urls?: string[] | null;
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

/** One entry of `IDV.transactions` and `Vehicle.awardees.transactions`. */
export interface IDVTransaction {
  action_type?: string | null;
  description?: string | null;
  modification_number?: string | null;
  obligated?: string | null;
  transaction_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
