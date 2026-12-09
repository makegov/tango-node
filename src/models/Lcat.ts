import type { CodeDescription } from "./Contract.js";
import type { EntityRef } from "./Subaward.js";

/**
 * A labor category rate from GSA CALC, from `listLcats()`, `listEntityLcats()`, and `listIdvLcats()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Lcat {
  business_size?: CodeDescription | null;
  category?: string | null;
  contract_end?: Date | null;
  contract_start?: Date | null;
  current_price?: string | null;
  education_level?: string | null;
  experience_range?: string | null;
  idv?: LcatIdv | null;
  labor_category?: string | null;
  min_years_experience?: number | null;
  recipient?: EntityRef | null;
  schedule?: string | null;
  security_clearance?: string | null;
  sin?: string | null;
  subcategory?: string | null;
  uuid?: string | null;
  worksite?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Lcat.idv`. */
export interface LcatIdv {
  award_date?: Date | null;
  key?: string | null;
  piid?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
