/**
 * Row handling on `listOpportunities()` for the eBuy and combined listings, and `PaginatedResponse.upstreamWarnings`.
 */

import { TangoClient } from "../../src/client.js";
import { isEbuyOpportunity } from "../../src/index.js";
import type { EbuyOpportunityRecord } from "../../src/types.js";

function makeClient(body: unknown): TangoClient {
  const fetchImpl = (async () => ({
    ok: true,
    status: 200,
    headers: new Headers(),
    async text() {
      return JSON.stringify(body);
    },
  })) as unknown as typeof fetch;
  return new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 });
}

function page(results: unknown[], extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { count: results.length, next: null, previous: null, results, ...extra };
}

const EBUY_ROW: EbuyOpportunityRecord = {
  domain: "ebuy",
  request_id: "RFQ1835158",
  request_type: "RFQ",
  title: "Cloud migration support",
  description: "Migrate three workloads.",
  set_aside_type: "Small Business",
  contract_type: "Firm Fixed Price",
  award_method: "Best Value",
  reference_number: "36C10B26Q0012",
  buyer_name: "Jane Buyer",
  buyer_department: "Department of Veterans Affairs",
  buyer_agency: "Veterans Health Administration",
  posted_at: "2026-09-01T16:58:02+00:00",
  closes_at: "2026-10-01T16:00:00+00:00",
  new_field: "kept",
};

const SAM_ROW = {
  domain: "sam",
  notice_id: "0a1b2c3d4e5f60718293a4b5c6d7e8f9",
  title: "Janitorial services",
  office: { office_code: "W912DY", office_name: "Huntsville Center" },
  response_deadline: "2026-10-15T17:00:00Z",
  sam_url: "https://sam.gov/opp/0a1b2c3d4e5f60718293a4b5c6d7e8f9/view",
};

const SAM_ROW_PARSED = { ...SAM_ROW, response_deadline: new Date("2026-10-15T17:00:00Z") };

describe("listOpportunities — eBuy and combined rows", () => {
  it("returns every field of an eBuy row as the API sent it, unknown keys included", async () => {
    const client = makeClient(page([EBUY_ROW]));
    const res = await client.listOpportunities();

    const row = res.results[0];
    expect(row).toEqual(EBUY_ROW);
    expect(typeof row.posted_at).toBe("string");
    expect(row.new_field).toBe("kept");
    expect(isEbuyOpportunity(row)).toBe(true);
    if (isEbuyOpportunity(row)) {
      expect(row.closes_at).toBe("2026-10-01T16:00:00+00:00");
    }
  });

  it("parses a combined listing's SAM row against the whole schema and keeps its eBuy row typed, in the API's order", async () => {
    const client = makeClient(page([SAM_ROW, EBUY_ROW]));
    const res = await client.listOpportunities();

    expect(res.results).toEqual([SAM_ROW_PARSED, EBUY_ROW]);
    expect(res.results[0].notice_id).toBe(SAM_ROW.notice_id);
    expect(res.results[0].domain).toBe("sam");
    expect(res.results.map((row) => isEbuyOpportunity(row))).toEqual([false, true]);
  });

  it("still shapes a row with no domain key, alongside rows that carry one", async () => {
    const plain = {
      opportunity_id: "OPP-1",
      title: "Shaped",
      solicitation_number: "SOL-1",
      response_deadline: "2026-10-15T17:00:00Z",
      active: true,
      notice_id: "not in the shape",
    };
    const client = makeClient(page([EBUY_ROW, plain]));
    const res = await client.listOpportunities();

    const shaped = res.results[1];
    expect(Object.keys(shaped).sort()).toEqual(["active", "notice_id", "opportunity_id", "response_deadline", "solicitation_number", "title"]);
    expect(shaped.response_deadline).toBeInstanceOf(Date);
    expect(res.results[0]).toEqual(EBUY_ROW);
  });

  it("shapes a page with no domain key, keeping a key the API sent outside the shape", async () => {
    const plain = {
      opportunity_id: "OPP-1",
      title: "Shaped",
      solicitation_number: "SOL-1",
      response_deadline: "2026-10-15T17:00:00Z",
      active: true,
      notice_id: "not in the shape",
    };
    const client = makeClient(page([plain]));
    const res = await client.listOpportunities();

    expect(res.results).toEqual([
      {
        opportunity_id: "OPP-1",
        title: "Shaped",
        solicitation_number: "SOL-1",
        response_deadline: new Date("2026-10-15T17:00:00Z"),
        active: true,
        notice_id: "not in the shape",
      },
    ]);
    expect(isEbuyOpportunity(res.results[0])).toBe(false);
  });

  it("carries eBuy rows through iterateOpportunities", async () => {
    const client = makeClient(page([SAM_ROW, EBUY_ROW]));
    const rows: Record<string, unknown>[] = [];
    for await (const row of client.iterateOpportunities()) rows.push(row);

    expect(rows).toEqual([SAM_ROW_PARSED, EBUY_ROW]);
  });
});

describe("isEbuyOpportunity", () => {
  it.each([
    ["a SAM row", { domain: "sam" }],
    ["a row with no domain", { title: "x" }],
    ["null", null],
    ["an array", [{ domain: "ebuy" }]],
  ])("is false for %s", (_label, value) => {
    expect(isEbuyOpportunity(value)).toBe(false);
  });
});

describe("PaginatedResponse.upstreamWarnings", () => {
  it("lists the API's upstream_warnings", async () => {
    const client = makeClient(page([SAM_ROW], { count: null, upstream_warnings: ["ebuy: unavailable"] }));
    const res = await client.listOpportunities();

    expect(res.upstreamWarnings).toEqual(["ebuy: unavailable"]);
  });

  it.each([
    ["absent", {}],
    ["empty", { upstream_warnings: [] }],
    ["not a list", { upstream_warnings: "ebuy: unavailable" }],
  ])("is null when upstream_warnings is %s", async (_label, extra) => {
    const client = makeClient(page([SAM_ROW], extra));
    const res = await client.listOpportunities();

    expect(res.upstreamWarnings).toBeNull();
  });

  it("covers the generic list path too", async () => {
    const client = makeClient(page([], { upstream_warnings: ["ebuy: user token required"] }));
    const res = await client.listOtas();

    expect(res.upstreamWarnings).toEqual(["ebuy: user token required"]);
  });
});
