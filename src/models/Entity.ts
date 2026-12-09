import type { CodeDescription } from "./Contract.js";

/** A minimal entity reference in nested contexts, such as an award's `recipient`. */
export interface EntityBasic {
  cage?: string | null;
  cage_code?: string | null;
  display_name?: string | null;
  legal_business_name?: string | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * An entity registered in SAM.gov, from `listEntities()` and `getEntity()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Entity {
  additional_website?: string | null;
  business_types?: CodeDescription[] | null;
  cage_code?: string | null;
  capabilities?: string | null;
  capabilities_link?: string | null;
  congressional_district?: string | null;
  country_of_incorporation?: CodeDescription | null;
  county?: string | null;
  current_principals?: string | null;
  dba_name?: string | null;
  description?: string | null;
  display_name?: string | null;
  dodaac?: string | null;
  email_address?: string | null;
  entity_division_name?: string | null;
  entity_division_number?: string | null;
  entity_start_date?: string | null;
  entity_structure?: CodeDescription | null;
  entity_type?: CodeDescription | null;
  entity_url?: string | null;
  evs_source?: string | null;
  exclusion_status_flag?: string | null;
  exclusion_url?: string | null;
  federal_obligations?: FederalObligations | null;
  fiscal_year_end_close_date?: string | null;
  g2x_about?: string | null;
  g2x_ai_summary?: string | null;
  g2x_employee_count?: string | null;
  highest_owner?: EntityOwner | null;
  immediate_owner?: EntityOwner | null;
  keywords?: string | null;
  last_update_date?: Date | null;
  legal_business_name?: string | null;
  mailing_address?: EntityMailingAddress | null;
  naics_codes?: EntityNaicsCode[] | null;
  naics_small_codes?: string[] | null;
  non_fed_govt_certifications?: string | null;
  organization_structure?: CodeDescription | null;
  past_performance?: EntityPastPerformance | null;
  physical_address?: EntityPhysicalAddress | null;
  primary_naics?: string | null;
  profit_structure?: CodeDescription | null;
  psc_codes?: string[] | null;
  public_display_flag?: boolean | null;
  purpose_of_registration?: CodeDescription | null;
  registered?: boolean | null;
  registration_status?: boolean | null;
  relationships?: EntityRelationship[] | null;
  sam_activation_date?: Date | null;
  sam_expiration_date?: Date | null;
  sam_registration_date?: Date | null;
  sba_business_types?: EntitySbaBusinessType[] | null;
  special_equip_material?: string | null;
  state_of_incorporation?: CodeDescription | null;
  submission_date?: Date | null;
  uei?: string | null;
  uei_creation_date?: Date | null;
  uei_expiration_date?: Date | null;
  uei_status?: boolean | null;
  uuid?: string | null;
  workforce?: EntityWorkforce | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Entity.federal_obligations` and `Naics.federal_obligations`. */
export interface FederalObligations {
  active?: FederalObligationTotals | null;
  total?: FederalObligationTotals | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The totals in `FederalObligations.active` and `.total`; the subaward and IDV figures come on entities only. */
export interface FederalObligationTotals {
  awards_count?: number | null;
  awards_obligated?: number | null;
  idv_count?: number | null;
  subawards_count?: number | null;
  subawards_obligated?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Entity.highest_owner` and `Entity.immediate_owner`. */
export interface EntityOwner {
  cage_code?: string | null;
  legal_business_name?: string | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Entity.mailing_address`. */
export interface EntityMailingAddress {
  address_line1?: string | null;
  address_line2?: string | null;
  city?: string | null;
  country_code?: string | null;
  country_name?: string | null;
  county?: string | null;
  county_code?: string | null;
  fips_code?: string | null;
  state_or_province_code?: string | null;
  zip_code?: string | null;
  zip_code_plus4?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Entity.naics_codes`. */
export interface EntityNaicsCode {
  code?: string | null;
  sba_small_business?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Entity.past_performance`. */
export interface EntityPastPerformance {
  summary?: EntityPastPerformanceSummary | null;
  top_agencies?: EntityPastPerformanceAgency[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `EntityPastPerformance.summary`. */
export interface EntityPastPerformanceSummary {
  agency_count?: number | null;
  naics_count?: number | null;
  psc_count?: number | null;
  total_awards?: number | null;
  total_obligated?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `EntityPastPerformance.top_agencies`. */
export interface EntityPastPerformanceAgency {
  agency_code?: string | null;
  agency_name?: string | null;
  awards_count?: number | null;
  department_code?: string | null;
  department_name?: string | null;
  obligations?: number | null;
  top_naics?: number[] | null;
  top_psc?: string[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Entity.physical_address`. */
export interface EntityPhysicalAddress {
  address_line1?: string | null;
  address_line2?: string | null;
  city?: string | null;
  country_code?: string | null;
  country_name?: string | null;
  county?: string | null;
  county_code?: string | null;
  fips_code?: string | null;
  state_or_province_code?: string | null;
  zip_code?: string | null;
  zip_code_plus4?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Entity.relationships`. */
export interface EntityRelationship {
  confidence?: string | null;
  display_name?: string | null;
  relation?: string | null;
  source?: string | null;
  type?: string | null;
  uei?: string | null;
  verification_method?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Entity.sba_business_types`. */
export interface EntitySbaBusinessType {
  code?: string | null;
  description?: string | null;
  entry_date?: Date | null;
  exit_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Entity.workforce`. */
export interface EntityWorkforce {
  last_verified?: string | null;
  location_count?: number | null;
  locations?: string[] | null;
  number_of_employees?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
