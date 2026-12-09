import type { Department } from "./Department.js";
import type { AgencyRef } from "./Organization.js";

/**
 * A contracting office, from `listOffices()` and `getOffice()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client returns rows as the API sends them.
 */
export interface Office {
  agency?: AgencyRef | null;
  agency_code?: string | null;
  agency_name?: string | null;
  code?: string | null;
  department?: Department | null;
  department_code?: string | null;
  department_name?: string | null;
  name?: string | null;
  office_code?: string | null;
  office_name?: string | null;
  [key: string]: unknown;
}
