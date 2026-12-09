/** Dates and decimals as the client returns them from a response it parses through the shape: dates as `Date`, decimals as strings so no precision is lost. */
export interface ParsedValues {
  date: Date;
  decimal: string;
}

/** Dates and decimals as the API sends them, for methods that return the response body unparsed: ISO strings and JSON numbers. */
export interface WireValues {
  date: string;
  decimal: number;
}

/** How a model's date and decimal fields arrive. A model generic over it, such as `Contract<V>`, defaults to `ParsedValues`. */
export type ValueMode = ParsedValues | WireValues;
