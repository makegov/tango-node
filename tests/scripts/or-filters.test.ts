import { describe, expect, it } from "vitest";

import { checkOrFilters, expectedEncoding, loadOrFilters, type OrFilters } from "../../scripts/check-or-filters.js";

const PINNED = loadOrFilters();

function without(resource: string, param: string): OrFilters {
  const copy = structuredClone(PINNED);
  const entry = copy.resources[resource];
  entry.or_pipe = entry.or_pipe.filter((p) => p !== param);
  return copy;
}

describe("or-filters gate", () => {
  it("passes against the pinned list and checks every mapped list method", async () => {
    const result = await checkOrFilters(PINNED);
    expect(result.errors).toEqual([]);
    expect(result.checked.length).toBeGreaterThanOrEqual(800);
    expect(result.checked).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: "listContracts", option: "naics", expected: "or_pipe", sent: "or_pipe", typedAsList: true }),
        expect.objectContaining({ method: "listContracts", option: "recipient_uei", param: "uei", expected: "or_pipe" }),
        expect.objectContaining({ method: "listBudgetAccounts", option: "fiscal_year__in", expected: "comma_list", sent: "comma_list" }),
        expect.objectContaining({ method: "listOrganizations", option: "type", expected: "repeated", sent: "repeated" }),
        expect.objectContaining({ method: "listContracts", option: "piid", expected: "single", sent: "single", typedAsList: false }),
      ]),
    );
  });

  it("flags an option typed as a list that the API reads as one value", async () => {
    const result = await checkOrFilters(without("contracts", "naics"));
    expect(result.errors).toContain("listContracts({ naics }) → contracts.naics: the API reads one value, but the option's type takes a list");
  });

  it("treats ordering as a comma list on every resource", () => {
    expect(expectedEncoding(PINNED, "vehicles", "ordering")).toBe("comma_list");
    expect(expectedEncoding(PINNED, "naics", "search")).toBe("single");
  });
});
