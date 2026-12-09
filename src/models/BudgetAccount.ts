import type { OrganizationOfficePayload } from "./Contract.js";

/**
 * Federal account x fiscal year budget rollup (`/api/budget/accounts/`), from `listBudgetAccounts()` and `getBudgetAccount()`.
 *
 * One row per `(federal_account_symbol, fiscal_year)` covering the full budget lifecycle (requested -> enacted -> apportioned -> obligated -> outlayed), pre-computed ratios + trends, the contract/assistance/unlinked breakdown, and request-vs-actual contract spend.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface BudgetAccount {
  /** Account category: `"budgetary"` or `"credit_financing"` today. Treat as an open string. */
  account_category?: string | null;
  account_narrative_excerpt?: string | null;
  account_title?: string | null;
  actual_vs_requested_contract?: number | null;
  actual_vs_requested_contract_capped?: number | null;
  actual_vs_requested_contract_capped_flag?: boolean | null;
  agency_code?: string | null;
  agency_name?: string | null;
  appendix?: BudgetAccountAppendix | null;
  appendix_pdf_url?: string | null;
  apportioned?: number | null;
  apportioned_to_enacted_pct?: number | null;
  apportioned_to_enacted_pct_capped?: number | null;
  apportioned_to_enacted_pct_capped_flag?: boolean | null;
  assistance_obligated?: number | null;
  assistance_outlayed?: number | null;
  assistance_share_capped_flag?: boolean | null;
  assistance_share_of_obligated?: number | null;
  assistance_share_of_obligated_capped?: number | null;
  attribution_confidence?: string | null;
  attribution_status?: string | null;
  ba_growth_next_year?: number | null;
  ba_growth_next_year_pct?: number | null;
  bea_category?: string | null;
  bureau_name?: string | null;
  contract_obligated?: number | null;
  contract_obligated_5yr_cagr?: number | null;
  contract_obligated_estimated?: number | null;
  contract_obligated_yoy_pct?: number | null;
  contract_outlayed?: number | null;
  contract_share_capped_flag?: boolean | null;
  contract_share_of_obligated?: number | null;
  contract_share_of_obligated_capped?: number | null;
  created?: Date | null;
  /** File A fiscal period (1-12) this account-year's figures run through; the latest fiscal year is partial until it reaches 12. Null when the row has no File A data. */
  data_through_period?: number | null;
  enacted_ba?: number | null;
  enacted_ba_5yr_cagr?: number | null;
  enacted_ba_yoy_pct?: number | null;
  enacted_to_requested_pct?: number | null;
  enacted_to_requested_pct_capped?: number | null;
  enacted_to_requested_pct_capped_flag?: boolean | null;
  federal_account_symbol?: string | null;
  fiscal_year?: number | null;
  id?: number | null;
  modified?: Date | null;
  n_contracts?: number | null;
  n_grants?: number | null;
  n_unique_contract_recipients?: number | null;
  n_unique_grant_recipients?: number | null;
  narratives?: BudgetAccountNarrative[] | null;
  next_year_requested_ba?: number | null;
  obligated_to_apportioned_pct?: number | null;
  obligated_to_apportioned_pct_capped?: number | null;
  obligated_to_apportioned_pct_capped_flag?: boolean | null;
  obligated_to_enacted_pct?: number | null;
  obligated_to_enacted_pct_capped?: number | null;
  obligated_to_enacted_pct_capped_flag?: boolean | null;
  obligated_total?: number | null;
  obligated_yoy_pct?: number | null;
  on_off_budget?: string | null;
  organization?: OrganizationOfficePayload | null;
  organization_id?: string | null;
  outlayed_to_obligated_pct?: number | null;
  outlayed_to_obligated_pct_capped?: number | null;
  outlayed_to_obligated_pct_capped_flag?: boolean | null;
  outlayed_total?: number | null;
  requested_ba?: number | null;
  requested_contractual_services?: number | null;
  requested_personnel_share?: number | null;
  /** Source-data inconsistencies detected on this row; `[]` when the row is clean. */
  source_anomalies?: BudgetSourceAnomaly[] | null;
  subfunction_code?: string | null;
  top_contract_recipients?: string[] | null;
  top_grant_recipients?: string[] | null;
  unlinked_obligated?: number | null;
  unobligated_balance?: number | null;
  unobligated_pct?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `BudgetAccount.appendix`. */
export interface BudgetAccountAppendix {
  agency_code?: string | null;
  appendix_granule_id?: string | null;
  appendix_pdf_url?: string | null;
  federal_account_symbol?: string | null;
  fiscal_year?: number | null;
  has_object_classification?: boolean | null;
  has_program_financing?: boolean | null;
  n_program_activities?: number | null;
  narrative_length?: number | null;
  on_off_budget?: string | null;
  request?: Record<string, number | null> | null;
  subfunction_code?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `BudgetAccount.narratives`. */
export interface BudgetAccountNarrative {
  account_code?: string | null;
  account_heading?: string | null;
  agency_code?: string | null;
  agency_title?: string | null;
  appropriations_length?: number | null;
  appropriations_text?: string | null;
  budget_year?: number | null;
  bureau_title?: string | null;
  date_issued?: Date | null;
  federal_account_symbol?: string | null;
  fiscal_year?: number | null;
  fund_type?: string | null;
  granule_id?: string | null;
  granule_title?: string | null;
  narrative_id?: string | null;
  narrative_length?: number | null;
  narrative_text?: string | null;
  notes?: string[] | null;
  on_off_budget?: string | null;
  source_url?: string | null;
  subaccount_code?: string | null;
  subfunction_code?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One FY-specific File C source row behind a {@link BudgetSourceAnomaly}. Every property is optional. */
export interface BudgetSourceAnomalyRow {
  fiscal_period?: number | string | null;
  piid?: string | null;
  parent_piid?: string | null;
  tas?: string | null;
  reporting_agency_id?: string | null;
  transaction_obligated_amount?: number | string | null;
  file_c_source?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** Where a {@link BudgetSourceAnomaly} was observed in the upstream spending data. */
export interface BudgetSourceAnomalySource {
  dataset?: string | null;
  fiscal_year?: number | null;
  rows?: BudgetSourceAnomalyRow[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * A source-data inconsistency the API detected on a budget account row, and what it did about it.
 *
 * `action` is `"capped"` when a served value was clamped to its bound (`reported_value` is what the source said, `served_value` is what the row carries), or `"flagged"` when the value is served as reported and only annotated.
 * `code` is an open string: today's codes are `contract_exceeds_obligations`, `assistance_exceeds_obligations`, and `contract_without_obligations`, and more may be added without notice.
 * Every property is optional and may be null.
 */
export interface BudgetSourceAnomaly {
  code?: string | null;
  field?: string | null;
  bound_field?: string | null;
  action?: "capped" | "flagged" | (string & {}) | null;
  reported_value?: number | string | null;
  served_value?: number | string | null;
  likely_cause?: string | null;
  affected_fields?: string[] | null;
  message?: string | null;
  source?: BudgetSourceAnomalySource | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
