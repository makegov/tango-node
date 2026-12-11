import type { OrganizationOfficePayload } from "./Contract.js";

/**
 * Award announcement (`/api/news/award_announcements/`) from one of two sources, named on every row by `source`.
 *
 * `official_release` rows are the awards of $7.5 million or more that the Department of War publishes in its daily contracts release, with the text as published.
 *
 * `makegov_generated` rows cover new civilian IDVs of $25 million or more and every new OTA and OT IDV. They are written by MakeGov from FPDS data with a language model and are not government text.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface AwardAnnouncement {
  /** What the announcement announces, e.g. `new_award`, `modification`, `option_exercise`, `order`, `correction` or `unknown`. */
  action_type?: string | null;
  /** The announced dollar figure. Read it with `value_kind`: figures of different kinds are not comparable. */
  amount?: string | null;
  announcement_type?: string | null;
  award_date?: Date | null;
  award_kind?: string | null;
  award_uuids?: string[] | null;
  awardee_count?: number | null;
  /** The awardees. Both default shapes include `awardees(*)`. */
  awardees?: AwardAnnouncementAwardee[] | null;
  /** Announces a civilian award. */
  civilian?: boolean | null;
  /** The section header of the official release as printed, e.g. `NAVY`. `null` on a generated announcement. */
  component?: string | null;
  contracting_activity?: string | null;
  /** DoD's published corrections to this announcement, in publish order. */
  corrections?: Record<string, unknown>[] | null;
  /** Announces a modification to an existing contract. */
  is_modification?: boolean | null;
  /** Names more than one awardee. */
  is_multiple_award?: boolean | null;
  /** DoD later withdrew the announcement. A list hides it unless `include_withdrawn` is `true`; retrieving it by `uuid` always works. */
  is_withdrawn?: boolean | null;
  obligated_at_award?: string | null;
  /** The awarding organization. Not in the list default; expand with `organization(*)`. */
  organization?: OrganizationOfficePayload | null;
  /** Contract numbers named in the announcement, reduced to upper-case letters and digits. */
  piids?: string[] | null;
  published_date?: Date | null;
  /** `official_release` or `makegov_generated`. */
  source?: string | null;
  source_name?: string | null;
  source_record_id?: string | null;
  /** Link to the published release. `null` on a generated announcement. */
  source_url?: string | null;
  /** The announcement's text. A paragraph can pass 16,000 characters, so a list carries it only when named in `shape`. */
  text?: string | null;
  title?: string | null;
  uuid?: string | null;
  /** What `amount` is, e.g. `face_value`, `ceiling`, `combined_ceiling`, `estimated_value`, `modification_value`, `cumulative_face_value` or `unknown`. */
  value_kind?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One awardee named in an announcement. */
export interface AwardAnnouncementAwardee {
  location?: string | null;
  name?: string | null;
  /** Whether the release states the awardee is a small business. Generated announcements state neither, so it is `null` on them. */
  small_business?: boolean | null;
  /** Official releases print no UEI, so this is set only where one was resolved. */
  uei?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
