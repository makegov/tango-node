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
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `GsaElibraryContract.idv`. */
export interface GsaElibraryContractIdv {
  award_date?: Date | null;
  key?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
