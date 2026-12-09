import type { OrganizationOfficePayload } from "./Contract.js";

/**
 * A federal IT investment from ITDashboard.gov, from `listItDashboard()` and `getItDashboard()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface ITDashboardInvestment {
  agency_code?: number | null;
  agency_name?: string | null;
  bureau_code?: number | null;
  bureau_name?: string | null;
  business_case_html?: string | null;
  cio_evaluation?: Record<string, unknown>[] | null;
  contracts?: Record<string, unknown>[] | null;
  cost_pools_towers?: Record<string, unknown>[] | null;
  details?: ITDashboardInvestmentDetails | null;
  funding?: ITDashboardInvestmentFunding | null;
  funding_sources?: Record<string, unknown>[] | null;
  investment_title?: string | null;
  operational_analysis?: Record<string, unknown>[] | null;
  organization?: OrganizationOfficePayload | null;
  organization_id?: string | null;
  part_of_it_portfolio?: string | null;
  performance_actual?: Record<string, unknown>[] | null;
  performance_metrics?: Record<string, unknown>[] | null;
  projects?: Record<string, unknown>[] | null;
  type_of_investment?: string | null;
  uii?: string | null;
  updated_time?: Date | null;
  url?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `ITDashboardInvestment.details`. Its four code fields come from an untyped JSON column, so each arrives as a string or a number. */
export interface ITDashboardInvestmentDetails {
  business_case_url?: string | null;
  change_in_status?: string | null;
  current_uii?: string | null;
  investment_description?: string | null;
  it_infrastructure_and_management_type?: string | number | null;
  last_updated?: Date | null;
  mission_delivery_and_management_support_area?: string | number | null;
  mission_support_investment_categories?: string | null;
  national_security_system_identifier?: string | number | null;
  previous_uii?: string | null;
  public_urls?: string | null;
  shared_services_category?: string | null;
  shared_services_identifier?: string | number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `ITDashboardInvestment.funding`. */
export interface ITDashboardInvestmentFunding {
  fy2020_contribution?: string | null;
  fy2020_internal_funding?: string | null;
  fy2021_contribution?: string | null;
  fy2021_internal_funding?: string | null;
  fy2022_contribution?: string | null;
  fy2022_internal_funding?: string | null;
  fy2023_contribution?: string | null;
  fy2023_internal_funding?: string | null;
  fy2024_contribution?: string | null;
  fy2024_internal_funding?: string | null;
  fy2025_contribution?: string | null;
  fy2025_internal_funding?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
