/**
 * Fields the API serves that the client-side shape validator must accept.
 *
 * Each case shapes a real API field through the public client against a stubbed response, so a schema that lags the API fails here with `ShapeValidationError` instead of in a user's code.
 */

import { TangoClient } from "../../src/client.js";

type RecordedCall = { url: string };

function makeClient(body: unknown): { client: TangoClient; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = (async (url: string | URL) => {
    calls.push({ url: String(url) });
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify(body);
      },
    };
  }) as unknown as typeof fetch;
  const client = new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 });
  return { client, calls };
}

const ATTACHMENTS_SHAPE = "title,attachments(name,doc_role,doc_role_alt)";

const ATTACHMENTS = [
  { name: "Performance Work Statement.pdf", doc_role: "requirement", doc_role_alt: "terms" },
  { name: "Pricing Sheet.xlsx", doc_role: "pricing", doc_role_alt: null },
];

function page(record: Record<string, unknown>): Record<string, unknown> {
  return { count: 1, next: null, previous: null, results: [record] };
}

describe("attachment document roles on opportunities and notices", () => {
  it("getOpportunity shapes attachments(name,doc_role,doc_role_alt)", async () => {
    const { client, calls } = makeClient({ title: "Base ops", attachments: ATTACHMENTS });
    const opp = await client.getOpportunity("opp-1", { shape: ATTACHMENTS_SHAPE });

    expect(new URL(calls[0].url).searchParams.get("shape")).toBe(ATTACHMENTS_SHAPE);
    expect(opp.attachments).toEqual(ATTACHMENTS.map((a) => ({ ...a, extra: {} })));
  });

  it("listOpportunities shapes attachments(name,doc_role,doc_role_alt)", async () => {
    const { client } = makeClient(page({ title: "Base ops", attachments: ATTACHMENTS }));
    const resp = await client.listOpportunities({ shape: ATTACHMENTS_SHAPE });

    expect(resp.results[0].attachments).toEqual(ATTACHMENTS.map((a) => ({ ...a, extra: {} })));
  });

  it("getNotice shapes attachments(name,doc_role,doc_role_alt)", async () => {
    const { client } = makeClient({ title: "Base ops", attachments: ATTACHMENTS });
    const notice = await client.getNotice("notice-1", { shape: ATTACHMENTS_SHAPE });

    expect(notice.attachments).toEqual(ATTACHMENTS.map((a) => ({ ...a, extra: {} })));
  });

  it("listNotices shapes attachments(name,doc_role,doc_role_alt)", async () => {
    const { client } = makeClient(page({ title: "Base ops", attachments: ATTACHMENTS }));
    const resp = await client.listNotices({ shape: ATTACHMENTS_SHAPE });

    expect(resp.results[0].attachments).toEqual(ATTACHMENTS.map((a) => ({ ...a, extra: {} })));
  });
});

describe("SLED delisting and jurisdiction provenance", () => {
  const SHAPE = "opportunity_id,status,status_reason,delisted_at,meta(attachment_count,jurisdiction_declared)";
  const RECORD = {
    opportunity_id: "sled-1",
    status: "closed",
    status_reason: "delisted",
    delisted_at: "2026-09-12T14:03:00Z",
    meta: { attachment_count: 2, jurisdiction_declared: false },
  };

  it("listSledOpportunities shapes delisted_at and meta(jurisdiction_declared)", async () => {
    const { client } = makeClient(page(RECORD));
    const resp = await client.listSledOpportunities({ shape: SHAPE });
    const row = resp.results[0] as Record<string, unknown>;

    expect(row.status_reason).toBe("delisted");
    expect(row.delisted_at).toEqual(new Date("2026-09-12T14:03:00Z"));
    expect(row.meta).toEqual({ attachment_count: 2, jurisdiction_declared: false, extra: {} });
  });

  it("getSledOpportunity shapes delisted_at and meta(jurisdiction_declared)", async () => {
    const { client } = makeClient(RECORD);
    const row = await client.getSledOpportunity("sled-1", { shape: SHAPE });

    expect(row.delisted_at).toEqual(new Date("2026-09-12T14:03:00Z"));
    expect((row.meta as Record<string, unknown>).jurisdiction_declared).toBe(false);
  });
});

describe("attachment file and link counts (Tango API 5.9.0)", () => {
  const OPPORTUNITY_SHAPE = "opportunity_id,meta(attachments_count,files_count,links_count)";
  const NOTICE_SHAPE = "notice_id,attachment_count,file_count,link_count";

  it("getOpportunity shapes meta(files_count,links_count) beside attachments_count", async () => {
    const record = { opportunity_id: "opp-1", meta: { attachments_count: 6, files_count: 4, links_count: 1 } };
    const { client, calls } = makeClient(record);
    const opp = await client.getOpportunity("opp-1", { shape: OPPORTUNITY_SHAPE });

    expect(new URL(calls[0].url).searchParams.get("shape")).toBe(OPPORTUNITY_SHAPE);
    expect(opp.meta).toEqual({ attachments_count: 6, files_count: 4, links_count: 1, extra: {} });
  });

  it("listOpportunities keeps an uncounted opportunity's counts null rather than zero", async () => {
    const record = { opportunity_id: "opp-2", meta: { attachments_count: 3, files_count: null, links_count: null } };
    const { client } = makeClient(page(record));
    const resp = await client.listOpportunities({ shape: OPPORTUNITY_SHAPE });

    expect(resp.results[0].meta).toEqual({ attachments_count: 3, files_count: null, links_count: null, extra: {} });
  });

  it("getNotice shapes file_count and link_count beside attachment_count", async () => {
    const record = { notice_id: "notice-1", attachment_count: 6, file_count: 4, link_count: 1 };
    const { client, calls } = makeClient(record);
    const notice = await client.getNotice("notice-1", { shape: NOTICE_SHAPE });

    expect(new URL(calls[0].url).searchParams.get("shape")).toBe(NOTICE_SHAPE);
    expect(notice).toMatchObject(record);
  });

  it("listNotices keeps an uncounted notice's counts null rather than zero", async () => {
    const record = { notice_id: "notice-2", attachment_count: 3, file_count: null, link_count: null };
    const { client } = makeClient(page(record));
    const resp = await client.listNotices({ shape: NOTICE_SHAPE });

    expect(resp.results[0]).toMatchObject(record);
  });
});

describe("fields the API added between 5.3.0 and 5.8.0", () => {
  it("listOpportunities shapes the award leaves and the awards expand", async () => {
    const shape = "opportunity_id,awarded,award_count,awardee_uei,awards(award_number,award_date,awardee_uei)";
    const record = {
      opportunity_id: "opp-1",
      awarded: true,
      award_count: 2,
      awardee_uei: "ABCDEFGHJKL1",
      awards: [
        { award_number: "W912DY26C0001", award_date: "2026-05-04", awardee_uei: "ABCDEFGHJKL1" },
        { award_number: "W912DY26C0002", award_date: "2026-05-11", awardee_uei: "ZYXWVUTSRQP9" },
      ],
    };
    const { client } = makeClient(page(record));
    const row = (await client.listOpportunities({ shape })).results[0];

    expect(row.awarded).toBe(true);
    expect(row.award_count).toBe(2);
    expect(row.awards).toEqual([
      { award_number: "W912DY26C0001", award_date: new Date("2026-05-04"), awardee_uei: "ABCDEFGHJKL1", extra: {} },
      { award_number: "W912DY26C0002", award_date: new Date("2026-05-11"), awardee_uei: "ZYXWVUTSRQP9", extra: {} },
    ]);
  });

  it.each([
    ["listExclusions", "exclusion_key,organization_id,organization(agency_name,department_name)"],
    ["listSbirTopics", "topic_id,cycle_name,organization(agency_code,agency_name)"],
    ["listSbirSolicitations", "solicitation_id,organization(organization_id,agency_name)"],
    ["listVehicles", "uuid,holder_count,order_winner_count"],
  ] as const)("%s accepts %s", async (method, shape) => {
    const { client, calls } = makeClient(page({}));
    await client[method]({ shape });

    expect(new URL(calls[0].url).searchParams.get("shape")).toBe(shape);
  });
});

describe("fields the API added in 5.11.0", () => {
  const SHAPE = "title,attachments(name,extracted_text,extraction_status)";
  const ATTACHMENTS_WITH_STATUS = [
    { name: "Statement of Work.pdf", extracted_text: "Scope of work", extraction_status: "completed" },
    { name: "Drawings.dwg", extracted_text: null, extraction_status: "unsupported" },
  ];

  it("getOpportunity shapes attachments(extraction_status)", async () => {
    const { client, calls } = makeClient({ title: "Base ops", attachments: ATTACHMENTS_WITH_STATUS });
    const opp = await client.getOpportunity("opp-1", { shape: SHAPE });

    expect(new URL(calls[0].url).searchParams.get("shape")).toBe(SHAPE);
    expect(opp.attachments).toEqual(ATTACHMENTS_WITH_STATUS.map((a) => ({ ...a, extra: {} })));
  });

  it("listNotices shapes attachments(extraction_status)", async () => {
    const { client } = makeClient(page({ title: "Base ops", attachments: ATTACHMENTS_WITH_STATUS }));
    const resp = await client.listNotices({ shape: SHAPE });

    expect(resp.results[0].attachments).toEqual(ATTACHMENTS_WITH_STATUS.map((a) => ({ ...a, extra: {} })));
  });

  it("listVehicles shapes opportunity(meta(files_count,links_count))", async () => {
    const shape = "uuid,opportunity(opportunity_id,meta(files_count,links_count))";
    const record = { uuid: "veh-1", opportunity: { opportunity_id: "opp-1", meta: { files_count: 4, links_count: null } } };
    const { client } = makeClient(page(record));
    const resp = await client.listVehicles({ shape });

    expect(resp.results[0].opportunity).toEqual({ opportunity_id: "opp-1", meta: { files_count: 4, links_count: null, extra: {} }, extra: {} });
  });
});

describe("meta(notice_type(code,type)) on opportunities and notices (Tango API 5.20.2)", () => {
  const NOTICE_TYPE = { code: "o", type: "Solicitation" };

  it("getOpportunity shapes meta(notice_type(code,type))", async () => {
    const shape = "opportunity_id,meta(notice_type(code,type))";
    const { client, calls } = makeClient({ opportunity_id: "opp-1", meta: { notice_type: NOTICE_TYPE } });
    const opp = await client.getOpportunity("opp-1", { shape });

    expect(new URL(calls[0].url).searchParams.get("shape")).toBe(shape);
    expect(opp.meta?.notice_type).toEqual({ ...NOTICE_TYPE, extra: {} });
  });

  it("listOpportunities shapes meta(notice_type(code,type))", async () => {
    const { client } = makeClient(page({ opportunity_id: "opp-1", meta: { notice_type: NOTICE_TYPE } }));
    const resp = await client.listOpportunities({ shape: "opportunity_id,meta(notice_type(code,type))" });

    expect(resp.results[0].meta?.notice_type).toEqual({ ...NOTICE_TYPE, extra: {} });
  });

  it("getNotice shapes meta(notice_type(code,type))", async () => {
    const shape = "notice_id,meta(notice_type(code,type))";
    const { client, calls } = makeClient({ notice_id: "notice-1", meta: { notice_type: NOTICE_TYPE } });
    const notice = await client.getNotice("notice-1", { shape });

    expect(new URL(calls[0].url).searchParams.get("shape")).toBe(shape);
    expect(notice.meta?.notice_type).toEqual({ ...NOTICE_TYPE, extra: {} });
  });

  it("listNotices reads a notice type whose code and type are null", async () => {
    const { client } = makeClient(page({ notice_id: "notice-2", meta: { notice_type: { code: null, type: null } } }));
    const resp = await client.listNotices({ shape: "notice_id,meta(notice_type(code,type))" });

    expect(resp.results[0].meta?.notice_type).toEqual({ code: null, type: null, extra: {} });
  });

  it("listVehicles shapes opportunity(meta(notice_type(code,type)))", async () => {
    const shape = "uuid,opportunity(opportunity_id,meta(notice_type(code,type)))";
    const record = { uuid: "veh-1", opportunity: { opportunity_id: "opp-1", meta: { notice_type: NOTICE_TYPE } } };
    const { client } = makeClient(page(record));
    const resp = await client.listVehicles({ shape });

    expect(resp.results[0].opportunity?.meta?.notice_type).toEqual({ ...NOTICE_TYPE, extra: {} });
  });
});

describe("entity business_types is a list of {code, description}", () => {
  const BUSINESS_TYPES = [
    { code: "2X", description: "For Profit Organization" },
    { code: "A6", description: "SBA Certified 8(a) Program Participant" },
  ];

  it("listEntities expands business_types(code,description) into a list", async () => {
    const { client } = makeClient(page({ uei: "UEI123", business_types: BUSINESS_TYPES }));
    const res = await client.listEntities({ shape: "uei,business_types(code,description)" });
    expect(res.results[0].business_types).toEqual(BUSINESS_TYPES.map((t) => ({ ...t, extra: {} })));
  });

  it("getEntity reads a business_types(code) expand as a list", async () => {
    const { client } = makeClient({ uei: "UEI123", business_types: [{ code: "2X" }, { code: "A6" }] });
    const entity = await client.getEntity("UEI123", { shape: "uei,business_types(code)" });
    expect(entity.business_types).toEqual([
      { code: "2X", extra: {} },
      { code: "A6", extra: {} },
    ]);
  });

  it("still passes the bare field through as the API sent it", async () => {
    const { client } = makeClient(page({ uei: "UEI123", business_types: BUSINESS_TYPES }));
    const res = await client.listEntities({ shape: "uei,business_types" });
    expect(res.results[0].business_types).toEqual(BUSINESS_TYPES.map((t) => ({ ...t, extra: {} })));
  });
});
