import type { EntityRef } from "./Subaward.js";

/**
 * A GSA eLibrary schedule contract, from `listGsaElibraryContracts()` and `getGsaElibraryContract()`.
 *
 * Every field is optional: the shape decides which ones the API returns.
 */
export interface GsaElibraryContract {
  /** Whether GSA still lists the contract and its current option period ends today or later. */
  active?: boolean | null;
  contract_number?: string | null;
  cooperative_purchasing?: boolean | null;
  current_option_period_end_date?: Date | null;
  /** When GSA stopped listing the contract on eLibrary; null while it is still listed. */
  delisted_on?: Date | null;
  disaster_recovery_purchasing?: boolean | null;
  file_urls?: string[] | null;
  idv?: GsaElibraryContractIdv | null;
  /** Whether GSA still lists the contract on eLibrary. */
  listed?: boolean | null;
  recipient?: EntityRef | null;
  schedule?: string | null;
  sins?: string[] | null;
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
