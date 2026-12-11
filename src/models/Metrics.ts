import type { CodeDescription } from "./Contract.js";
import type { EntityBasic } from "./Entity.js";

/**
 * The response of `getNaicsMetrics()`, `getPscMetrics()`, `getEntityMetrics()`, and `listMetrics()`: one row per period, and the owner the rows aggregate.
 *
 * The owner arrives under its own key: `naics_code` for a NAICS code, `psc_code` for a PSC, `recipient` for an entity.
 */
export interface MetricsResponse {
  count?: number | null;
  /** The aggregation in words, such as `"Aggregated award totals for NAICS code 541511 over the past 12 months, grouped by no grouping with month granularity"`. */
  description?: string | null;
  naics_code?: CodeDescription | null;
  psc_code?: CodeDescription | null;
  recipient?: EntityBasic | null;
  results?: MetricsRow[] | null;
  /** Sent when the API skipped part of the request, such as rolling averages asked for alongside `group_by`. */
  warning?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * One period of `MetricsResponse.results`, latest first.
 *
 * `month` or `quarter` comes with the matching `periodGrouping`; `agency` and `department` come with that `group_by`, as codes; `rolling_avg` comes with `rolling`. The `subawards_*` fields come only for an entity.
 */
export interface MetricsRow {
  agency?: string | null;
  awards_count?: number | null;
  awards_obligated?: string | null;
  department?: string | null;
  month?: number | null;
  quarter?: number | null;
  /** The mean of this period's and the previous period's `awards_obligated`. */
  rolling_avg?: string | null;
  subawards_count?: number | null;
  subawards_obligated?: string | null;
  year?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
