/**
 * Every `iterate*` helper walks `next` with its route's own paging param and keeps the caller's options on each page.
 */

import { TangoClient } from "../../src/client.js";

function makeClient(mode: "page" | "cursor"): { client: TangoClient; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl = (async (url: string | URL) => {
    const u = new URL(String(url));
    urls.push(u);
    const first = urls.length === 1;
    const next = first ? `${u.origin}${u.pathname}?${mode === "page" ? "page=2" : "cursor=CUR2"}&limit=7` : null;
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({ count: 2, next, previous: null, results: [{ n: urls.length }] });
      },
    };
  }) as unknown as typeof fetch;
  return { client: new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 }), urls };
}

type Walk = (c: TangoClient) => AsyncIterableIterator<unknown>;

const PAGE_ROUTES: Array<[string, Walk]> = [
  ["iterateAgencies", (c) => c.iterateAgencies({ limit: 7 })],
  ["iterateAssistanceListings", (c) => c.iterateAssistanceListings({ limit: 7 })],
  ["iterateBudgetAccounts", (c) => c.iterateBudgetAccounts({ limit: 7 })],
  ["iterateBusinessTypes", (c) => c.iterateBusinessTypes({ limit: 7 })],
  ["iterateContractAppeals", (c) => c.iterateContractAppeals({ limit: 7 })],
  ["iterateDepartments", (c) => c.iterateDepartments({ limit: 7 })],
  ["iterateEbuyRequests", (c) => c.iterateEbuyRequests({ limit: 7 })],
  ["iterateFederalRegisterDocuments", (c) => c.iterateFederalRegisterDocuments({ limit: 7 })],
  ["iterateGsaElibraryContracts", (c) => c.iterateGsaElibraryContracts({ limit: 7 })],
  ["iterateItDashboard", (c) => c.iterateItDashboard({ limit: 7 })],
  ["iterateMasSins", (c) => c.iterateMasSins({ limit: 7 })],
  ["iterateNaics", (c) => c.iterateNaics({ limit: 7 })],
  ["iterateAwardAnnouncements", (c) => c.iterateAwardAnnouncements({ limit: 7 })],
  ["iterateOffices", (c) => c.iterateOffices({ limit: 7 })],
  ["iterateOrganizations", (c) => c.iterateOrganizations({ limit: 7 })],
  ["iterateProtests", (c) => c.iterateProtests({ limit: 7 })],
  ["iteratePsc", (c) => c.iteratePsc({ limit: 7 })],
  ["iterateSubawards", (c) => c.iterateSubawards({ limit: 7 })],
  ["iterateWebhookEndpoints", (c) => c.iterateWebhookEndpoints({ limit: 7 })],
  ["iterateAssistanceGrantListings", (c) => c.iterateAssistanceGrantListings("K", { limit: 7 })],
  ["iterateAssistanceGrantTransactions", (c) => c.iterateAssistanceGrantTransactions("K", { limit: 7 })],
  ["iterateAssistanceLoanListings", (c) => c.iterateAssistanceLoanListings("K", { limit: 7 })],
  ["iterateAssistanceLoanTransactions", (c) => c.iterateAssistanceLoanTransactions("K", { limit: 7 })],
  ["iterateAssistanceDirectPaymentListings", (c) => c.iterateAssistanceDirectPaymentListings("K", { limit: 7 })],
  ["iterateAssistanceDirectPaymentTransactions", (c) => c.iterateAssistanceDirectPaymentTransactions("K", { limit: 7 })],
  ["iterateAssistanceOtherListings", (c) => c.iterateAssistanceOtherListings("K", { limit: 7 })],
  ["iterateAssistanceOtherTransactions", (c) => c.iterateAssistanceOtherTransactions("K", { limit: 7 })],
  ["iterateBudgetAccountQuarters", (c) => c.iterateBudgetAccountQuarters(7, { limit: 7 })],
  ["iterateBudgetAccountRecipients", (c) => c.iterateBudgetAccountRecipients(7, { limit: 7 })],
  ["iterateContractSubawards", (c) => c.iterateContractSubawards("K", { limit: 7 })],
  ["iterateContractTransactions", (c) => c.iterateContractTransactions("K", { limit: 7 })],
  ["iterateEntityBudgetFlows", (c) => c.iterateEntityBudgetFlows("UEI1", { limit: 7 })],
  ["iterateEntitySubawards", (c) => c.iterateEntitySubawards("UEI1", { limit: 7 })],
  ["iterateEntityLcats", (c) => c.iterateEntityLcats("UEI1", { limit: 7 })],
  ["iterateIdvLcats", (c) => c.iterateIdvLcats("K", { limit: 7 })],
  ["iterateIdvTransactions", (c) => c.iterateIdvTransactions("K", { limit: 7 })],
  ["iterateSledOpportunityRevisions", (c) => c.iterateSledOpportunityRevisions("OPP", { limit: 7 })],
  ["iterateVehicleAwardees", (c) => c.iterateVehicleAwardees("V", { limit: 7 })],
  ["iterateVehicleOrders", (c) => c.iterateVehicleOrders("V", { limit: 7 })],
];

const CURSOR_ROUTES: Array<[string, Walk]> = [
  ["iterateAgencyAwardingContracts", (c) => c.iterateAgencyAwardingContracts("9700", { limit: 7 })],
  ["iterateAgencyFundingContracts", (c) => c.iterateAgencyFundingContracts("9700", { limit: 7 })],
  ["iterateEntityContracts", (c) => c.iterateEntityContracts("UEI1", { limit: 7 })],
  ["iterateEntityIdvs", (c) => c.iterateEntityIdvs("UEI1", { limit: 7 })],
  ["iterateEntityOtas", (c) => c.iterateEntityOtas("UEI1", { limit: 7 })],
  ["iterateEntityOtidvs", (c) => c.iterateEntityOtidvs("UEI1", { limit: 7 })],
  ["iterateIdvAwards", (c) => c.iterateIdvAwards("K", { limit: 7 })],
  ["iterateIdvChildIdvs", (c) => c.iterateIdvChildIdvs({ key: "K", limit: 7 })],
  ["iterateOtas", (c) => c.iterateOtas({ limit: 7 })],
  ["iterateOtidvs", (c) => c.iterateOtidvs({ limit: 7 })],
  ["iterateOtidvAwards", (c) => c.iterateOtidvAwards("K", { limit: 7 })],
];

async function drain(walk: AsyncIterableIterator<unknown>): Promise<number> {
  let n = 0;
  for await (const _row of walk) n += 1;
  return n;
}

describe("page-numbered iterators", () => {
  it.each(PAGE_ROUTES)("%s follows ?page= and keeps limit", async (_name, walk) => {
    const { client, urls } = makeClient("page");
    expect(await drain(walk(client))).toBe(2);
    expect(urls).toHaveLength(2);
    expect(urls[1].pathname).toBe(urls[0].pathname);
    expect(urls[1].searchParams.get("page")).toBe("2");
    expect(urls[1].searchParams.has("cursor")).toBe(false);
    expect(urls[1].searchParams.get("limit")).toBe("7");
  });

  it("iterateWebhookAlerts follows ?page= and keeps page_size", async () => {
    const { client, urls } = makeClient("page");
    expect(await drain(client.iterateWebhookAlerts({ pageSize: 7 }))).toBe(2);
    expect(urls[1].searchParams.get("page")).toBe("2");
    expect(urls[1].searchParams.get("page_size")).toBe("7");
  });
});

describe("keyset iterators", () => {
  it.each(CURSOR_ROUTES)("%s follows ?cursor= and never sends page", async (_name, walk) => {
    const { client, urls } = makeClient("cursor");
    expect(await drain(walk(client))).toBe(2);
    expect(urls).toHaveLength(2);
    expect(urls[1].searchParams.get("cursor")).toBe("CUR2");
    expect(urls[1].searchParams.has("page")).toBe(false);
    expect(urls[1].searchParams.get("limit")).toBe("7");
  });
});

describe("iterators resume where the caller says", () => {
  it("starts a keyset walk at the caller's cursor, then follows next", async () => {
    const { client, urls } = makeClient("cursor");
    expect(await drain(client.iterateContracts({ cursor: "CUR1", limit: 7 }))).toBe(2);
    expect(urls.map((u) => u.searchParams.get("cursor"))).toEqual(["CUR1", "CUR2"]);
  });

  it("starts a page-numbered walk at the caller's page, then follows next", async () => {
    const { client, urls } = makeClient("page");
    expect(await drain(client.iterateGrants({ page: 5, limit: 7 }))).toBe(2);
    expect(urls.map((u) => u.searchParams.get("page"))).toEqual(["5", "2"]);
  });

  it("starts a sub-resource walk at the caller's page", async () => {
    const { client, urls } = makeClient("page");
    expect(await drain(client.iterate("listAssistanceGrantTransactions", "K", { page: 3 }))).toBe(2);
    expect(urls.map((u) => u.searchParams.get("page"))).toEqual(["3", "2"]);
  });
});

describe("iterate() with a sub-resource list", () => {
  it("takes the parent id before the options", async () => {
    const { client, urls } = makeClient("cursor");
    expect(await drain(client.iterate("listEntityContracts", "UEI1", { limit: 7, search: "drone" }))).toBe(2);
    expect(urls.map((u) => u.pathname)).toEqual(["/api/entities/UEI1/contracts/", "/api/entities/UEI1/contracts/"]);
    expect(urls[1].searchParams.get("search")).toBe("drone");
  });
});
