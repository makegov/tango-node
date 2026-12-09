import type { EntityRef, SubawardOffice, SubawardPlaceOfPerformance, SubawardRecipient } from "./Subaward.js";

/**
 * A subgrant reported under a prime financial-assistance award (`/api/assistance/subgrants/`, the four `/api/assistance/{group}/{key}/subgrants/` routes, and `/api/entities/{uei}/subgrants/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Subgrant {
  amount_suspect?: boolean | null;
  assistance_listings?: string | null;
  award_key?: string | null;
  awarding_office?: SubawardOffice | null;
  fain?: string | null;
  fsrs_details?: SubgrantFsrsDetails | null;
  funding_office?: SubawardOffice | null;
  highly_compensated_officers?: SubgrantOfficer[] | null;
  key?: string | null;
  place_of_performance?: SubawardPlaceOfPerformance | null;
  place_of_performance_id?: string | null;
  pop_cd_current?: string | null;
  pop_cd_original?: string | null;
  prime_assistance_group?: string | null;
  prime_awardee_uei?: string | null;
  prime_recipient?: EntityRef | null;
  prime_recipient_id?: string | null;
  recipient_id?: string | null;
  recipient_parent_id?: string | null;
  recipient_parent_uei?: string | null;
  recipient_uei?: string | null;
  retired_at?: Date | null;
  subgrant_details?: SubgrantDetails | null;
  subgrant_recipient?: SubawardRecipient | null;
  usaspending_permalink?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Subgrant.fsrs_details`. */
export interface SubgrantFsrsDetails {
  id?: string | null;
  last_modified_date?: Date | null;
  month?: number | null;
  year?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `Subgrant.highly_compensated_officers`. */
export interface SubgrantOfficer {
  amount?: string | null;
  name?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Subgrant.subgrant_details`. */
export interface SubgrantDetails {
  action_date?: Date | null;
  amount?: string | null;
  description?: string | null;
  fiscal_year?: number | null;
  number?: string | null;
  type?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
