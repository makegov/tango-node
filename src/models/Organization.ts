/**
 * An organization in the agency, department, and office hierarchy, from `listOrganizations()` and `getOrganization()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Organization {
  aac_code?: string | null;
  agency?: AgencyRef | null;
  ancestors?: OrganizationAncestor[] | null;
  budget_appropriation?: OrganizationBudgetAppropriation | null;
  budget_spending?: OrganizationBudgetSpending | null;
  canonical_code?: string | null;
  cgac?: string | null;
  children?: OrganizationRef[] | null;
  code?: string | null;
  department?: AgencyRef | null;
  description?: string | null;
  end_date?: string | null;
  fh_key?: string | null;
  fpds_code?: string | null;
  fpds_org_id?: string | null;
  full_parent_path_name?: string | null;
  is_active?: boolean | null;
  key?: string | null;
  l1_fh_key?: string | null;
  l2_fh_key?: string | null;
  l3_fh_key?: string | null;
  l4_fh_key?: string | null;
  l5_fh_key?: string | null;
  l6_fh_key?: string | null;
  l7_fh_key?: string | null;
  l8_fh_key?: string | null;
  level?: number | null;
  logo?: string | null;
  mod_status?: string | null;
  name?: string | null;
  obligation_rank?: number | null;
  obligations?: string | null;
  parent?: OrganizationRef | null;
  parent_fh_key?: string | null;
  short_name?: string | null;
  start_date?: Date | null;
  summary?: string | null;
  total_obligations?: string | null;
  tree_obligations?: string | null;
  type?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Organization.agency`, `Organization.department`, and `Office.agency`. */
export interface AgencyRef {
  abbreviation?: string | null;
  code?: string | null;
  name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Organization.ancestors`. */
export interface OrganizationAncestor {
  fh_key?: string | null;
  level?: number | null;
  name?: string | null;
  short_name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Organization.budget_appropriation`. */
export interface OrganizationBudgetAppropriation {
  cgac?: string | null;
  fiscal_year?: number | null;
  n_accounts?: number | null;
  scope?: string | null;
  summary?: Record<string, unknown> | null;
  top_accounts?: Record<string, unknown>[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Organization.budget_spending`. */
export interface OrganizationBudgetSpending {
  fiscal_year?: number | null;
  n_orgs_in_rollup?: number | null;
  organization_id?: string | null;
  summary?: Record<string, unknown> | null;
  top_accounts?: Record<string, unknown>[] | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Organization.children` and `Organization.parent`. */
export interface OrganizationRef {
  cgac?: string | null;
  code?: string | null;
  fh_key?: string | null;
  is_active?: boolean | null;
  key?: string | null;
  level?: number | null;
  name?: string | null;
  short_name?: string | null;
  type?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
