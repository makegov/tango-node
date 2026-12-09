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
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface OTA {
  award_date?: Date | null;
  award_type?: CodeDescription | string | null;
  awarding_office?: OrganizationOfficePayload | null;
  base_and_exercised_options_value?: string | null;
  consortia?: boolean | null;
  consortia_uei?: string | null;
  description?: string | null;
  dod_acquisition_program?: string | null;
  extent_competed?: CodeDescription | string | null;
  fiscal_year?: number | null;
  funding_office?: OrganizationOfficePayload | null;
  key?: string | null;
  non_governmental_dollars?: string | null;
  non_traditional_government_contractor_participation?: string | null;
  obligated?: string | null;
  obligations_by_fiscal_year?: FiscalYearObligation[] | null;
  parent_award?: ParentAwardReference | null;
  parent_award_modification_number?: string | null;
  period_of_performance?: AwardPeriodOfPerformance | null;
  piid?: string | null;
  place_of_performance?: PlaceOfPerformance | null;
  psc?: CodeDescription | null;
  psc_code?: string | null;
  recipient?: EntityBasic | null;
  total_contract_value?: string | null;
  transactions?: OTATransaction[] | null;
  type_of_ot_agreement?: CodeDescription | string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `OTA.transactions` and `OTIDV.transactions`. */
export interface OTATransaction {
  action_type?: string | null;
  description?: string | null;
  modification_number?: string | null;
  obligated?: string | null;
  transaction_date?: Date | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
