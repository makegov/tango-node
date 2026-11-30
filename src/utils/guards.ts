// Dependency-free type guards. This module must not import from errors/http, which both import it.

import type { EbuyOpportunityRecord } from "../types.js";

/** Narrow an unknown value to a plain (non-array, non-null) object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Whether a `listOpportunities()` row came from the eBuy listing, narrowing it to `EbuyOpportunityRecord`. */
export function isEbuyOpportunity(row: unknown): row is EbuyOpportunityRecord {
  return isRecord(row) && row.domain === "ebuy";
}
