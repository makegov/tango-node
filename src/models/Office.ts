import type { Department } from "./Department.js";
import type { AgencyRef } from "./Organization.js";

/**
 * A contracting office, from `listOffices()` and `getOffice()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Office {
  agency?: AgencyRef | null;
  agency_code?: string | null;
  agency_name?: string | null;
  code?: string | null;
  department?: Department | null;
  department_code?: number | null;
  department_name?: string | null;
  name?: string | null;
  office_code?: string | null;
  office_name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
