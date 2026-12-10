import type { OrganizationOfficePayload } from "./Contract.js";

/**
 * SAM.gov exclusion (debarment) record (`/api/exclusions/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * `is_currently_excluded` is derived at query time from the activate/termination dates — use the `active` filter to select on it.
 */
export interface Exclusion {
  activate_date?: Date | null;
  additional_comments?: string | null;
  cage_code?: string | null;
  classification_type?: string | null;
  create_date?: Date | null;
  ct_code?: string | null;
  delisted_at?: Date | null;
  display_name?: string | null;
  dnb_open_data?: string | null;
  entity_name?: string | null;
  entity_uei?: string | null;
  evs_investigation_status?: string | null;
  excluding_agency_code?: string | null;
  excluding_agency_name?: string | null;
  exclusion_key?: string | null;
  exclusion_program?: string | null;
  exclusion_type?: string | null;
  first_name?: string | null;
  is_currently_excluded?: boolean | null;
  is_fascsa_order?: boolean | null;
  last_name?: string | null;
  middle_name?: string | null;
  more_locations?: Record<string, unknown> | null;
  npi?: string | null;
  organization?: OrganizationOfficePayload | null;
  organization_id?: string | null;
  prefix?: string | null;
  primary_address?: ExclusionAddress | null;
  references?: ExclusionReference | null;
  secondary_address?: ExclusionAddress | null;
  suffix?: string | null;
  termination_date?: Date | null;
  termination_type?: string | null;
  uei?: string | null;
  update_date?: Date | null;
  vessel_call_sign?: string | null;
  vessel_flag?: string | null;
  vessel_grt?: string | null;
  vessel_owner?: string | null;
  vessel_tonnage?: string | null;
  vessel_type?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Exclusion.primary_address` and `.secondary_address`, keyed as SAM.gov publishes it. */
export interface ExclusionAddress {
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  countryCode?: string | null;
  stateOrProvinceCode?: string | null;
  zipCode?: string | null;
  zipCodePlus4?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Exclusion.references`: SAM.gov's two references columns, keyed as SAM.gov publishes them. */
export interface ExclusionReference {
  exclusionName?: string | null;
  type?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
