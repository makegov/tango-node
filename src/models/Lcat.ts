import type { CodeDescription } from "./Contract.js";
import type { EntityRef } from "./Subaward.js";

/**
 * A labor category rate from GSA CALC, from `listLcats()`, `listEntityLcats()`, and `listIdvLcats()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client returns rows as the API sends them, so dates are ISO strings and decimals are JSON numbers.
 */
export interface Lcat {
  business_size?: CodeDescription | null;
  category?: string | null;
  contract_end?: string | null;
  contract_start?: string | null;
  current_price?: number | null;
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
  [key: string]: unknown;
}

/** The payload of `Lcat.idv`. */
export interface LcatIdv {
  award_date?: string | null;
  key?: string | null;
  piid?: string | null;
  [key: string]: unknown;
}
