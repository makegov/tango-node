// SAM sends a few dates in ISO 8601's compact form, such as `19980701`.
const COMPACT_DATE = /^(\d{4})(\d{2})(\d{2})$/;
// An ISO 8601 datetime, `T` or space between date and time, with a UTC offset of `Z`, `+HH:MM`, `+HHMM`, `+HH`, or none.
const DATETIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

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

// `Date` reads only `Z` and `+HH:MM` reliably, and reads a datetime with no offset as local time, so every form is rewritten to one of those two first.
function isoDateTime(value: string): Date | null {
  const match = DATETIME.exec(value);
  if (!match) return null;
  const [, date, time, offset] = match;
  const zone = !offset || offset.toUpperCase() === "Z" ? "Z" : offset.length === 3 ? `${offset}:00` : `${offset.slice(0, 3)}:${offset.slice(-2)}`;
  return valid(new Date(`${date}T${time}${zone}`));
}

/**
 * Parse a date from the Tango API, `YYYY-MM-DD` or `YYYYMMDD`, to a `Date` at UTC midnight; a datetime sent for a date is read as `parseDateTime()` reads it.
 * Returns null if the input is empty or not a date.
 */
export function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  if (COMPACT_DATE.test(text)) return compactDate(text);
  if (DATETIME.test(text)) return isoDateTime(text);
  return valid(new Date(text));
}

/**
 * Parse an ISO 8601 datetime from the Tango API to a `Date`.
 * The UTC offset may be `Z`, `+HH:MM`, `+HHMM`, or `+HH`; a datetime with none is read as UTC, since the API stores every timestamp in UTC and sends some without the offset.
 * Returns null if the input is empty or not a datetime.
 */
export function parseDateTime(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  if (DATETIME.test(text)) return isoDateTime(text);
  if (COMPACT_DATE.test(text)) return compactDate(text);
  return valid(new Date(text));
}
