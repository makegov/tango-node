import type { WireValues } from "./values.js";
import type {
  AwardPeriodOfPerformance,
  CodeDescription,
  FiscalYearObligation,
  OrganizationOfficePayload,
  ParentAwardReference,
  PlaceOfPerformance,
} from "./Contract.js";
import type { EntityBasic } from "./Entity.js";

/**
 * An Other Transaction agreement (OTA), from `listOtas()`, `getOta()`, `listOtidvAwards()`, and `listEntityOtas()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client returns rows as the API sends them, so dates are ISO strings and decimals are JSON numbers.
 */
export interface OTA {
  award_date?: string | null;
  award_type?: CodeDescription | string | null;
  awarding_office?: OrganizationOfficePayload | null;
  base_and_exercised_options_value?: number | null;
  consortia?: string | null;
  consortia_uei?: string | null;
  description?: string | null;
  dod_acquisition_program?: string | null;
  extent_competed?: CodeDescription | string | null;
  fiscal_year?: number | null;
  funding_office?: OrganizationOfficePayload | null;
  key?: string | null;
  non_governmental_dollars?: number | null;
  non_traditional_government_contractor_participation?: string | null;
  obligated?: number | null;
  obligations_by_fiscal_year?: FiscalYearObligation<WireValues>[] | null;
  parent_award?: ParentAwardReference | null;
  parent_award_modification_number?: string | null;
  period_of_performance?: AwardPeriodOfPerformance<WireValues> | null;
  piid?: string | null;
  place_of_performance?: PlaceOfPerformance | null;
  psc?: CodeDescription | null;
  psc_code?: string | null;
  recipient?: EntityBasic | null;
  total_contract_value?: number | null;
  transactions?: OTATransaction[] | null;
  type_of_ot_agreement?: CodeDescription | string | null;
  [key: string]: unknown;
}

/** One entry of `OTA.transactions` and `OTIDV.transactions`. */
export interface OTATransaction {
  action_type?: string | null;
  description?: string | null;
  modification_number?: string | null;
  obligated?: number | null;
  transaction_date?: string | null;
  [key: string]: unknown;
}
