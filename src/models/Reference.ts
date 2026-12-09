import type { FederalObligations } from "./Entity.js";

/**
 * A NAICS code, from `listNaics()` and `getNaics()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Naics {
  code?: number | null;
  description?: string | null;
  federal_obligations?: FederalObligations | null;
  size_standards?: NaicsSizeStandards | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Naics.size_standards`. */
export interface NaicsSizeStandards {
  employee_limit?: number | string | null;
  revenue_limit?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A product and service code (PSC), from `listPsc()` and `getPsc()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Psc {
  category?: string | null;
  code?: string | null;
  current?: PscCurrent | null;
  historical?: PscHistorical[] | null;
  level_1_category?: string | null;
  level_1_category_code?: number | null;
  level_2_category?: string | null;
  level_2_category_code?: string | null;
  parent?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Psc.current`. */
export interface PscCurrent {
  active?: boolean | null;
  description?: string | null;
  end_date?: string | null;
  excludes?: string | null;
  includes?: string | null;
  name?: string | null;
  start_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Psc.historical`. */
export interface PscHistorical {
  active?: boolean | null;
  description?: string | null;
  end_date?: Date | null;
  excludes?: string | null;
  includes?: string | null;
  name?: string | null;
  start_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A GSA Multiple Award Schedule special item number (SIN), from `listMasSins()` and `getMasSin()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface MasSin {
  description?: string | null;
  expiration_date?: string | null;
  large_category_code?: string | null;
  large_category_name?: string | null;
  naics_codes?: string[] | null;
  olm?: boolean | null;
  psc_code?: string | null;
  service_comm_code?: string | null;
  set_aside_code?: string | null;
  sin?: string | null;
  state_local?: boolean | null;
  sub_category_code?: string | null;
  sub_category_name?: string | null;
  tdr?: boolean | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A SAM.gov business type, from `listBusinessTypes()` and `getBusinessType()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface BusinessType {
  code?: string | null;
  name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * An assistance listing (CFDA program), from `listAssistanceListings()` and `getAssistanceListing()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface AssistanceListing {
  applicant_eligibility?: string | null;
  archived_date?: Date | null;
  benefit_eligibility?: string | null;
  number?: string | null;
  objectives?: string | null;
  popular_name?: string | null;
  published_date?: Date | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
