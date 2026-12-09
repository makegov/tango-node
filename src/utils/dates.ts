// SAM sends a few dates in ISO 8601's compact form, such as `19980701`.
const COMPACT_DATE = /^(\d{4})(\d{2})(\d{2})$/;
// A datetime with no `Z` or `±hh:mm`, which `Date` would read as local time.
const NAIVE_DATETIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;
// A datetime whose UTC offset has hours only, such as an opportunity's `notice_history` `posted_date` (`...T02:31:09.085+00`), which `Date` rejects.
const HOUR_OFFSET = /^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?[+-]\d{2})$/;

function valid(d: Date): Date | null {
  return Number.isNaN(d.getTime()) ? null : d;
}

function compactDate(value: string): Date | null {
  const match = COMPACT_DATE.exec(value);
  if (!match) return null;
  const [y, m, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const d = new Date(Date.UTC(y, m - 1, day));
  // `Date.UTC` rolls `20240231` over into March; that isn't a date.
  return d.getUTCFullYear() === y && d.getUTCMonth() === m - 1 && d.getUTCDate() === day ? d : null;
}

/**
 * Parse a date from the Tango API, `YYYY-MM-DD` or `YYYYMMDD`, to a `Date` at UTC midnight; a datetime sent for a date is read as `parseDateTime()` reads it.
 * Returns null if the input is empty or not a date.
 */
export function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  if (COMPACT_DATE.test(text)) return compactDate(text);
  if (NAIVE_DATETIME.test(text) || HOUR_OFFSET.test(text)) return parseDateTime(text);
  return valid(new Date(text));
}

/**
 * Parse an ISO 8601 datetime from the Tango API to a `Date`.
 * A datetime with no UTC offset is read as UTC: the API stores every timestamp in UTC and sends some without the offset. An offset of hours alone (`+00`) is read as `+00:00`.
 * Returns null if the input is empty or not a datetime.
 */
export function parseDateTime(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  if (NAIVE_DATETIME.test(text)) return valid(new Date(`${text.replace(" ", "T")}Z`));
  if (HOUR_OFFSET.test(text)) return valid(new Date(`${text}:00`));
  if (COMPACT_DATE.test(text)) return compactDate(text);
  return valid(new Date(text));
}
