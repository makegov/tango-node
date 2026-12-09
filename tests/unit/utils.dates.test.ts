import { parseDate, parseDateTime } from "../../src/utils/dates.js";

describe("parseDate", () => {
  it("reads YYYY-MM-DD as UTC midnight", () => {
    expect(parseDate("2024-01-15")?.toISOString()).toBe("2024-01-15T00:00:00.000Z");
  });

  it("reads the compact YYYYMMDD form SAM sends for some dates", () => {
    expect(parseDate("19980701")?.toISOString()).toBe("1998-07-01T00:00:00.000Z");
  });

  it("reads a datetime with no offset, sent for a date, as UTC", () => {
    expect(parseDate("2024-01-15T00:00:00")?.toISOString()).toBe("2024-01-15T00:00:00.000Z");
  });

  it("returns null for a compact form that isn't a calendar date", () => {
    expect(parseDate("20240231")).toBeNull();
  });

  it("returns null for invalid or empty input", () => {
    expect(parseDate(null)).toBeNull();
    expect(parseDate("")).toBeNull();
    expect(parseDate("not-a-date")).toBeNull();
  });
});

describe("parseDateTime", () => {
  it("keeps the offset a datetime carries", () => {
    expect(parseDateTime("2024-01-15T12:34:56-05:00")?.toISOString()).toBe("2024-01-15T17:34:56.000Z");
  });

  it.each(["2024-01-15T12:34:56", "2024-01-15 12:34:56", "2024-01-15T12:34:56.250"])("reads %s, which has no offset, as UTC", (value) => {
    expect(parseDateTime(value)?.toISOString().slice(0, 19)).toBe("2024-01-15T12:34:56");
  });

  it("reads an offset of hours alone, as an opportunity's notice history sends", () => {
    expect(parseDateTime("2026-12-09T02:31:09.085+00")?.toISOString()).toBe("2026-12-09T02:31:09.085Z");
  });

  it("reads a date-only value as UTC midnight", () => {
    expect(parseDateTime("2024-01-15")?.toISOString()).toBe("2024-01-15T00:00:00.000Z");
  });
});
