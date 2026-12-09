import type { ParsedValues, ValueMode } from "./values.js";
import type { EntityRef } from "./Subaward.js";

/**
 * A GSA eLibrary schedule contract, from `listGsaElibraryContracts()` and `getGsaElibraryContract()`.
 *
 * Every field is optional: the shape decides which ones the API returns.
 * `V` is how dates and decimals arrive: `ParsedValues` (the default; `Date` objects and decimal strings) from `getGsaElibraryContract()`, which parses the shaped response, and `WireValues` (ISO strings and JSON numbers) from `listGsaElibraryContracts()`, which returns the API's JSON as sent.
 */
export interface GsaElibraryContract<V extends ValueMode = ParsedValues> {
  contract_number?: string | null;
  cooperative_purchasing?: boolean | null;
  disaster_recovery_purchasing?: boolean | null;
  file_urls?: unknown[] | null;
  idv?: GsaElibraryContractIdv<V> | null;
  recipient?: EntityRef | null;
  schedule?: string | null;
  sins?: unknown[] | null;
  uei?: string | null;
  uuid?: string | null;
  [key: string]: unknown;
}

/** The payload of `GsaElibraryContract.idv`. */
export interface GsaElibraryContractIdv<V extends ValueMode = ParsedValues> {
  award_date?: V["date"] | null;
  key?: string | null;
  [key: string]: unknown;
}
