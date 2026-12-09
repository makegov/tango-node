/**
 * A procurement forecast, from `listForecasts()` and `getForecast()`.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
 */
export interface Forecast {
  agency?: string | null;
  anticipated_award_date?: Date | null;
  contract_vehicle?: string | null;
  created?: Date | null;
  description?: string | null;
  display?: ForecastDisplay | null;
  estimated_period?: string | null;
  external_id?: string | null;
  fiscal_year?: number | null;
  id?: number | null;
  is_active?: boolean | null;
  modified?: Date | null;
  naics_code?: string | null;
  organization?: AgencyOfficePayload | null;
  organization_id?: string | null;
  place_of_performance?: string | null;
  primary_contact?: ForecastContact | null;
  raw_data?: Record<string, unknown> | null;
  set_aside?: string | null;
  source_system?: string | null;
  status?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Forecast.display`. */
export interface ForecastDisplay {
  agency?: string | null;
  anticipated_award_date?: Date | null;
  contract_vehicle?: string | null;
  description?: string | null;
  estimated_period?: string | null;
  fiscal_year?: number | null;
  naics_code?: string | null;
  place_of_performance?: string | null;
  primary_contact?: ForecastContact | null;
  set_aside?: string | null;
  status?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Forecast.organization`, `Grant.organization`, and `ProtestRecord.dockets.organization`. */
export interface AgencyOfficePayload {
  agency_code?: string | null;
  agency_name?: string | null;
  department_code?: string | null;
  department_name?: string | null;
  office_code?: string | null;
  office_name?: string | null;
  organization_id?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}

/** The payload of `Forecast.primary_contact` and `ForecastDisplay.primary_contact`. */
export interface ForecastContact {
  email?: string | null;
  name?: string | null;
  phone?: string | null;
  title?: string | null;
  /** Keys the API sent that this model doesn't declare, such as an aliased field or one the API added later. */
  extra: Record<string, unknown>;
}
