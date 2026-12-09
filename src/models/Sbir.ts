import type { OrganizationOfficePayload } from "./Contract.js";

/**
 * SBIR/STTR topic (`/api/sbir/topics/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 *
 * `listed_open` reflects the source listing rather than a computed window.
 */
export interface SbirTopic {
  activity?: string | null;
  agency?: string | null;
  close_date?: Date | null;
  cycle_name?: string | null;
  description?: string | null;
  doc_source?: string | null;
  due_dates_text?: string | null;
  grant?: SbirTopicGrantRef | null;
  listed_open?: boolean | null;
  official_solicitation_url?: string | null;
  open_date?: Date | null;
  opportunity?: SbirTopicOpportunityRef | null;
  organization?: OrganizationOfficePayload | null;
  release_date?: Date | null;
  solicitation?: SbirTopicSolicitationRef | null;
  solicitation_number?: string | null;
  solicitation_status?: string | null;
  source_last_updated?: Date | null;
  title?: string | null;
  topic_id?: string | null;
  topic_node_id?: string | null;
  topic_number?: string | null;
  topic_url?: string | null;
  year?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `SbirTopic.grant`. */
export interface SbirTopicGrantRef {
  grant_id?: number | null;
  opportunity_number?: string | null;
  response_date?: Date | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `SbirTopic.opportunity`. */
export interface SbirTopicOpportunityRef {
  opportunity_id?: string | null;
  response_deadline?: Date | null;
  solicitation_number?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `SbirTopic.solicitation`. */
export interface SbirTopicSolicitationRef {
  cycle_name?: string | null;
  end_date?: Date | null;
  out_of_cycle?: boolean | string | null;
  program?: string | null;
  solicitation_id?: string | null;
  solicitation_number?: string | null;
  solicitation_status?: string | null;
  start_date?: Date | null;
  title?: string | null;
  year?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/**
 * DoD DSIP SBIR/STTR solicitation (`/api/sbir/solicitations/`).
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface SbirSolicitation {
  activity?: string | null;
  cycle?: string | null;
  cycle_name?: string | null;
  documents?: SbirSolicitationDocument[] | null;
  end_date?: Date | null;
  organization?: OrganizationOfficePayload | null;
  out_of_cycle?: boolean | null;
  program?: string | null;
  sol_download_url?: string | null;
  solicitation_cycle_id?: number | null;
  solicitation_id?: string | null;
  solicitation_number?: string | null;
  solicitation_status?: string | null;
  source_last_updated?: Date | null;
  start_date?: Date | null;
  title?: string | null;
  topics?: SbirSolicitationTopicRef[] | null;
  year?: number | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `SbirSolicitation.documents`. */
export interface SbirSolicitationDocument {
  cycle_name?: string | null;
  document_id?: string | null;
  extraction_status?: string | null;
  file_size?: number | null;
  filename?: string | null;
  n_chars?: number | null;
  n_pages?: number | null;
  s3_key?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** One entry of `SbirSolicitation.topics`. */
export interface SbirSolicitationTopicRef {
  agency?: string | null;
  close_date?: Date | null;
  title?: string | null;
  topic_id?: string | null;
  topic_number?: string | null;
  topic_url?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
