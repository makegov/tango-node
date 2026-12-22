/**
 * Tests for the DIBBS, exclusions, and SBIR/STTR endpoint families.
 *
 * Covers the request contract for each method — correct path, filters passed
 * through under the API's own param names, the documented default shape —
 * via the injected fetchImpl mock. Mirrors tango-python's
 * tests/test_dibbs_exclusions_sbir.py.
 */

import { TangoClient } from "../../src/client.js";
import { ShapeConfig } from "../../src/config.js";

type RecordedCall = { url: string; init?: RequestInit | undefined };

interface MockResponseBody {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results?: unknown[];
  [key: string]: unknown;
}

function recordingFetch(body: MockResponseBody | unknown = { count: 0, next: null, previous: null, results: [] }): {
  fetchImpl: typeof fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify(body);
      },
    };
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

function makeClient(body?: MockResponseBody | unknown): { client: TangoClient; calls: RecordedCall[] } {
  const { fetchImpl, calls } = recordingFetch(body);
  const client = new TangoClient({
    apiKey: "k",
    baseUrl: "http://localhost:8000",
    fetchImpl,
    retries: 0,
  });
  return { client, calls };
}

function params(calls: RecordedCall[]): URLSearchParams {
  return new URL(calls[0].url).searchParams;
}

describe("TangoClient — DIBBS RFQs", () => {
  it("listDibbsRfqs hits /api/dibbs/rfqs/ with filters under API param names", async () => {
    const { client, calls } = makeClient();
    await client.listDibbsRfqs({ nsn: "5310-00-000-0000", open: true, quantity_min: 5, limit: 10 });

    expect(calls[0].url).toContain("/api/dibbs/rfqs/");
    const p = params(calls);
    expect(p.get("nsn")).toBe("5310-00-000-0000");
    // `open` is the filter; `is_open` is query-time derived and not filterable.
    expect(p.get("open")).toBe("true");
    expect(p.has("is_open")).toBe(false);
    expect(p.get("quantity_min")).toBe("5");
    expect(p.get("page")).toBe("1");
    expect(p.get("limit")).toBe("10");
    expect(p.get("shape")).toBe(ShapeConfig.DIBBS_RFQS_MINIMAL);
  });

  it("listDibbsRfqs passes date-range and ordering params through", async () => {
    const { client, calls } = makeClient();
    await client.listDibbsRfqs({
      issue_date_after: "2026-01-01",
      return_by_date_before: "2026-02-01",
      set_aside: "SBA",
      ordering: "-return_by_date",
    });

    const p = params(calls);
    expect(p.get("issue_date_after")).toBe("2026-01-01");
    expect(p.get("return_by_date_before")).toBe("2026-02-01");
    expect(p.get("set_aside")).toBe("SBA");
    expect(p.get("ordering")).toBe("-return_by_date");
  });

  it("listDibbsRfqs honors an explicit shape and flat flags", async () => {
    const { client, calls } = makeClient();
    await client.listDibbsRfqs({ shape: "uuid,nsn", flat: true, flatLists: true });

    const p = params(calls);
    expect(p.get("shape")).toBe("uuid,nsn");
    expect(p.get("flat")).toBe("true");
    expect(p.get("flat_lists")).toBe("true");
  });

  it("getDibbsRfq uses the uuid route and the default minimal shape", async () => {
    const { client, calls } = makeClient({ uuid: "abc" });
    await client.getDibbsRfq("abc");

    expect(calls[0].url).toContain("/api/dibbs/rfqs/abc/");
    expect(params(calls).get("shape")).toBe(ShapeConfig.DIBBS_RFQS_MINIMAL);
  });

  it("getDibbsRfq requires uuid", async () => {
    const { client } = makeClient();
    await expect(client.getDibbsRfq("")).rejects.toThrow();
  });
});

describe("TangoClient — DIBBS RFPs", () => {
  it("listDibbsRfps hits /api/dibbs/rfps/ with filters passed through", async () => {
    const { client, calls } = makeClient();
    await client.listDibbsRfps({ buyer_code: "ABC", closes_date_after: "2026-01-01", open: true });

    expect(calls[0].url).toContain("/api/dibbs/rfps/");
    const p = params(calls);
    expect(p.get("buyer_code")).toBe("ABC");
    expect(p.get("closes_date_after")).toBe("2026-01-01");
    expect(p.get("open")).toBe("true");
    expect(p.has("is_open")).toBe(false);
    expect(p.get("shape")).toBe(ShapeConfig.DIBBS_RFPS_MINIMAL);
  });

  it("getDibbsRfp uses the uuid route", async () => {
    const { client, calls } = makeClient({ uuid: "abc" });
    await client.getDibbsRfp("abc");
    expect(calls[0].url).toContain("/api/dibbs/rfps/abc/");
    expect(params(calls).get("shape")).toBe(ShapeConfig.DIBBS_RFPS_MINIMAL);
  });

  it("getDibbsRfp requires uuid", async () => {
    const { client } = makeClient();
    await expect(client.getDibbsRfp("")).rejects.toThrow();
  });
});

describe("TangoClient — DIBBS awards", () => {
  it("listDibbsAwards hits /api/dibbs/awards/ with price bounds and pagination", async () => {
    const { client, calls } = makeClient();
    await client.listDibbsAwards({
      awardee_cage: "1ABC2",
      total_contract_price_min: 1000,
      total_contract_price_max: 50000,
      page: 3,
      limit: 50,
    });

    expect(calls[0].url).toContain("/api/dibbs/awards/");
    const p = params(calls);
    expect(p.get("awardee_cage")).toBe("1ABC2");
    expect(p.get("total_contract_price_min")).toBe("1000");
    expect(p.get("total_contract_price_max")).toBe("50000");
    expect(p.get("page")).toBe("3");
    expect(p.get("limit")).toBe("50");
    expect(p.get("shape")).toBe(ShapeConfig.DIBBS_AWARDS_MINIMAL);
  });

  it("listDibbsAwards passes limit through uncapped", async () => {
    const { client, calls } = makeClient();
    await client.listDibbsAwards({ limit: 500 });
    expect(params(calls).get("limit")).toBe("500");
  });

  it("getDibbsAward uses the uuid route", async () => {
    const { client, calls } = makeClient({ uuid: "abc" });
    await client.getDibbsAward("abc");
    expect(calls[0].url).toContain("/api/dibbs/awards/abc/");
    expect(params(calls).get("shape")).toBe(ShapeConfig.DIBBS_AWARDS_MINIMAL);
  });

  it("getDibbsAward requires uuid", async () => {
    const { client } = makeClient();
    await expect(client.getDibbsAward("")).rejects.toThrow();
  });
});

describe("TangoClient — DIBBS fsc filter", () => {
  it.each([
    ["listDibbsRfqs", "/api/dibbs/rfqs/"],
    ["listDibbsRfps", "/api/dibbs/rfps/"],
    ["listDibbsAwards", "/api/dibbs/awards/"],
  ] as const)("%s sends fsc as-is, pipe-separated OR intact", async (method, route) => {
    const { client, calls } = makeClient();
    await client[method]({ fsc: "6515|6530", nsn: "6515012345678" });

    expect(calls[0].url).toContain(route);
    const p = params(calls);
    expect(p.get("fsc")).toBe("6515|6530");
    expect(p.get("nsn")).toBe("6515012345678");
  });
});

describe("TangoClient — DIBBS RFQ parsed-document filters and expands", () => {
  it("listDibbsRfqs sends the four parsed-document filters, joining arrays with `|`", async () => {
    const { client, calls } = makeClient();
    await client.listDibbsRfqs({
      approved_source_cage_code: ["1ABC5", "2DEF6"],
      approved_part_number: "PN-100",
      reference_cage_code: "3GHI7|4JKL8",
      prior_awardee_cage_code: ["5MNO9"],
    });

    const p = params(calls);
    expect(p.get("approved_source_cage_code")).toBe("1ABC5|2DEF6");
    expect(p.get("approved_part_number")).toBe("PN-100");
    expect(p.get("reference_cage_code")).toBe("3GHI7|4JKL8");
    expect(p.get("prior_awardee_cage_code")).toBe("5MNO9");
  });

  it("listDibbsRfqs accepts a shape naming every parsed-document expand", async () => {
    const shape =
      "uuid,details(clin,delivery_days),approved_sources(*),reference_drawings(*),procurement_history(award_date,unit_cost),text(char_count,extraction_status)";
    const { client, calls } = makeClient();
    await client.listDibbsRfqs({ shape });

    expect(params(calls).get("shape")).toBe(shape);
  });

  it("getDibbsRfq decodes the parsed-document expands to their declared types", async () => {
    const { client } = makeClient({
      uuid: "abc",
      details: {
        clin: "0001",
        delivery_days: "120",
        first_article_required: "N",
        has_drawings: true,
        clause_codes: ["52.211-15", "252.211-7003"],
        packaging: { QTY_UNIT_PACK: "001", PRES_MAT: "00" },
      },
      approved_sources: [{ cage_code: "1ABC5", company_name: "ACME", part_number: "PN-100" }],
      reference_drawings: [{ cage_code: "3GHI7", drawing_number: "DWG-1", drawing_kind: "BASIC" }],
      procurement_history: [
        { award_date: "2026-03-04", cage_code: "5MNO9", contract_number: "SPE4A1-26-P-0001", quantity: 12, surplus: false, unit_cost: 41.5 },
      ],
      text: {
        char_count: 68000,
        page_count: 9,
        extraction_status: "completed",
        extracted_at: "2026-12-01T10:00:00Z",
        extracted_text: "SOLICITATION TEXT",
      },
    });

    const rfq = await client.getDibbsRfq("abc", {
      shape: "uuid,details(*),approved_sources(*),reference_drawings(*),procurement_history(*),text(*)",
    });

    expect(rfq.details?.delivery_days).toBe(120);
    expect(rfq.details?.first_article_required).toBe(false);
    expect(rfq.details?.clause_codes).toEqual(["52.211-15", "252.211-7003"]);
    expect(rfq.details?.packaging).toEqual({ QTY_UNIT_PACK: "001", PRES_MAT: "00" });
    expect(rfq.approved_sources?.[0]).toMatchObject({ cage_code: "1ABC5", company_name: "ACME", part_number: "PN-100" });
    expect(rfq.reference_drawings?.[0]).toMatchObject({ drawing_number: "DWG-1", drawing_kind: "BASIC" });
    const prior = rfq.procurement_history?.[0];
    expect(prior?.award_date).toBeInstanceOf(Date);
    expect(prior?.quantity).toBe("12");
    expect(prior?.unit_cost).toBe("41.5");
    expect(rfq.text?.extracted_at).toBeInstanceOf(Date);
    expect(rfq.text?.extracted_text).toBe("SOLICITATION TEXT");
    expect(rfq.text?.page_count).toBe(9);
  });
});

describe("TangoClient — exclusions", () => {
  it("listExclusions hits /api/exclusions/ with filters under API param names", async () => {
    const { client, calls } = makeClient();
    await client.listExclusions({
      uei: "ABC123DEF456",
      classification_type: "Firm",
      active: true,
      delisted: false,
      activate_date_after: "2020-01-01",
    });

    expect(calls[0].url).toContain("/api/exclusions/");
    const p = params(calls);
    expect(p.get("uei")).toBe("ABC123DEF456");
    expect(p.get("classification_type")).toBe("Firm");
    // `active` is the filter; `is_currently_excluded` is query-time derived.
    expect(p.get("active")).toBe("true");
    expect(p.has("is_currently_excluded")).toBe(false);
    expect(p.get("delisted")).toBe("false");
    expect(p.get("activate_date_after")).toBe("2020-01-01");
    expect(p.get("shape")).toBe(ShapeConfig.EXCLUSIONS_MINIMAL);
  });

  it("getExclusion uses the exclusion_key route", async () => {
    const { client, calls } = makeClient({ exclusion_key: "S4MEX-123" });
    await client.getExclusion("S4MEX-123");
    expect(calls[0].url).toContain("/api/exclusions/S4MEX-123/");
    expect(params(calls).get("shape")).toBe(ShapeConfig.EXCLUSIONS_MINIMAL);
  });

  it("getExclusion requires exclusion_key", async () => {
    const { client } = makeClient();
    await expect(client.getExclusion("")).rejects.toThrow();
  });
});

describe("TangoClient — SBIR topics", () => {
  it("listSbirTopics hits /api/sbir/topics/ with filters passed through", async () => {
    const { client, calls } = makeClient();
    await client.listSbirTopics({
      agency: "DOD",
      activity: "open",
      year: 2026,
      close_date_after: "2026-08-01",
      search: "autonomy",
    });

    expect(calls[0].url).toContain("/api/sbir/topics/");
    const p = params(calls);
    expect(p.get("agency")).toBe("DOD");
    expect(p.get("activity")).toBe("open");
    expect(p.get("year")).toBe("2026");
    expect(p.get("close_date_after")).toBe("2026-08-01");
    expect(p.get("search")).toBe("autonomy");
    expect(p.get("shape")).toBe(ShapeConfig.SBIR_TOPICS_MINIMAL);
  });

  it("getSbirTopic uses the topic_id route", async () => {
    const { client, calls } = makeClient({ topic_id: "T123" });
    await client.getSbirTopic("T123");
    expect(calls[0].url).toContain("/api/sbir/topics/T123/");
    expect(params(calls).get("shape")).toBe(ShapeConfig.SBIR_TOPICS_MINIMAL);
  });

  it("getSbirTopic requires topic_id", async () => {
    const { client } = makeClient();
    await expect(client.getSbirTopic("")).rejects.toThrow();
  });
});

describe("TangoClient — SBIR solicitations", () => {
  it("listSbirSolicitations hits /api/sbir/solicitations/ with filters passed through", async () => {
    const { client, calls } = makeClient();
    await client.listSbirSolicitations({
      program: "SBIR",
      out_of_cycle: false,
      start_date_after: "2026-01-01",
      solicitation_status: "Open",
    });

    expect(calls[0].url).toContain("/api/sbir/solicitations/");
    const p = params(calls);
    expect(p.get("program")).toBe("SBIR");
    expect(p.get("out_of_cycle")).toBe("false");
    expect(p.get("start_date_after")).toBe("2026-01-01");
    expect(p.get("solicitation_status")).toBe("Open");
    expect(p.get("shape")).toBe(ShapeConfig.SBIR_SOLICITATIONS_MINIMAL);
  });

  it("getSbirSolicitation uses the solicitation_id route", async () => {
    const { client, calls } = makeClient({ solicitation_id: "S1" });
    await client.getSbirSolicitation("S1");
    expect(calls[0].url).toContain("/api/sbir/solicitations/S1/");
    expect(params(calls).get("shape")).toBe(ShapeConfig.SBIR_SOLICITATIONS_MINIMAL);
  });

  it("getSbirSolicitation requires solicitation_id", async () => {
    const { client } = makeClient();
    await expect(client.getSbirSolicitation("")).rejects.toThrow();
  });
});

describe("TangoClient — joiner threading on the new list methods", () => {
  it("listDibbsRfqs does not send a caller-supplied joiner when flat is off", async () => {
    const { client, calls } = makeClient();
    await client.listDibbsRfqs({ joiner: "__" });

    const p = params(calls);
    expect(p.has("joiner")).toBe(false);
    expect(p.has("flat")).toBe(false);
  });

  it("listDibbsRfqs sends joiner with flat=true and unflattens with it", async () => {
    const { client, calls } = makeClient({
      count: 1,
      next: null,
      previous: null,
      results: [{ uuid: "u1", organization__agency_name: "DLA" }],
    });

    const res = await client.listDibbsRfqs({ shape: "uuid,organization(agency_name)", flat: true, joiner: "__" });

    const p = params(calls);
    expect(p.get("flat")).toBe("true");
    expect(p.get("joiner")).toBe("__");
    expect(res.results[0].uuid).toBe("u1");
    expect((res.results[0].organization as Record<string, unknown>).agency_name).toBe("DLA");
  });
});

describe("TangoClient — DIBBS/exclusions/SBIR list responses", () => {
  it("listExclusions returns a materialized paginated response", async () => {
    const { client } = makeClient({
      count: 1,
      next: null,
      previous: null,
      results: [{ exclusion_key: "K1", display_name: "ACME", is_currently_excluded: true }],
    });

    const res = await client.listExclusions();
    expect(res.count).toBe(1);
    expect(res.results).toHaveLength(1);
    expect(res.results[0].exclusion_key).toBe("K1");
    expect(res.results[0].is_currently_excluded).toBe(true);
  });

  it("listExclusions keeps more_locations as sent and reads references as an ExclusionReference", async () => {
    const moreLocations = { exclusionName: "ACME WEST", city: "Reno", stateOrProvinceCode: "NV" };
    const { client } = makeClient({
      count: 1,
      next: null,
      previous: null,
      results: [
        { exclusion_key: "K1", more_locations: moreLocations, references: { exclusionName: "ACME HOLDINGS", type: "Affiliate", zz_unknown: "kept" } },
      ],
    });

    const res = await client.listExclusions({ shape: "exclusion_key,more_locations,references" });
    expect(res.results[0].more_locations).toEqual(moreLocations);
    expect(res.results[0].references).toEqual({ exclusionName: "ACME HOLDINGS", type: "Affiliate", extra: { zz_unknown: "kept" } });
  });
});
