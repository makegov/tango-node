import type { AwardPeriodOfPerformance, OrganizationOfficePayload } from "./Contract.js";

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
  actual_vs_requested_contract?: string | null;
  actual_vs_requested_contract_capped?: string | null;
  actual_vs_requested_contract_capped_flag?: boolean | null;
  agency_code?: string | null;
  agency_name?: string | null;
  appendix?: BudgetAccountAppendix | null;
  appendix_pdf_url?: string | null;
  apportioned?: string | null;
  apportioned_to_enacted_pct?: string | null;
  apportioned_to_enacted_pct_capped?: string | null;
  apportioned_to_enacted_pct_capped_flag?: boolean | null;
  assistance_obligated?: string | null;
  assistance_outlayed?: string | null;
  assistance_share_capped_flag?: boolean | null;
  assistance_share_of_obligated?: string | null;
  assistance_share_of_obligated_capped?: string | null;
  attribution_confidence?: string | null;
  attribution_status?: string | null;
  ba_growth_next_year?: string | null;
  ba_growth_next_year_pct?: string | null;
  bea_category?: string | null;
  bureau_name?: string | null;
  contract_obligated?: string | null;
  contract_obligated_5yr_cagr?: string | null;
  contract_obligated_estimated?: string | null;
  contract_obligated_yoy_pct?: string | null;
  contract_outlayed?: string | null;
  contract_share_capped_flag?: boolean | null;
  contract_share_of_obligated?: string | null;
  contract_share_of_obligated_capped?: string | null;
  created?: Date | null;
  /** File A fiscal period (1-12) this account-year's figures run through; the latest fiscal year is partial until it reaches 12. Null when the row has no File A data. */
  data_through_period?: number | null;
  enacted_ba?: string | null;
  enacted_ba_5yr_cagr?: string | null;
  enacted_ba_yoy_pct?: string | null;
  enacted_to_requested_pct?: string | null;
  enacted_to_requested_pct_capped?: string | null;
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
  next_year_requested_ba?: string | null;
  obligated_to_apportioned_pct?: string | null;
  obligated_to_apportioned_pct_capped?: string | null;
  obligated_to_apportioned_pct_capped_flag?: boolean | null;
  obligated_to_enacted_pct?: string | null;
  obligated_to_enacted_pct_capped?: string | null;
  obligated_to_enacted_pct_capped_flag?: boolean | null;
  obligated_total?: string | null;
  obligated_yoy_pct?: string | null;
  on_off_budget?: string | null;
  organization?: OrganizationOfficePayload | null;
  organization_id?: string | null;
  outlayed_to_obligated_pct?: string | null;
  outlayed_to_obligated_pct_capped?: string | null;
  outlayed_to_obligated_pct_capped_flag?: boolean | null;
  outlayed_total?: string | null;
  requested_ba?: string | null;
  requested_contractual_services?: string | null;
  requested_personnel_share?: string | null;
  /** Source-data inconsistencies detected on this row; `[]` when the row is clean. */
  source_anomalies?: BudgetSourceAnomaly[] | null;
  subfunction_code?: string | null;
  top_contract_recipients?: string[] | null;
  top_grant_recipients?: string[] | null;
  unlinked_obligated?: string | null;
  unobligated_balance?: string | null;
  unobligated_pct?: string | null;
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
  request?: BudgetAccountAppendixRequest | null;
  subfunction_code?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `BudgetAccountAppendix.request`: the President's budget request by object class, each a decimal string. */
export interface BudgetAccountAppendixRequest {
  requested_contractual_services?: string | null;
  requested_equipment?: string | null;
  requested_grants_subsidies?: string | null;
  requested_insurance_claims?: string | null;
  requested_interest_dividends?: string | null;
  requested_investments_loans?: string | null;
  requested_land_structures?: string | null;
  requested_other_object_class?: string | null;
  requested_personnel_benefits?: string | null;
  requested_personnel_comp?: string | null;
  requested_printing?: string | null;
  requested_rent_communications_utilities?: string | null;
  requested_supplies_materials?: string | null;
  requested_total_from_object_class?: string | null;
  requested_transportation?: string | null;
  requested_travel?: string | null;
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
  fiscal_period?: number | null;
  piid?: string | null;
  parent_piid?: string | null;
  tas?: string | null;
  reporting_agency_id?: string | null;
  transaction_obligated_amount?: string | null;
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
  reported_value?: string | null;
  served_value?: string | null;
  likely_cause?: string | null;
  affected_fields?: string[] | null;
  message?: string | null;
  source?: BudgetSourceAnomalySource | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One row of `getBudgetAccountQuarters()`: a Treasury Account Symbol's obligations and outlays for one quarter of the account's fiscal year. */
export interface BudgetAccountQuarter {
  obligated_cumulative?: string | null;
  obligated_quarterly?: string | null;
  outlayed_cumulative?: string | null;
  outlayed_quarterly?: string | null;
  /** Such as `"FY26Q1"`. */
  period?: string | null;
  quarter?: number | null;
  quarterly_source?: string | null;
  tas?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * One row of `getBudgetAccountRecipients()`: one funding office's contract flow to one recipient from the account.
 *
 * `contracts` holds the largest of the recipient's contracts; when it was cut, `contracts_truncated` is true and `piids` lists every PIID.
 */
export interface BudgetAccountRecipient {
  contract_obligated?: string | null;
  contract_outlayed?: string | null;
  contracts?: BudgetFlowContract[] | null;
  contracts_truncated?: boolean | null;
  funding_office?: OrganizationOfficePayload | null;
  funding_organization_id?: string | null;
  n_contracts?: number | null;
  /** Sent only when `contracts_truncated` is true. */
  piids?: string[] | null;
  recipient?: BudgetRecipient | null;
  /** The recipient's UEI. */
  recipient_id?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * One row of `getEntityBudgetFlows()`: a federal account that paid the entity in a fiscal year, with the account's budget context.
 *
 * `contracts` holds the entity's largest contracts from the account; when it was cut, `contracts_truncated` is true and `piids` lists every PIID.
 */
export interface EntityBudgetFlow {
  account?: EntityBudgetFlowAccount | null;
  contract_obligated?: string | null;
  contract_outlayed?: string | null;
  contracts?: BudgetFlowContract[] | null;
  contracts_truncated?: boolean | null;
  federal_account_symbol?: string | null;
  fiscal_year?: number | null;
  funding_office?: OrganizationOfficePayload | null;
  funding_organization_id?: string | null;
  n_contracts?: number | null;
  /** Sent only when `contracts_truncated` is true. */
  piids?: string[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `EntityBudgetFlow.account`. */
export interface EntityBudgetFlowAccount {
  account_title?: string | null;
  agency_code?: string | null;
  agency_name?: string | null;
  bea_category?: string | null;
  bureau_name?: string | null;
  contract_share_of_obligated_capped?: string | null;
  enacted_ba?: string | null;
  obligated_total?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `BudgetAccountRecipient.recipient`. */
export interface BudgetRecipient {
  dba_name?: string | null;
  legal_business_name?: string | null;
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `BudgetAccountRecipient.contracts` and `EntityBudgetFlow.contracts`. */
export interface BudgetFlowContract {
  award_date?: Date | null;
  key?: string | null;
  naics_code?: string | null;
  obligated?: string | null;
  period_of_performance?: AwardPeriodOfPerformance | null;
  piid?: string | null;
  psc_code?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
