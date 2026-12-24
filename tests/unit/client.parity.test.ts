/**
 * Tests for Python-parity methods added in the api-parity branch.
 *
 * Each test exercises a single new method, capturing the URL + query
 * params + body and confirming the parsed response shape comes back.
 */

import { TangoClient } from "../../src/client.js";
import type { BudgetAccount } from "../../src/models/index.js";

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

describe("TangoClient — sub-detail methods", () => {
  it("getDepartment", async () => {
    const { client, calls } = makeClient({ code: "DOD", name: "Defense" });
    const res = await client.getDepartment("DOD");
    expect(calls[0].url).toContain("/api/departments/DOD/");
    expect(res.code).toBe("DOD");
  });

  it("getDepartment throws when code is empty", async () => {
    const { client } = makeClient();
    await expect(client.getDepartment("")).rejects.toThrow();
  });

  it("getBusinessType", async () => {
    const { client, calls } = makeClient({ code: "27" });
    await client.getBusinessType("27");
    expect(calls[0].url).toContain("/api/business_types/27/");
  });
});

describe("TangoClient — entity sub-resources", () => {
  it("listEntityContracts hits /api/entities/{uei}/contracts/", async () => {
    const { client, calls } = makeClient();
    await client.listEntityContracts("ABC123", { limit: 10, search: "drone" });
    expect(calls[0].url).toContain("/api/entities/ABC123/contracts/");
    expect(calls[0].url).toContain("limit=10");
    expect(calls[0].url).toContain("search=drone");
  });

  it("listEntityIdvs", async () => {
    const { client, calls } = makeClient();
    await client.listEntityIdvs("ABC123");
    expect(calls[0].url).toContain("/api/entities/ABC123/idvs/");
  });

  it("listEntityOtas", async () => {
    const { client, calls } = makeClient();
    await client.listEntityOtas("ABC123");
    expect(calls[0].url).toContain("/api/entities/ABC123/otas/");
  });

  it("listEntityOtidvs", async () => {
    const { client, calls } = makeClient();
    await client.listEntityOtidvs("ABC123");
    expect(calls[0].url).toContain("/api/entities/ABC123/otidvs/");
  });

  it("listEntitySubawards uses page-based pagination", async () => {
    const { client, calls } = makeClient();
    await client.listEntitySubawards("ABC123", { page: 2, limit: 50 });
    expect(calls[0].url).toContain("/api/entities/ABC123/subawards/");
    expect(calls[0].url).toContain("page=2");
    expect(calls[0].url).toContain("limit=50");
  });

  it("listEntityLcats", async () => {
    const { client, calls } = makeClient();
    await client.listEntityLcats("ABC123", { search: "engineer" });
    expect(calls[0].url).toContain("/api/entities/ABC123/lcats/");
    expect(calls[0].url).toContain("search=engineer");
  });

  it("getEntityMetrics", async () => {
    const { client, calls } = makeClient({ metrics: {} });
    await client.getEntityMetrics("ABC123", 12, "monthly");
    expect(calls[0].url).toContain("/api/entities/ABC123/metrics/12/monthly/");
  });

  it("getEntityMetrics requires uei", async () => {
    const { client } = makeClient();
    await expect(client.getEntityMetrics("", 12, "monthly")).rejects.toThrow();
  });

  it("listEntityContracts requires UEI", async () => {
    const { client } = makeClient();
    await expect(client.listEntityContracts("")).rejects.toThrow();
  });
});

describe("TangoClient — IDV sub-resources", () => {
  it("listIdvLcats", async () => {
    const { client, calls } = makeClient();
    await client.listIdvLcats("GS-00F-XXXX", { page: 1 });
    expect(calls[0].url).toContain("/api/idvs/GS-00F-XXXX/lcats/");
  });

  it("listIdvLcats requires key", async () => {
    const { client } = makeClient();
    await expect(client.listIdvLcats("")).rejects.toThrow();
  });
});

describe("TangoClient — agency sub-resources", () => {
  it("listAgencyAwardingContracts", async () => {
    const { client, calls } = makeClient();
    await client.listAgencyAwardingContracts("9700", { limit: 5 });
    expect(calls[0].url).toContain("/api/agencies/9700/contracts/awarding/");
    expect(calls[0].url).toContain("limit=5");
  });

  it("listAgencyFundingContracts", async () => {
    const { client, calls } = makeClient();
    await client.listAgencyFundingContracts("9700");
    expect(calls[0].url).toContain("/api/agencies/9700/contracts/funding/");
  });

  it("listAgencyAwardingContracts requires code", async () => {
    const { client } = makeClient();
    await expect(client.listAgencyAwardingContracts("")).rejects.toThrow();
  });
});

describe("TangoClient — typed metrics wrappers", () => {
  it("getNaicsMetrics", async () => {
    const { client, calls } = makeClient({});
    await client.getNaicsMetrics("541511", 12, "monthly");
    expect(calls[0].url).toContain("/api/naics/541511/metrics/12/monthly/");
  });

  it("getPscMetrics", async () => {
    const { client, calls } = makeClient({});
    await client.getPscMetrics("D302", 6, "quarterly");
    expect(calls[0].url).toContain("/api/psc/D302/metrics/6/quarterly/");
  });

  it("getNaicsMetrics requires code", async () => {
    const { client } = makeClient();
    await expect(client.getNaicsMetrics("", 12, "monthly")).rejects.toThrow();
  });
});

describe("TangoClient — webhook alerts CRUD parity", () => {
  it("listWebhookAlerts", async () => {
    const { client, calls } = makeClient({
      count: 1,
      next: null,
      previous: null,
      results: [{ alert_id: "a-1", name: "n", query_type: "contract", created_at: "2026-11-01T12:00:00", last_checked_at: null }],
    });
    const res = await client.listWebhookAlerts({ page: 2, pageSize: 10 });
    expect(calls[0].url).toContain("/api/webhooks/alerts/");
    expect(calls[0].url).toContain("page=2");
    expect(calls[0].url).toContain("page_size=10");
    expect(res.count).toBe(1);
    expect(res.results[0].created_at).toEqual(new Date("2026-11-01T12:00:00Z"));
    expect(res.results[0].last_checked_at).toBeNull();
  });

  it("getWebhookAlert", async () => {
    const { client, calls } = makeClient({ alert_id: "a-1", name: "n", created_at: "2026-11-01T12:00:00", last_checked_at: "2026-11-02T08:00:00" });
    const res = await client.getWebhookAlert("a-1");
    expect(calls[0].url).toContain("/api/webhooks/alerts/a-1/");
    expect(res.alert_id).toBe("a-1");
    expect(res.last_checked_at).toEqual(new Date("2026-11-02T08:00:00Z"));
  });

  it("getWebhookAlert requires id", async () => {
    const { client } = makeClient();
    await expect(client.getWebhookAlert("")).rejects.toThrow();
  });

  it("updateWebhookAlert maps camelCase fields to snake_case", async () => {
    const { client, calls } = makeClient({ alert_id: "a-1", name: "renamed" });
    await client.updateWebhookAlert("a-1", {
      name: "renamed",
      frequency: "daily",
      cronExpression: "0 9 * * *",
      isActive: false,
    });
    expect(calls[0].url).toContain("/api/webhooks/alerts/a-1/");
    expect(calls[0].init?.method).toBe("PATCH");
    const body = JSON.parse(String(calls[0].init?.body ?? "{}"));
    expect(body.name).toBe("renamed");
    expect(body.frequency).toBe("daily");
    expect(body.cron_expression).toBe("0 9 * * *");
    expect(body.is_active).toBe(false);
  });

  it("updateWebhookAlert requires id", async () => {
    const { client } = makeClient();
    await expect(client.updateWebhookAlert("", { name: "x" })).rejects.toThrow();
  });

  it("createWebhookAlert passes through endpoint when provided (multi-endpoint accounts)", async () => {
    const { client, calls } = makeClient({ alert_id: "a-1", name: "n", query_type: "contract" });
    await client.createWebhookAlert({
      name: "n",
      query_type: "contract",
      filters: { search: "drone" },
      endpoint: "ep-uuid-123",
    });
    expect(calls[0].url).toContain("/api/webhooks/alerts/");
    const body = JSON.parse(String(calls[0].init?.body ?? "{}"));
    expect(body.endpoint).toBe("ep-uuid-123");
    expect(body.name).toBe("n");
    expect(body.query_type).toBe("contract");
  });

  it("createWebhookAlert omits endpoint when not provided (single-endpoint auto-resolve)", async () => {
    const { client, calls } = makeClient({ alert_id: "a-1", name: "n", query_type: "contract" });
    await client.createWebhookAlert({
      name: "n",
      query_type: "contract",
      filters: { search: "drone" },
    });
    const body = JSON.parse(String(calls[0].init?.body ?? "{}"));
    expect(body).not.toHaveProperty("endpoint");
  });
});

describe("TangoClient — webhook test-delivery body shape", () => {
  it("testWebhookEndpoint sends canonical { endpoint } body key", async () => {
    const { client, calls } = makeClient({ success: true, status_code: 200 });
    await client.testWebhookEndpoint("ep-uuid-123");
    expect(calls[0].url).toContain("/api/webhooks/endpoints/test-delivery/");
    const body = JSON.parse(String(calls[0].init?.body ?? "{}"));
    expect(body.endpoint).toBe("ep-uuid-123");
    expect(body).not.toHaveProperty("endpoint_id");
  });

  it("testWebhookDelivery sends canonical { endpoint } when endpointId provided", async () => {
    const { client, calls } = makeClient({ success: true, status_code: 200 });
    await client.testWebhookDelivery({ endpointId: "ep-uuid-123" });
    const body = JSON.parse(String(calls[0].init?.body ?? "{}"));
    expect(body.endpoint).toBe("ep-uuid-123");
    expect(body).not.toHaveProperty("endpoint_id");
  });

  it("testWebhookDelivery sends empty body when endpointId omitted (auto-resolve)", async () => {
    const { client, calls } = makeClient({ success: true, status_code: 200 });
    await client.testWebhookDelivery();
    const body = JSON.parse(String(calls[0].init?.body ?? "{}"));
    expect(body).not.toHaveProperty("endpoint");
    expect(body).not.toHaveProperty("endpoint_id");
  });
});

describe("TangoClient — GSA eLibrary detail", () => {
  it("getGsaElibraryContract hits the detail path with the default minimal shape", async () => {
    const { client, calls } = makeClient({ uuid: "abc-123", contract_number: "GS-35F-0001", schedule: "MAS" });
    const res = await client.getGsaElibraryContract("abc-123");
    expect(calls[0].url).toContain("/api/gsa_elibrary_contracts/abc-123/");
    expect(calls[0].url).toContain("shape=");
    expect((res as Record<string, unknown>).contract_number).toBe("GS-35F-0001");
  });

  it("getGsaElibraryContract passes an explicit shape + flat params", async () => {
    const { client, calls } = makeClient({ uuid: "abc-123" });
    await client.getGsaElibraryContract("abc-123", { shape: "uuid,contract_number", flat: true });
    expect(calls[0].url).toContain("shape=uuid%2Ccontract_number");
    expect(calls[0].url).toContain("flat=true");
    expect(calls[0].url).toContain("joiner=.");
  });

  it("getGsaElibraryContract requires uuid", async () => {
    const { client } = makeClient();
    await expect(client.getGsaElibraryContract("")).rejects.toThrow();
  });
});

describe("TangoClient — GSA eLibrary listing status", () => {
  it("listGsaElibraryContracts sends no status filter by default", async () => {
    const { client, calls } = makeClient();
    await client.listGsaElibraryContracts();
    const params = new URL(calls[0].url).searchParams;
    expect(params.has("active")).toBe(false);
    expect(params.has("delisted")).toBe(false);
  });

  it.each([
    [{ active: true }, { active: "true" }],
    [{ active: false }, { active: "false" }],
    [{ delisted: true }, { delisted: "true" }],
    [{ delisted: false }, { delisted: "false" }],
  ])("listGsaElibraryContracts sends %o as %o", async (options, sent) => {
    const { client, calls } = makeClient();
    await client.listGsaElibraryContracts(options);
    const params = new URL(calls[0].url).searchParams;
    expect(Object.fromEntries([...params].filter(([k]) => k === "active" || k === "delisted"))).toEqual(sent);
  });

  it("listGsaElibraryContracts parses the listing status of a delisted contract", async () => {
    const { client } = makeClient({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          uuid: "abc-123",
          contract_number: "GS-35F-0001",
          schedule: "MAS",
          active: false,
          listed: false,
          delisted_on: "2026-11-02",
          current_option_period_end_date: "2027-03-31",
        },
      ],
    });
    const res = await client.listGsaElibraryContracts({ delisted: true });
    const row = res.results[0];
    expect(row.active).toBe(false);
    expect(row.listed).toBe(false);
    expect(row.delisted_on).toEqual(new Date("2026-11-02T00:00:00Z"));
    expect(row.current_option_period_end_date).toEqual(new Date("2027-03-31T00:00:00Z"));
  });

  it("getIdv parses the listing status on its embedded eLibrary contract", async () => {
    const { client } = makeClient({
      key: "IDV1",
      gsa_elibrary: {
        contract_number: "GS-35F-0001",
        active: false,
        listed: false,
        delisted_on: "2026-11-02",
        current_option_period_end_date: "2027-03-31",
      },
    });
    const idv = await client.getIdv("IDV1", { shape: "key,gsa_elibrary(contract_number,active,listed,delisted_on,current_option_period_end_date)" });
    expect(idv.gsa_elibrary?.active).toBe(false);
    expect(idv.gsa_elibrary?.listed).toBe(false);
    expect(idv.gsa_elibrary?.delisted_on).toEqual(new Date("2026-11-02T00:00:00Z"));
    expect(idv.gsa_elibrary?.current_option_period_end_date).toEqual(new Date("2027-03-31T00:00:00Z"));
  });
});

describe("TangoClient — filter-surface catch-up", () => {
  it("listBudgetAccounts sends range triplets under their dunder wire names", async () => {
    const { client, calls } = makeClient();
    await client.listBudgetAccounts({
      requested_ba: 1000000,
      unobligated_balance__gte: 500000,
      obligated_to_apportioned_pct_capped__lte: 0.85,
    });
    expect(calls[0].url).toContain("/api/budget/accounts/");
    expect(calls[0].url).toContain("requested_ba=1000000");
    expect(calls[0].url).toContain("unobligated_balance__gte=500000");
    expect(calls[0].url).toContain("obligated_to_apportioned_pct_capped__lte=0.85");
  });

  it("listBudgetAccounts remaps the legacy aliases to the forms the API understands", async () => {
    const { client, calls } = makeClient();
    await client.listBudgetAccounts({ fiscal_year_gte: 2021, fiscal_year_lte: 2024, account_title: "procurement" });
    expect(calls[0].url).toContain("fiscal_year__gte=2021");
    expect(calls[0].url).toContain("fiscal_year__lte=2024");
    expect(calls[0].url).toContain("account_title__icontains=procurement");
    expect(calls[0].url).not.toContain("fiscal_year_gte=2021");
    expect(calls[0].url).not.toContain("account_title=procurement");
  });

  it("listBudgetAccounts lets an explicit dunder param win over its legacy alias", async () => {
    const { client, calls } = makeClient();
    await client.listBudgetAccounts({ fiscal_year_gte: 2021, fiscal_year__gte: 2023 });
    expect(calls[0].url).toContain("fiscal_year__gte=2023");
    expect(calls[0].url).not.toContain("2021");
  });

  it("listBudgetAccounts sends account_category, account_category__in and agency", async () => {
    const { client, calls } = makeClient();
    await client.listBudgetAccounts({ account_category: "budgetary", account_category__in: "budgetary,credit_financing", agency: "DOD" });
    const params = new URL(calls[0].url).searchParams;
    expect(params.get("account_category")).toBe("budgetary");
    expect(params.get("account_category__in")).toBe("budgetary,credit_financing");
    expect(params.get("agency")).toBe("DOD");
  });

  it("listBudgetAccounts sends the data_through_period filters and returns the field as served", async () => {
    const { client, calls } = makeClient({
      count: 2,
      next: null,
      previous: null,
      results: [
        { federal_account_symbol: "097-0100", fiscal_year: 2026, data_through_period: 9 },
        { federal_account_symbol: "097-4000", fiscal_year: 2026, data_through_period: null },
      ],
    });
    const resp = await client.listBudgetAccounts({
      data_through_period: 9,
      data_through_period__gte: 3,
      data_through_period__lte: 11,
      data_through_period__isnull: false,
    });
    const params = new URL(calls[0].url).searchParams;
    expect(params.get("data_through_period")).toBe("9");
    expect(params.get("data_through_period__gte")).toBe("3");
    expect(params.get("data_through_period__lte")).toBe("11");
    expect(params.get("data_through_period__isnull")).toBe("false");
    expect((resp.results as BudgetAccount[]).map((r) => r.data_through_period)).toEqual([9, null]);
  });

  it("listBudgetAccounts parses source_anomalies, amounts as decimal strings", async () => {
    const anomaly = {
      code: "contract_exceeds_obligations",
      field: "contract_obligated",
      bound_field: "obligated_total",
      action: "capped",
      reported_value: 1200,
      served_value: 1000,
      affected_fields: ["contract_share_of_obligated"],
      source: { dataset: "file_c", fiscal_year: 2025, rows: [{ fiscal_period: 6, piid: "ABC123", transaction_obligated_amount: 1200 }] },
    };
    const { client } = makeClient({
      count: 2,
      next: null,
      previous: null,
      results: [
        { federal_account_symbol: "097-0100", account_category: "budgetary", source_anomalies: [anomaly] },
        { federal_account_symbol: "097-4000", account_category: "credit_financing", source_anomalies: [] },
      ],
    });
    const resp = await client.listBudgetAccounts();
    const rows = resp.results as BudgetAccount[];
    expect(rows[0].source_anomalies).toEqual([
      {
        ...anomaly,
        reported_value: "1200",
        served_value: "1000",
        source: { ...anomaly.source, rows: [{ ...anomaly.source.rows[0], transaction_obligated_amount: "1200", extra: {} }], extra: {} },
        extra: {},
      },
    ]);
    expect(rows[0].source_anomalies?.[0].source?.rows?.[0].piid).toBe("ABC123");
    expect(rows[1].source_anomalies).toEqual([]);
    expect(rows[1].account_category).toBe("credit_financing");
  });

  it("getBudgetAccount reads appendix.request's requested_* amounts as decimal strings", async () => {
    const { client } = makeClient({
      federal_account_symbol: "097-0100",
      appendix: { fiscal_year: 2026, request: { requested_travel: 1250.5, requested_printing: null, requested_drones: 7 } },
    });
    const account: BudgetAccount = await client.getBudgetAccount(1, { shape: "" });
    expect(account.appendix?.request).toEqual({ requested_travel: "1250.5", requested_printing: null, extra: { requested_drones: 7 } });
    expect(account.appendix?.request?.requested_travel).toBe("1250.5");
  });

  it("listNaics sends the employee_limit filters", async () => {
    const { client, calls } = makeClient();
    await client.listNaics({ employee_limit: 500, employee_limit_gte: 100 });
    expect(calls[0].url).toContain("/api/naics/");
    expect(calls[0].url).toContain("employee_limit=500");
    expect(calls[0].url).toContain("employee_limit_gte=100");
  });

  it("listPsc sends has_awards", async () => {
    const { client, calls } = makeClient();
    await client.listPsc({ has_awards: true });
    expect(calls[0].url).toContain("/api/psc/");
    expect(calls[0].url).toContain("has_awards=true");
  });

  it("listProtests sends naics_code verbatim (not remapped to naics)", async () => {
    const { client, calls } = makeClient();
    await client.listProtests({ naics_code: "541511" });
    expect(calls[0].url).toContain("/api/protests/");
    expect(calls[0].url).toContain("naics_code=541511");
    expect(calls[0].url).not.toContain("naics=541511");
  });
});

describe("TangoClient — misc parity methods", () => {
  it("getVersion", async () => {
    const { client, calls } = makeClient({ version: "1.0.0" });
    const res = await client.getVersion();
    expect(calls[0].url).toContain("/api/version/");
    expect((res as Record<string, unknown>).version).toBe("1.0.0");
  });

  it("listApiKeys reads the bare array the API sends, created parsed", async () => {
    const keys = [{ name: "ci", key: "tk_abc", created: "2026-11-01T12:00:00", is_active: true }];
    const { client, calls } = makeClient(keys);
    const res = await client.listApiKeys();
    expect(calls[0].url).toContain("/api/api-keys/");
    expect(res).toEqual([{ ...keys[0], created: new Date("2026-11-01T12:00:00Z") }]);
  });

  it("validate returns PIID errors as strings", async () => {
    const body = { result: "not_valid", type: "piid", value: "X", errors: ["PIID must be 13 to 17 characters"] };
    const { client } = makeClient(body);
    const res = await client.validate({ type: "piid", value: "X" });
    expect(res.errors).toEqual(["PIID must be 13 to 17 characters"]);
  });
});

describe("TangoClient — webhook sample payloads", () => {
  it("parses each sample delivery's timestamp when no event type is asked for", async () => {
    const delivery = { timestamp: "2026-01-01T00:00:00+00:00", delivery_id: "d-1", events: [] };
    const { client } = makeClient({
      samples: { "alerts.contract.match": { sample_delivery: delivery } },
      usage: "u",
      signature_header: "h",
      note: "n",
    });
    const res = await client.getWebhookSamplePayload();
    expect("samples" in res && res.samples["alerts.contract.match"].sample_delivery).toEqual({
      ...delivery,
      timestamp: new Date("2026-01-01T00:00:00Z"),
    });
  });
});

describe("TangoClient — an IDV's child award transactions", () => {
  it("reads every field of the FPDS transaction record awards(key,transactions) sends", async () => {
    const transaction = {
      action_type: "M",
      approval_date: "2026-03-24",
      approved_by: "APPROVER.ID@EXAMPLE",
      base_and_all_options_value: 783531.92,
      base_and_exercised_options_value: 783531.92,
      closed_by: "FPDS_CLOSEOUT",
      closed_date: "2019-08-21",
      closed_status: "Y",
      contingency_humanitarian_or_peacekeeping_operation: "X",
      created_by: "CREATOR.ID@EXAMPLE",
      created_date: "2026-03-24",
      current_completion_date: "2026-02-28",
      description: "SYNTHETIC ORDER",
      domestic_or_foreign_entity: null,
      last_date_to_order: null,
      last_modified_by: "EDITOR.ID@EXAMPLE",
      last_modified_date: "2026-05-04T20:54:12",
      modification_number: "0",
      non_governmental_dollars: null,
      obligated: 783531.92,
      purchase_card_as_payment_method: "N",
      status: "F",
      total_estimated_order_value: null,
      transaction_date: "2025-12-01",
      transaction_number: "0",
      ultimate_completion_date: "2026-09-30",
      undefinitized_action: "X",
    };
    const { client, calls } = makeClient({
      count: 1,
      next: null,
      previous: null,
      results: [{ key: "IDV-1", awards: [{ key: "C-1", transactions: [transaction] }] }],
    });
    const page = await client.listIdvs({ shape: "key,awards(key,transactions)" });
    expect(new URL(calls[0].url).searchParams.get("shape")).toBe("key,awards(key,transactions)");
    const [award] = page.results[0].awards ?? [];
    expect(award.extra).toEqual({});
    expect(award.transactions).toEqual([
      {
        ...transaction,
        action_type: { code: "M", extra: {} },
        approval_date: new Date("2026-03-24T00:00:00Z"),
        base_and_all_options_value: "783531.92",
        base_and_exercised_options_value: "783531.92",
        closed_date: new Date("2019-08-21T00:00:00Z"),
        closed_status: true,
        contingency_humanitarian_or_peacekeeping_operation: { code: "X", extra: {} },
        created_date: new Date("2026-03-24T00:00:00Z"),
        current_completion_date: new Date("2026-02-28T00:00:00Z"),
        last_modified_date: new Date("2026-05-04T20:54:12Z"),
        obligated: "783531.92",
        purchase_card_as_payment_method: false,
        transaction_date: new Date("2025-12-01T00:00:00Z"),
        ultimate_completion_date: new Date("2026-09-30T00:00:00Z"),
        undefinitized_action: { code: "X", extra: {} },
        extra: {},
      },
    ]);
  });
});
