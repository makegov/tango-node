import type { EntityRef } from "./Subaward.js";

/**
 * A GSA eLibrary schedule contract, from `listGsaElibraryContracts()` and `getGsaElibraryContract()`.
 *
 * Every field is optional: the shape decides which ones the API returns.
 */
export interface GsaElibraryContract {
  contract_number?: string | null;
  cooperative_purchasing?: boolean | null;
  disaster_recovery_purchasing?: boolean | null;
  file_urls?: unknown[] | null;
  idv?: GsaElibraryContractIdv | null;
  recipient?: EntityRef | null;
  schedule?: string | null;
  sins?: unknown[] | null;
  uei?: string | null;
  uuid?: string | null;
  [key: string]: unknown;
}

/** The payload of `GsaElibraryContract.idv`. */
export interface GsaElibraryContractIdv {
  award_date?: Date | null;
  key?: string | null;
  [key: string]: unknown;
}
