import type {
  AwardOfficers,
  AwardPeriodOfPerformance,
  CodeDescription,
  Competition,
  AwardTransaction,
  ContractVehicle,
  FiscalYearObligation,
  LegislativeMandates,
  OrganizationOfficePayload,
  ParentAwardReference,
  PlaceOfPerformance,
  SubawardsSummary,
} from "./Contract.js";
import type { EntityBasic } from "./Entity.js";
import type { IDVAward, IDVGsaElibrary, IDVPeriodOfPerformance } from "./IDV.js";
import type {
  OpportunityAgency,
  OpportunityAward,
  OpportunityContact,
  OpportunityDepartment,
  OpportunityLatestNotice,
  OpportunityMeta,
  OpportunityNoticeHistoryEntry,
  OpportunityPlaceOfPerformance,
} from "./Opportunity.js";

/**
 * A contract vehicle, from `listVehicles()` and `getVehicle()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Vehicle {
  agency_details?: VehicleAgencyDetails | null;
  agency_id?: string | null;
  award_date?: Date | null;
  /** @deprecated Same value as `order_winner_count`; the API removes this alias at its next major version. */
  awardee_count?: number | null;
  awardees?: VehicleAwardee[] | null;
  competition_details?: VehicleCompetitionDetails | null;
  contract_type?: CodeDescription | null;
  description?: string[] | null;
  descriptions?: string[] | null;
  fiscal_year?: number | null;
  /** Number of distinct companies holding one of the vehicle's IDVs. */
  holder_count?: number | null;
  idv_count?: number | null;
  is_synthetic_solicitation?: boolean | null;
  last_date_to_order?: Date | null;
  latest_award_date?: Date | null;
  metrics?: VehicleMetrics | null;
  naics_code?: string | null;
  name?: string | null;
  opportunity?: VehicleOpportunity | null;
  opportunity_id?: string | null;
  order_count?: number | null;
  /** Number of distinct companies that have won a task order under the vehicle. */
  order_winner_count?: number | null;
  organization?: OrganizationOfficePayload | null;
  organization_id?: string | null;
  program_acronym?: string | null;
  psc_code?: string | null;
  set_aside?: CodeDescription | null;
  solicitation_date?: Date | null;
  solicitation_description?: string | null;
  solicitation_identifier?: string | null;
  solicitation_title?: string | null;
  total_obligated?: string | null;
  type_of_idc?: CodeDescription | null;
  uuid?: string | null;
  vehicle_contracts_value?: string | null;
  vehicle_obligations?: string | null;
  vehicle_type?: CodeDescription | null;
  who_can_use?: CodeDescription | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Vehicle.competition_details`: the most common value of each competition column across the vehicle's IDVs, and the first and latest solicitation dates. */
export interface VehicleCompetitionDetails {
  commercial_item_acquisition_procedures?: CodeDescription | null;
  evaluated_preference?: CodeDescription | null;
  extent_competed?: CodeDescription | null;
  most_recent_solicitation_date?: Date | null;
  number_of_offers_received?: number | null;
  original_solicitation_date?: Date | null;
  other_than_full_and_open_competition?: CodeDescription | null;
  set_aside?: CodeDescription | null;
  simplified_procedures_for_certain_commercial_items?: boolean | null;
  small_business_competitiveness_demonstration_program?: string | null;
  solicitation_identifier?: string | null;
  solicitation_procedures?: CodeDescription | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Vehicle.awardees`. */
export interface VehicleAwardee {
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
  obligations_by_fiscal_year?: FiscalYearObligation[] | null;
  officers?: AwardOfficers | null;
  ordering_procedure?: string | null;
  orders?: VehicleAwardeeOrder[] | null;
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
  title?: string | null;
  total_contract_value?: string | null;
  total_estimated_order_value?: string | null;
  tradeoff_process?: CodeDescription | null;
  transactions?: AwardTransaction[] | null;
  type_of_fee_for_use_of_service?: string | null;
  type_of_idc?: CodeDescription | null;
  undefinitized_action?: CodeDescription | null;
  uuid?: string | null;
  vehicle_uuid?: string | null;
  who_can_use?: CodeDescription | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Vehicle.awardees.orders`. */
export interface VehicleAwardeeOrder {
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

/** The payload of `Vehicle.opportunity`. */
export interface VehicleOpportunity {
  active?: boolean | null;
  agency?: OpportunityAgency | null;
  agency_id?: string | null;
  archive_date?: Date | null;
  attachments?: VehicleOpportunityAttachment[] | null;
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

/** One entry of `Vehicle.opportunity.attachments`. */
export interface VehicleOpportunityAttachment {
  attachment_id?: string | null;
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

/** The payload of `Vehicle.agency_details`. The API sends each office as an object on some rows and as that object's JSON text on others; the client parses both. */
export interface VehicleAgencyDetails {
  awarding_office?: OrganizationOfficePayload | null;
  funding_office?: OrganizationOfficePayload | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Vehicle.metrics`. */
export interface VehicleMetrics {
  avg_offers_received?: string | null;
  avg_order_value?: string | null;
  award_concentration_hhi?: string | null;
  competed_rate?: string | null;
  days_since_last_order?: number | null;
  max_order_value?: string | null;
  obligation_to_ceiling_ratio?: string | null;
  order_concentration_hhi?: string | null;
  recent_obligations_24mo?: string | null;
  recent_orders_24mo?: number | null;
  top_recipient_share?: string | null;
  using_agency_count?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
