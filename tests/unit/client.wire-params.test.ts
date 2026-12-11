/**
 * Query strings each method sends to the API, checked against the params prod reads on that route.
 */

import { TangoClient } from "../../src/client.js";
import { ShapeConfig } from "../../src/config.js";
import { CommaParam, PipeParam, RepeatedParam } from "../../src/index.js";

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

  it.each([
    ["listContracts", (c: TangoClient) => c.listContracts({ naics: ["541511", "541512"] }), "naics"],
    ["listContracts alias", (c: TangoClient) => c.listContracts({ recipient_uei: ["UEI1", "UEI2"] }), "uei"],
    ["listIdvs", (c: TangoClient) => c.listIdvs({ awarding_agency: ["9700", "4700"] }), "awarding_agency"],
    ["listAssistanceGrants", (c: TangoClient) => c.listAssistanceGrants({ pop_state: ["VA", "MD"] }), "pop_state"],
    ["listSledOpportunities", (c: TangoClient) => c.listSledOpportunities({ state: ["TX", "OK"] }), "state"],
    ["listEbuyRequests", (c: TangoClient) => c.listEbuyRequests({ request_type: ["RFQ", "RFP"] }), "request_type"],
  ])("%s joins a typed OR filter's list with |", async (_name, call, key) => {
    const { client, urls } = makeClient();
    await call(client);
    expect(urls[0].searchParams.get(key)).toMatch(/^[^|]+\|[^|]+$/);
  });

  it("joins a multi-field ordering with commas", async () => {
    const { client, urls } = makeClient();
    await client.listGrants({ ordering: ["-posted_date", "grant_id"] });
    expect(urls[0].searchParams.get("ordering")).toBe("-posted_date,grant_id");
  });

  it("rejects a plain list in a passthrough filter rather than guessing its encoding", async () => {
    const { client, urls } = makeClient();
    await expect(client.listEntities({ not_yet_typed: ["a", "b"] })).rejects.toThrow('Query param "not_yet_typed" is an array');
    expect(urls).toHaveLength(0);
  });

  it("sends a passthrough list wrapped in the encoding the caller names", async () => {
    const { client, urls } = makeClient();
    await client.listEntities({ not_yet_typed: new PipeParam(["a", "b"]), other: new CommaParam(["c", "d"]), many: new RepeatedParam(["e", "f"]) });
    expect(urls[0].searchParams.get("not_yet_typed")).toBe("a|b");
    expect(urls[0].searchParams.get("other")).toBe("c,d");
    expect(urls[0].searchParams.getAll("many")).toEqual(["e", "f"]);
  });
});

describe("paging keys belong to the typed options", () => {
  it.each([
    ["page", "cursor"],
    ["cursor", "cursor"],
    ["limit", "limit"],
    ["shape", "shape"],
    ["flat_lists", "flatLists"],
  ])("listContracts rejects %s in the filters bag, naming the %s option", async (key, option) => {
    const { client, urls } = makeClient();
    await expect(client.listContracts({ filters: { [key]: "x" } })).rejects.toThrow(
      `filters.${key} is not a filter; pass the \`${option}\` option instead`,
    );
    await expect(client.listIdvAwards("IDV1", { filters: { [key]: "x" } })).rejects.toThrow(`filters.${key} is not a filter`);
    expect(urls).toHaveLength(0);
  });

  it("keeps an iterator from being looped by a cursor in the filters bag", async () => {
    const { client, urls } = makeClient({
      count: 2,
      next: "http://localhost:8000/api/contracts/?cursor=C2",
      previous: null,
      results: [{ key: "K" }],
    });
    const walk = client.iterate("listContracts", { filters: { cursor: "C1" } });
    await expect(walk.next()).rejects.toThrow("filters.cursor is not a filter");
    expect(urls).toHaveLength(0);
  });

  it("rejects cursor on a page-numbered list", async () => {
    const { client, urls } = makeClient();
    await expect(client.listGrants({ cursor: "C1" } as never)).rejects.toThrow("/api/grants/ is a page-numbered list: it reads `page`, not `cursor`");
    expect(urls).toHaveLength(0);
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

  it.each([
    [
      "listOtas",
      (c: TangoClient) => c.listOtas({ shape: "key,awarding_office(office_name)", flat: true, joiner: "__" }),
      "awarding_office",
      "office_name",
    ],
    [
      "getSubaward",
      (c: TangoClient) => c.getSubaward("S1", { shape: "key,prime_recipient(uei)", flat: true, joiner: "__" }),
      "prime_recipient",
      "uei",
    ],
    [
      "listProtests",
      (c: TangoClient) => c.listProtests({ shape: "case_id,organization(office_name)", flat: true, joiner: "__" }),
      "organization",
      "office_name",
    ],
    [
      "listEntityContracts",
      (c: TangoClient) => c.listEntityContracts("UEI1", { shape: "key,recipient(uei)", flat: true, joiner: "__" }),
      "recipient",
      "uei",
    ],
  ])("%s rebuilds a flat row with the caller's joiner", async (name, call, nested, leaf) => {
    const row = { case_id: "K1", [`${nested}__${leaf}`]: "V" };
    const { client } = makeClient(name.startsWith("get") ? row : { count: 1, next: null, previous: null, results: [row] });
    const result = (await call(client)) as Record<string, unknown> & { results?: Record<string, unknown>[] };
    const first = result.results ? result.results[0] : result;
    expect(first[nested]).toEqual({ [leaf]: "V", extra: {} });
    expect(Object.keys(first)).not.toContain(`${nested}__${leaf}`);
  });
});

describe("pagination mode per route", () => {
  it.each([
    ["listOtas", (c: TangoClient) => c.listOtas({ cursor: "C1", page: 3, limit: 10 } as never), "/api/otas/"],
    ["listOtidvs", (c: TangoClient) => c.listOtidvs({ cursor: "C1", page: 3, limit: 10 } as never), "/api/otidvs/"],
    ["listOtidvAwards", (c: TangoClient) => c.listOtidvAwards("OT1", { cursor: "C1", page: 3, limit: 10 } as never), "/api/otidvs/OT1/awards/"],
    [
      "listEntityContracts",
      (c: TangoClient) => c.listEntityContracts("UEI1", { cursor: "C1", page: 3, limit: 10 } as never),
      "/api/entities/UEI1/contracts/",
    ],
    ["listEntityIdvs", (c: TangoClient) => c.listEntityIdvs("UEI1", { cursor: "C1", page: 3, limit: 10 } as never), "/api/entities/UEI1/idvs/"],
    ["listEntityOtas", (c: TangoClient) => c.listEntityOtas("UEI1", { cursor: "C1", page: 3, limit: 10 } as never), "/api/entities/UEI1/otas/"],
    ["listEntityOtidvs", (c: TangoClient) => c.listEntityOtidvs("UEI1", { cursor: "C1", page: 3, limit: 10 } as never), "/api/entities/UEI1/otidvs/"],
    [
      "listAgencyAwardingContracts",
      (c: TangoClient) => c.listAgencyAwardingContracts("9700", { cursor: "C1", page: 3, limit: 10 } as never),
      "/api/agencies/9700/contracts/awarding/",
    ],
    [
      "listAgencyFundingContracts",
      (c: TangoClient) => c.listAgencyFundingContracts("9700", { cursor: "C1", page: 3, limit: 10 } as never),
      "/api/agencies/9700/contracts/funding/",
    ],
  ])("%s rejects page, which a keyset list never reads", async (_name, call, path) => {
    const { client, urls } = makeClient();
    await expect(call(client)).rejects.toThrow(`${path} is a keyset list: it reads \`cursor\`, not \`page\``);
    expect(urls).toHaveLength(0);
  });

  it("listIdvTransactions sends page and rejects cursor", async () => {
    const { client, urls } = makeClient();
    await client.listIdvTransactions("IDV1", { page: 2 });
    expect(urls[0].pathname).toBe("/api/idvs/IDV1/transactions/");
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "2", limit: "100" });
    await expect(client.listIdvTransactions("IDV1", { cursor: "C1" } as never)).rejects.toThrow("reads `page`, not `cursor`");
    expect(urls).toHaveLength(1);
  });

  it("getContractTransactions sends only page and limit, and rejects a shape", async () => {
    const { client, urls } = makeClient();
    await client.getContractTransactions("K1", { page: 2, limit: 50 });
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "2", limit: "50" });
    await expect(client.getContractTransactions("K1", { shape: "key" } as never)).rejects.toThrow("is not shaped");
    expect(urls).toHaveLength(1);
  });

  it.each([
    [
      "getBudgetAccountQuarters",
      (c: TangoClient) => c.getBudgetAccountQuarters(7, { page: 3, tas: "075-0512" }),
      { page: "3", limit: "25", tas: "075-0512" },
    ],
    [
      "getBudgetAccountRecipients",
      (c: TangoClient) => c.getBudgetAccountRecipients(7, { page: 3, funding_organization_id: "ORG" }),
      { page: "3", limit: "25", funding_organization_id: "ORG" },
    ],
  ])("%s sends page", async (_name, call, expected) => {
    const { client, urls } = makeClient();
    await call(client);
    expect(Object.fromEntries(urls[0].searchParams)).toEqual(expected);
  });

  it("getEntityBudgetFlows sends fiscal_year, page, and limit", async () => {
    const { client, urls } = makeClient();
    await client.getEntityBudgetFlows("UEI1", { fiscal_year: 2025, page: 2, limit: 50 });
    expect(urls[0].pathname).toBe("/api/entities/UEI1/budget-flows/");
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ fiscal_year: "2025", page: "2", limit: "50" });
  });

  it("getEntityBudgetFlows pages at 25 by default", async () => {
    const { client, urls } = makeClient();
    await client.getEntityBudgetFlows("UEI1");
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "1", limit: "25" });
  });

  it("getEntityBudgetFlows returns a PaginatedResponse like its sibling paged lists", async () => {
    const row = { federal_account_symbol: "097-0100", contract_obligated: 1200 };
    const { client } = makeClient({
      count: 1,
      next: "http://localhost:8000/api/entities/UEI1/budget-flows/?page=2",
      previous: null,
      results: [row],
      uei: "UEI1",
      fiscal_year: null,
    });
    const page = await client.getEntityBudgetFlows("UEI1");
    expect([page.uei, page.fiscalYear]).toEqual(["UEI1", null]);
    expect([page.count, page.next, page.results]).toEqual([
      1,
      "http://localhost:8000/api/entities/UEI1/budget-flows/?page=2",
      [{ federal_account_symbol: "097-0100", contract_obligated: "1200", extra: {} }],
    ]);
    expect(page.agencyWarnings).toEqual([]);
  });

  it.each([
    ["getBudgetAccountQuarters", (c: TangoClient) => c.getBudgetAccountQuarters(7)],
    ["getBudgetAccountRecipients", (c: TangoClient) => c.getBudgetAccountRecipients(7)],
  ] as const)("%s reads the account-year the API sends beside the rows", async (_name, call) => {
    const { client } = makeClient({ count: 0, next: null, previous: null, results: [], federal_account_symbol: "075-0512", fiscal_year: 2026 });
    const page = await call(client);
    expect([page.federalAccountSymbol, page.fiscalYear]).toEqual(["075-0512", 2026]);
  });
});

describe("per-route params", () => {
  it("listAgencies sends search and no default shape", async () => {
    const { client, urls } = makeClient();
    await client.listAgencies({ search: "defense" });
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "1", limit: "25", search: "defense" });
  });

  it("listIdvChildIdvs and iterateIdvChildIdvs put the parent key in the path and send idv_key as the key filter", async () => {
    const { client, urls } = makeClient();
    await client.listIdvChildIdvs({ key: "PARENT", idv_key: ["CHILD1", "CHILD2"], shape: "" });
    for await (const _ of client.iterateIdvChildIdvs({ key: "PARENT", idv_key: "CHILD1", shape: "" })) void _;
    expect(urls.map((u) => [u.pathname, Object.fromEntries(u.searchParams)])).toEqual([
      ["/api/idvs/PARENT/idvs/", { limit: "25", key: "CHILD1|CHILD2" }],
      ["/api/idvs/PARENT/idvs/", { limit: "25", key: "CHILD1" }],
    ]);
  });

  const shaping = (shape: string) => ({ shape, flat: true, flatLists: true, joiner: "__" });
  const shapingSent = (shape: string) => ({ shape, flat: "true", flat_lists: "true", joiner: "__" });

  it.each([
    ["getAgency", (c: TangoClient, s: string) => c.getAgency("4700", shaping(s)), "/api/agencies/4700/", "code,name"],
    ["getOffice", (c: TangoClient, s: string) => c.getOffice("4732XX", shaping(s)), "/api/offices/4732XX/", "code,name"],
    ["getDepartment", (c: TangoClient, s: string) => c.getDepartment("097", shaping(s)), "/api/departments/097/", "code,name"],
    [
      "getAssistanceListing",
      (c: TangoClient, s: string) => c.getAssistanceListing("10.001", shaping(s)),
      "/api/assistance_listings/10.001/",
      "number,title",
    ],
    ["getBudgetAccount", (c: TangoClient, s: string) => c.getBudgetAccount(7, shaping(s)), "/api/budget/accounts/7/", "account_title,agency_name"],
    ["getBusinessType", (c: TangoClient, s: string) => c.getBusinessType("2X", shaping(s)), "/api/business_types/2X/", "code,name"],
    ["getItDashboard", (c: TangoClient, s: string) => c.getItDashboard("UII1", shaping(s)), "/api/itdashboard/UII1/", "uii,investment_title"],
    ["getMasSin", (c: TangoClient, s: string) => c.getMasSin("54151S", shaping(s)), "/api/mas_sins/54151S/", "sin,title"],
    ["getNaics", (c: TangoClient, s: string) => c.getNaics("541511", shaping(s)), "/api/naics/541511/", "code,description"],
    ["getOrganization", (c: TangoClient, s: string) => c.getOrganization("ORG1", shaping(s)), "/api/organizations/ORG1/", "code,name"],
    ["getOta", (c: TangoClient, s: string) => c.getOta("OTA1", shaping(s)), "/api/otas/OTA1/", "key,piid"],
    ["getOtidv", (c: TangoClient, s: string) => c.getOtidv("OT1", shaping(s)), "/api/otidvs/OT1/", "key,piid"],
    ["getProtest", (c: TangoClient, s: string) => c.getProtest("CASE1", shaping(s)), "/api/protests/CASE1/", "case_id,title"],
    ["getPsc", (c: TangoClient, s: string) => c.getPsc("D302", shaping(s)), "/api/psc/D302/", "code,category"],
    ["getSubaward", (c: TangoClient, s: string) => c.getSubaward("SUB1", shaping(s)), "/api/subawards/SUB1/", "key,award_key"],
  ])("%s sends shape, flat, flat_lists, and joiner", async (_name, call, path, shape) => {
    const { client, urls } = makeClient({});
    await call(client, shape);
    expect(urls[0].pathname).toBe(path);
    expect(Object.fromEntries(urls[0].searchParams)).toEqual(shapingSent(shape));
  });

  it.each([
    ["listAgencies", (c: TangoClient, s: string) => c.listAgencies(shaping(s)), "code,name,department(name)"],
    ["listBusinessTypes", (c: TangoClient, s: string) => c.listBusinessTypes(shaping(s)), "code,name"],
    ["listItDashboard", (c: TangoClient, s: string) => c.listItDashboard(shaping(s)), "uii,investment_title"],
    ["listProtests", (c: TangoClient, s: string) => c.listProtests(shaping(s)), "case_id,title"],
    ["listLcats", (c: TangoClient, s: string) => c.listLcats({ uei: "UEI1", ...shaping(s) }), "uuid,labor_category"],
    ["listEntityLcats", (c: TangoClient, s: string) => c.listEntityLcats("UEI1", shaping(s)), "uuid,labor_category"],
    ["listIdvLcats", (c: TangoClient, s: string) => c.listIdvLcats("IDV1", shaping(s)), "uuid,labor_category"],
    ["listGsaElibraryContracts", (c: TangoClient, s: string) => c.listGsaElibraryContracts(shaping(s)), "uuid,schedule"],
    ["getContractSubawards", (c: TangoClient, s: string) => c.getContractSubawards("K1", shaping(s)), "key,award_key"],
  ])("%s sends shaping params with joiner", async (_name, call, shape) => {
    const { client, urls } = makeClient();
    await call(client, shape);
    expect(Object.fromEntries(urls[0].searchParams)).toMatchObject(shapingSent(shape));
  });

  it.each([
    ["listContracts", (c: TangoClient) => c.listContracts({ exact: true })],
    ["listIdvs", (c: TangoClient) => c.listIdvs({ exact: true })],
    ["listNotices", (c: TangoClient) => c.listNotices({ exact: true })],
    ["listOpportunities", (c: TangoClient) => c.listOpportunities({ exact: true })],
    ["listAssistanceGrants", (c: TangoClient) => c.listAssistanceGrants({ exact: true })],
    ["listAssistanceLoans", (c: TangoClient) => c.listAssistanceLoans({ exact: true })],
    ["listAssistanceDirectPayments", (c: TangoClient) => c.listAssistanceDirectPayments({ exact: true })],
    ["listAssistanceOther", (c: TangoClient) => c.listAssistanceOther({ exact: true })],
  ])("%s sends exact", async (_name, call) => {
    const { client, urls } = makeClient();
    await call(client);
    expect(urls[0].searchParams.get("exact")).toBe("true");
  });

  it("listSledOpportunities sends verbose", async () => {
    const { client, urls } = makeClient();
    await client.listSledOpportunities({ verbose: true });
    expect(urls[0].searchParams.get("verbose")).toBe("true");
    expect(urls[0].searchParams.has("shape")).toBe(false);
  });

  it("listVehicleAwardees sends search", async () => {
    const { client, urls } = makeClient();
    await client.listVehicleAwardees("V1", { search: "booz" });
    expect(urls[0].searchParams.get("search")).toBe("booz");
  });

  it("listEntitySubawards sends its subaward filters", async () => {
    const { client, urls } = makeClient();
    await client.listEntitySubawards("UEI1", {
      award_key: "AK",
      awarding_agency: "9700",
      funding_agency: "2100",
      fiscal_year: 2025,
      fiscal_year_gte: 2020,
      fiscal_year_lte: 2026,
      prime_uei: "P1",
      sub_uei: "S1",
      recipient: "acme",
    });
    expect(Object.fromEntries(urls[0].searchParams)).toMatchObject({
      award_key: "AK",
      awarding_agency: "9700",
      funding_agency: "2100",
      fiscal_year: "2025",
      fiscal_year_gte: "2020",
      fiscal_year_lte: "2026",
      prime_uei: "P1",
      sub_uei: "S1",
      recipient: "acme",
    });
  });
});

describe("default shapes", () => {
  type Call = (c: TangoClient, options: { shape?: string }) => Promise<unknown>;
  const ROUTES: Array<[string, Call, string]> = [
    ["listAgencyAwardingContracts", (c, o) => c.listAgencyAwardingContracts("9700", o), ShapeConfig.CONTRACTS_MINIMAL],
    ["listAgencyFundingContracts", (c, o) => c.listAgencyFundingContracts("9700", o), ShapeConfig.CONTRACTS_MINIMAL],
    ["listBudgetAccounts", (c, o) => c.listBudgetAccounts(o), ShapeConfig.BUDGET_ACCOUNTS_MINIMAL],
    ["getBudgetAccount", (c, o) => c.getBudgetAccount(7, o), ShapeConfig.BUDGET_ACCOUNTS_MINIMAL],
    ["listContractAppeals", (c, o) => c.listContractAppeals(o), ShapeConfig.CONTRACT_APPEALS_MINIMAL],
    ["getContractAppeal", (c, o) => c.getContractAppeal("u1", o), ShapeConfig.CONTRACT_APPEALS_COMPREHENSIVE],
    ["getContractSubawards", (c, o) => c.getContractSubawards("K1", o), ShapeConfig.SUBAWARDS_MINIMAL],
    ["listEbuyRequests", (c, o) => c.listEbuyRequests(o), ShapeConfig.EBUY_REQUESTS_MINIMAL],
    ["getEbuyRequest", (c, o) => c.getEbuyRequest("RFQ1", o), ShapeConfig.EBUY_REQUESTS_COMPREHENSIVE],
    ["listEntityContracts", (c, o) => c.listEntityContracts("UEI1", o), ShapeConfig.CONTRACTS_MINIMAL],
    ["listEntityIdvs", (c, o) => c.listEntityIdvs("UEI1", o), ShapeConfig.IDVS_MINIMAL],
    ["listEntityOtas", (c, o) => c.listEntityOtas("UEI1", o), ShapeConfig.OTAS_MINIMAL],
    ["listEntityOtidvs", (c, o) => c.listEntityOtidvs("UEI1", o), ShapeConfig.OTIDVS_MINIMAL],
    ["listEntitySubawards", (c, o) => c.listEntitySubawards("UEI1", o), ShapeConfig.SUBAWARDS_MINIMAL],
    ["listGsaElibraryContracts", (c, o) => c.listGsaElibraryContracts(o), ShapeConfig.GSA_ELIBRARY_CONTRACTS_MINIMAL],
    ["listItDashboard", (c, o) => c.listItDashboard(o), ShapeConfig.ITDASHBOARD_INVESTMENTS_MINIMAL],
    ["getItDashboard", (c, o) => c.getItDashboard("UII1", o), ShapeConfig.ITDASHBOARD_INVESTMENTS_COMPREHENSIVE],
    ["listOrganizations", (c, o) => c.listOrganizations(o), ShapeConfig.ORGANIZATIONS_MINIMAL],
    ["getOrganization", (c, o) => c.getOrganization("ORG1", o), ShapeConfig.ORGANIZATIONS_MINIMAL],
    ["listOtas", (c, o) => c.listOtas(o), ShapeConfig.OTAS_MINIMAL],
    ["getOta", (c, o) => c.getOta("OTA1", o), ShapeConfig.OTAS_MINIMAL],
    ["listOtidvs", (c, o) => c.listOtidvs(o), ShapeConfig.OTIDVS_MINIMAL],
    ["getOtidv", (c, o) => c.getOtidv("OT1", o), ShapeConfig.OTIDVS_MINIMAL],
    ["listOtidvAwards", (c, o) => c.listOtidvAwards("OT1", o), ShapeConfig.CONTRACTS_MINIMAL],
    ["listProtests", (c, o) => c.listProtests(o), ShapeConfig.PROTESTS_MINIMAL],
    ["getProtest", (c, o) => c.getProtest("CASE1", o), ShapeConfig.PROTESTS_MINIMAL],
    ["listSubawards", (c, o) => c.listSubawards(o), ShapeConfig.SUBAWARDS_MINIMAL],
    ["getSubaward", (c, o) => c.getSubaward("SUB1", o), ShapeConfig.SUBAWARDS_MINIMAL],
  ];

  it.each(ROUTES)("%s sends its default shape", async (_name, call, shape) => {
    const { client, urls } = makeClient();
    await call(client, {});
    expect(urls[0].searchParams.get("shape")).toBe(shape);
  });

  it.each(ROUTES)("%s sends no shape when the caller passes an empty one", async (_name, call) => {
    const { client, urls } = makeClient();
    await call(client, { shape: "" });
    expect(urls[0].searchParams.has("shape")).toBe(false);
  });
});

describe("default limits", () => {
  it.each([
    ["listAssistanceGrantListings", (c: TangoClient) => c.listAssistanceGrantListings("K"), "10"],
    ["listAssistanceDirectPaymentTransactions", (c: TangoClient) => c.listAssistanceDirectPaymentTransactions("K"), "100"],
    ["getContractTransactions", (c: TangoClient) => c.getContractTransactions("K"), "100"],
    ["listIdvTransactions", (c: TangoClient) => c.listIdvTransactions("K"), "100"],
    ["listSubawards", (c: TangoClient) => c.listSubawards(), "25"],
  ])("%s sends limit=%s", async (_name, call, limit) => {
    const { client, urls } = makeClient();
    await call(client);
    expect(urls[0].searchParams.get("limit")).toBe(limit);
  });

  it("listWebhookAlerts sends no limit", async () => {
    const { client, urls } = makeClient();
    await client.listWebhookAlerts();
    expect(urls[0].searchParams.has("limit")).toBe(false);
  });
});
