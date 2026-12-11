/**
 * The seven subgrant routes: paths, the default shape, the canonical filters, and paging.
 */

import { TangoClient } from "../../src/client.js";
import { ShapeConfig } from "../../src/config.js";
import { TangoValidationError } from "../../src/errors.js";
import type { Subgrant } from "../../src/models/Subgrant.js";

function makeClient(body: unknown = { count: 0, next: null, previous: null, results: [] }): { client: TangoClient; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl = (async (url: string | URL) => {
    urls.push(new URL(String(url)));
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify(body);
      },
    };
  }) as unknown as typeof fetch;
  return { client: new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 }), urls };
}

const KEY = "ASST_NON_1234_8900";

const LISTS: Array<[string, (c: TangoClient, o?: object) => Promise<unknown>, string]> = [
  ["listSubgrants", (c, o) => c.listSubgrants(o), "/api/assistance/subgrants/"],
  ["listAssistanceGrantSubgrants", (c, o) => c.listAssistanceGrantSubgrants(KEY, o), `/api/assistance/grants/${KEY}/subgrants/`],
  ["listAssistanceLoanSubgrants", (c, o) => c.listAssistanceLoanSubgrants(KEY, o), `/api/assistance/loans/${KEY}/subgrants/`],
  [
    "listAssistanceDirectPaymentSubgrants",
    (c, o) => c.listAssistanceDirectPaymentSubgrants(KEY, o),
    `/api/assistance/direct_payments/${KEY}/subgrants/`,
  ],
  ["listAssistanceOtherSubgrants", (c, o) => c.listAssistanceOtherSubgrants(KEY, o), `/api/assistance/other/${KEY}/subgrants/`],
  ["listEntitySubgrants", (c, o) => c.listEntitySubgrants("UEI123", o), "/api/entities/UEI123/subgrants/"],
];

describe("subgrant lists", () => {
  it.each(LISTS)("%s pages at 25 with SUBGRANTS_MINIMAL by default", async (_name, call, path) => {
    const { client, urls } = makeClient();
    await call(client);
    expect(urls[0].pathname).toBe(path);
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ page: "1", limit: "25", shape: ShapeConfig.SUBGRANTS_MINIMAL });
  });

  it.each(LISTS)("%s sends every canonical filter under the API's name", async (_name, call) => {
    const { client, urls } = makeClient();
    await call(client, {
      assistance_listing: "12.300",
      award_key: "AK",
      fain: "N00014",
      fiscal_year: 2025,
      fiscal_year_gte: 2020,
      fiscal_year_lte: 2026,
      include_retired: true,
      key: "k1|k2",
      prime_assistance_group: "grant|loan",
      prime_uei: "P1",
      recipient: "acme",
      sub_uei: "S1",
      ordering: "-last_modified_date",
      page: 2,
      limit: 50,
      shape: "key,award_key",
      flat: true,
      joiner: "__",
    });
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({
      page: "2",
      limit: "50",
      shape: "key,award_key",
      flat: "true",
      joiner: "__",
      assistance_listing: "12.300",
      award_key: "AK",
      fain: "N00014",
      fiscal_year: "2025",
      fiscal_year_gte: "2020",
      fiscal_year_lte: "2026",
      include_retired: "true",
      key: "k1|k2",
      prime_assistance_group: "grant|loan",
      prime_uei: "P1",
      recipient: "acme",
      sub_uei: "S1",
      ordering: "-last_modified_date",
    });
  });

  it("returns rows parsed as Subgrant, unknown keys kept", async () => {
    const row = {
      award_key: "AK",
      prime_recipient: { uei: "P1", display_name: "Prime" },
      subgrant_details: { action_date: "2024-01-15", amount: 1234.5 },
      subgrant_recipient: { uei: "S1", display_name: "Sub" },
      zz_extra: "kept",
    };
    const { client } = makeClient({ count: 1, next: null, previous: null, results: [row] });
    const page = await client.listSubgrants();
    const { zz_extra, ...declared } = row;
    expect(page.results).toEqual([
      {
        ...declared,
        prime_recipient: { ...row.prime_recipient, extra: {} },
        subgrant_details: { action_date: new Date("2024-01-15"), amount: "1234.5", extra: {} },
        subgrant_recipient: { ...row.subgrant_recipient, extra: {} },
        extra: { zz_extra },
      },
    ]);
    const first: Subgrant = page.results[0];
    expect(first.subgrant_details?.amount).toBe("1234.5");
    expect(first.subgrant_details?.action_date).toEqual(new Date("2024-01-15"));
    expect(first.extra.zz_extra).toBe("kept");
  });

  it.each(LISTS.slice(1))("%s rejects an empty parent key before sending", async (name) => {
    const { client, urls } = makeClient();
    await expect((client as unknown as Record<string, (k: string) => Promise<unknown>>)[name]("")).rejects.toBeInstanceOf(TangoValidationError);
    expect(urls).toHaveLength(0);
  });
});

describe("getSubgrant", () => {
  it("gets a report by UUID with SUBGRANTS_MINIMAL by default", async () => {
    const { client, urls } = makeClient({ key: "6f1c" });
    const row = await client.getSubgrant("6f1c");
    expect(urls[0].pathname).toBe("/api/assistance/subgrants/6f1c/");
    expect(urls[0].searchParams.get("shape")).toBe(ShapeConfig.SUBGRANTS_MINIMAL);
    expect(row).toEqual({ key: "6f1c", extra: {} });
  });

  it("threads shape, flat, flatLists, and joiner", async () => {
    const { client, urls } = makeClient({});
    await client.getSubgrant("6f1c", { shape: "key,subgrant_details(*)", flat: true, flatLists: true, joiner: "__" });
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ shape: "key,subgrant_details(*)", flat: "true", flat_lists: "true", joiner: "__" });
  });
});

describe("subgrant iterators", () => {
  it.each([
    ["iterateSubgrants", (c: TangoClient) => c.iterateSubgrants({ limit: 7 })],
    ["iterateAssistanceGrantSubgrants", (c: TangoClient) => c.iterateAssistanceGrantSubgrants(KEY, { limit: 7 })],
    ["iterateAssistanceLoanSubgrants", (c: TangoClient) => c.iterateAssistanceLoanSubgrants(KEY, { limit: 7 })],
    ["iterateAssistanceDirectPaymentSubgrants", (c: TangoClient) => c.iterateAssistanceDirectPaymentSubgrants(KEY, { limit: 7 })],
    ["iterateAssistanceOtherSubgrants", (c: TangoClient) => c.iterateAssistanceOtherSubgrants(KEY, { limit: 7 })],
    ["iterateEntitySubgrants", (c: TangoClient) => c.iterateEntitySubgrants("UEI123", { limit: 7 })],
  ])("%s follows ?page= until next is null", async (_name, walk) => {
    const urls: URL[] = [];
    const fetchImpl = (async (url: string | URL) => {
      const u = new URL(String(url));
      urls.push(u);
      const next = urls.length === 1 ? `${u.origin}${u.pathname}?page=2&limit=7` : null;
      return { ok: true, status: 200, text: async () => JSON.stringify({ count: 2, next, previous: null, results: [{ n: urls.length }] }) };
    }) as unknown as typeof fetch;
    const client = new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 });
    const rows: unknown[] = [];
    for await (const row of walk(client)) rows.push(row);
    expect(rows).toEqual([{ extra: { n: 1 } }, { extra: { n: 2 } }]);
    expect(urls[1].searchParams.get("page")).toBe("2");
    expect(urls[1].searchParams.get("limit")).toBe("7");
  });
});
