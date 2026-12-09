/**
 * Query strings each method sends to the API, checked against the params prod reads on that route.
 */

import { TangoClient } from "../../src/client.js";

function makeClient(body: unknown = { count: 0, next: null, previous: null, results: [] }): {
  client: TangoClient;
  urls: URL[];
  bodies: unknown[];
} {
  const urls: URL[] = [];
  const bodies: unknown[] = [];
  const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
    urls.push(new URL(String(url)));
    bodies.push(init?.body === undefined ? undefined : JSON.parse(String(init.body)));
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify(body);
      },
    };
  }) as unknown as typeof fetch;
  const client = new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 });
  return { client, urls, bodies };
}

describe("array filters", () => {
  it("listOrganizations sends several types as repeated keys", async () => {
    const { client, urls } = makeClient();
    await client.listOrganizations({ type: ["DEPARTMENT", "AGENCY"] });
    expect(urls[0].searchParams.getAll("type")).toEqual(["DEPARTMENT", "AGENCY"]);
  });

  it("listOrganizations sends a string type verbatim", async () => {
    const { client, urls } = makeClient();
    await client.listOrganizations({ type: "OFFICE" });
    expect(urls[0].searchParams.getAll("type")).toEqual(["OFFICE"]);
  });

  it("listBudgetAccounts joins an __in array with commas", async () => {
    const { client, urls } = makeClient();
    await client.listBudgetAccounts({ fiscal_year__in: [2024, 2025], bea_category__in: ["discretionary", "mandatory"] });
    expect(urls[0].searchParams.get("fiscal_year__in")).toBe("2024,2025");
    expect(urls[0].searchParams.get("bea_category__in")).toBe("discretionary,mandatory");
  });

  it("joins any other array filter with |", async () => {
    const { client, urls } = makeClient();
    await client.listContracts({ naics: ["541511", "541512"] as unknown as string });
    expect(urls[0].searchParams.get("naics")).toBe("541511|541512");
  });
});

describe("resolve body", () => {
  it("posts only the five fields the API reads", async () => {
    const { client, bodies } = makeClient({ count: 0, candidates: [] });
    const input = { name: "Lockheed Martin", target_type: "entity" as const, state: "MD", context: "aerospace", limit: 3 };
    await client.resolve(input);
    expect(bodies[0]).toEqual({ name: "Lockheed Martin", target_type: "entity", state: "MD", context: "aerospace" });
  });
});

describe("metrics params", () => {
  it.each([
    [
      "getNaicsMetrics",
      (c: TangoClient) => c.getNaicsMetrics("541511", 12, "month", { group_by: ["agency", "naics"], fiscal_year: true, rolling: false }),
      "/api/naics/541511/metrics/12/month/",
    ],
    [
      "getPscMetrics",
      (c: TangoClient) => c.getPscMetrics("D302", 24, "quarter", { group_by: ["agency", "naics"], fiscal_year: true, rolling: false }),
      "/api/psc/D302/metrics/24/quarter/",
    ],
    [
      "getEntityMetrics",
      (c: TangoClient) => c.getEntityMetrics("UEI1", 36, "year", { group_by: ["agency", "naics"], fiscal_year: true, rolling: false }),
      "/api/entities/UEI1/metrics/36/year/",
    ],
    [
      "listMetrics",
      (c: TangoClient) =>
        c.listMetrics({
          ownerType: "entity",
          ownerId: "UEI1",
          months: 36,
          periodGrouping: "year",
          group_by: ["agency", "naics"],
          fiscal_year: true,
          rolling: false,
        }),
      "/api/entities/UEI1/metrics/36/year/",
    ],
  ])("%s sends group_by comma-joined, fiscal_year, and rolling", async (_name, call, path) => {
    const { client, urls } = makeClient({ count: 0, results: [] });
    await call(client);
    expect(urls[0].pathname).toBe(path);
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ group_by: "agency,naics", fiscal_year: "true", rolling: "false" });
  });

  it("listMetrics sends no key outside the three the API reads", async () => {
    const { client, urls } = makeClient({ count: 0, results: [] });
    const options = { ownerType: "naics" as const, ownerId: "541511", months: 12, periodGrouping: "month", search: "x" };
    await client.listMetrics(options);
    expect([...urls[0].searchParams.keys()]).toEqual([]);
  });
});

describe("joiner", () => {
  const flatPage = { count: 1, next: null, previous: null, results: [{ key: "K1", recipient__display_name: "ACME" }] };

  it.each([
    ["listContracts", (c: TangoClient) => c.listContracts({ shape: "key,recipient(display_name)", flat: true, joiner: "__" })],
    ["listEntities", (c: TangoClient) => c.listEntities({ shape: "uei,physical_address(city)", flat: true, joiner: "__" })],
    ["listForecasts", (c: TangoClient) => c.listForecasts({ flat: true, joiner: "__" })],
    ["listOpportunities", (c: TangoClient) => c.listOpportunities({ flat: true, joiner: "__" })],
    ["listNotices", (c: TangoClient) => c.listNotices({ flat: true, joiner: "__" })],
    ["listGrants", (c: TangoClient) => c.listGrants({ flat: true, joiner: "__" })],
    ["listVehicles", (c: TangoClient) => c.listVehicles({ flat: true, joiner: "__" })],
  ])("%s sends the caller's joiner with flat", async (_name, call) => {
    const { client, urls } = makeClient();
    await call(client);
    expect(urls[0].searchParams.get("flat")).toBe("true");
    expect(urls[0].searchParams.get("joiner")).toBe("__");
  });

  it.each([
    ["listContracts", (c: TangoClient) => c.listContracts({ joiner: "__" })],
    ["listVehicles", (c: TangoClient) => c.listVehicles({ joiner: "__" })],
    ["listNaics", (c: TangoClient) => c.listNaics({ joiner: "__" })],
    ["listEntitySubawards", (c: TangoClient) => c.listEntitySubawards("UEI1", { joiner: "__" })],
  ])("%s does not send joiner without flat", async (_name, call) => {
    const { client, urls } = makeClient();
    await call(client);
    expect(urls[0].searchParams.has("joiner")).toBe(false);
  });

  it("listContracts rebuilds nested objects with the caller's joiner", async () => {
    const { client } = makeClient(flatPage);
    const page = await client.listContracts({ shape: "key,recipient(display_name)", flat: true, joiner: "__" });
    expect((page.results[0].recipient as Record<string, unknown>).display_name).toBe("ACME");
  });
});
