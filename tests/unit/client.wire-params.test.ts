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
