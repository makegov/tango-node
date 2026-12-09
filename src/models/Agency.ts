import type { Department } from "./Department.js";

/**
 * An agency, from `listAgencies()` and `getAgency()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Agency {
  abbreviation?: string | null;
  code?: string | null;
  department?: Department | null;
  name?: string | null;
  [key: string]: unknown;
}
