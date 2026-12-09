// The mock API builds each row from the shape the request sent, typed from the schema registry.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { TangoClient } from "../../src/client.js";
import { EXPAND_ALIASES } from "../../src/shapes/generator.js";
import { ShapeParser } from "../../src/shapes/parser.js";
import { SchemaRegistry } from "../../src/shapes/schema.js";
import type { FieldSpec } from "../../src/shapes/types.js";

type Mode = "parsed" | "wire";
type Row = Record<string, unknown>;

interface ShapeNode {
  fields?: string[];
  expands?: Record<string, ShapeNode>;
}

const CONTRACT = JSON.parse(readFileSync(new URL("../../contracts/filter_shape_contract.json", import.meta.url), "utf8")) as {
  resources: Record<string, { runtime: { shape: ShapeNode } }>;
};
const registry = new SchemaRegistry();
const parser = new ShapeParser();
const PRIMITIVES = new Set(["str", "int", "float", "bool", "Decimal", "date", "datetime", "dict", "Any", "list"]);
const DATE = "2024-01-15";
const DATETIME = "2024-01-15T10:30:00Z";
const DECIMAL = 1234.5;

function nestedModelOf(model: string, field: string): string | null {
  const fs = registry.getSchema(model).fields[field];
  if (!fs) return null;
  return fs.nestedModel ?? (PRIMITIVES.has(fs.type) ? null : fs.type);
}

function scalarFor(type: string): unknown {
  switch (type) {
    case "date":
      return DATE;
    case "datetime":
      return DATETIME;
    case "Decimal":
      return DECIMAL;
    case "int":
      return 7;
    case "float":
      return 1.5;
    case "bool":
      return true;
    case "dict":
      return {};
    case "list":
      return [];
    default:
      return "s";
  }
}

function expandSpec(spec: FieldSpec): FieldSpec {
  const nested = spec.nestedFields ?? [];
  if (nested.length && EXPAND_ALIASES[spec.name]) return { ...spec, name: EXPAND_ALIASES[spec.name] };
  return spec;
}

function specsFor(model: string, specs: FieldSpec[]): FieldSpec[] {
  if (specs.some((s) => s.isWildcard || s.name === "*")) {
    return Object.keys(registry.getSchema(model).fields).map((name) => ({ name }));
  }
  return specs.map(expandSpec);
}

function synthesize(model: string, specs: FieldSpec[]): Row {
  const row: Row = {};
  for (const spec of specsFor(model, specs)) {
    const fs = registry.getSchema(model).fields[spec.name];
    const nested = spec.nestedFields ?? [];
    const child = nestedModelOf(model, spec.name);
    let value: unknown;
    if (nested.length && child) {
      const one = synthesize(child, nested);
      value = fs.isList ? [one] : one;
    } else if (nested.length || child) {
      value = fs.isList ? [] : {};
    } else {
      value = fs.isList && fs.type !== "list" ? [scalarFor(fs.type)] : scalarFor(fs.type);
    }
    row[spec.alias ?? spec.name] = value;
  }
  return row;
}

function checkRow(model: string, specs: FieldSpec[], row: Row, mode: Mode, path: string): number {
  let checked = 0;
  for (const spec of specsFor(model, specs)) {
    const fs = registry.getSchema(model).fields[spec.name];
    const key = spec.alias ?? spec.name;
    const value = row[key];
    const nested = spec.nestedFields ?? [];
    const child = nestedModelOf(model, spec.name);
    const where = `${path}.${key}`;
    if (nested.length && child) {
      const items = (fs.isList ? value : [value]) as Row[];
      expect(Array.isArray(items), where).toBe(true);
      for (const item of items) checked += checkRow(child, nested, item, mode, where);
      continue;
    }
    if (nested.length || child || fs.isList) continue;
    if (fs.type === "date" || fs.type === "datetime") {
      if (mode === "parsed") expect(value, where).toBeInstanceOf(Date);
      else expect(value, where).toBe(fs.type === "date" ? DATE : DATETIME);
      checked += 1;
    } else if (fs.type === "Decimal") {
      expect(value, where).toBe(mode === "parsed" ? String(DECIMAL) : DECIMAL);
      checked += 1;
    } else {
      expect(value, where).toEqual(scalarFor(fs.type));
    }
  }
  return checked;
}

function hasDatesOrDecimals(resource: string, model: string): boolean {
  return countSensitive(model, parser.parse(probeShape(resource, model)).fields) > 0;
}

function countSensitive(model: string, specs: FieldSpec[]): number {
  let n = 0;
  for (const spec of specs) {
    const fs = registry.getSchema(model).fields[spec.name];
    const child = nestedModelOf(model, spec.name);
    if (spec.nestedFields?.length && child) n += countSensitive(child, spec.nestedFields);
    else if (["date", "datetime", "Decimal"].includes(fs.type) && !fs.isList) n += 1;
  }
  return n;
}

/** A shape naming every top-level date and decimal field of the resource, plus every field of its first expand that has some. */
function probeShape(resource: string, model: string): string {
  const tree = CONTRACT.resources[resource].runtime.shape;
  const fields = registry.getSchema(model).fields;
  const sensitive = (m: string, f: string): boolean => ["date", "datetime", "Decimal"].includes(registry.getSchema(m).fields[f]?.type ?? "");
  const leafs = (tree.fields ?? []).filter((f) => f !== "*" && !(f in (tree.expands ?? {})) && fields[f] && !nestedModelOf(model, f));
  const picked = leafs.filter((f) => sensitive(model, f));
  if (!picked.length) picked.push(leafs[0]);
  for (const [name, node] of Object.entries(tree.expands ?? {})) {
    const child = nestedModelOf(model, name);
    const sub = (node.fields ?? []).filter((f) => f !== "*" && child && registry.getSchema(child).fields[f] && !nestedModelOf(child, f));
    if (child && sub.some((f) => sensitive(child, f))) {
      picked.push(`${name}(${sub.join(",")})`);
      break;
    }
  }
  return picked.join(",");
}

interface Case {
  method: string;
  model: string;
  resource: string;
  mode: Mode;
  list: boolean;
  call: (c: TangoClient, shape?: string) => Promise<unknown>;
}

const P = "parsed";
const opt = (shape?: string): Row => (shape ? { shape } : {});

const CASES: Case[] = [
  { method: "listContracts", model: "Contract", resource: "contracts", mode: P, list: true, call: (c, s) => c.listContracts(opt(s)) },
  { method: "getContract", model: "Contract", resource: "contracts", mode: P, list: false, call: (c, s) => c.getContract("K", opt(s)) },
  { method: "listIdvAwards", model: "Contract", resource: "contracts", mode: P, list: true, call: (c, s) => c.listIdvAwards("K", opt(s)) },
  { method: "listVehicleOrders", model: "Contract", resource: "contracts", mode: P, list: true, call: (c, s) => c.listVehicleOrders("U", opt(s)) },
  {
    method: "listEntityContracts",
    model: "Contract",
    resource: "contracts",
    mode: P,
    list: true,
    call: (c, s) => c.listEntityContracts("U", opt(s)),
  },
  {
    method: "listAgencyAwardingContracts",
    model: "Contract",
    resource: "contracts",
    mode: P,
    list: true,
    call: (c, s) => c.listAgencyAwardingContracts("097", opt(s)),
  },
  {
    method: "listAgencyFundingContracts",
    model: "Contract",
    resource: "contracts",
    mode: P,
    list: true,
    call: (c, s) => c.listAgencyFundingContracts("097", opt(s)),
  },
  { method: "listIdvs", model: "IDV", resource: "idvs", mode: P, list: true, call: (c, s) => c.listIdvs(opt(s)) },
  { method: "getIdv", model: "IDV", resource: "idvs", mode: P, list: false, call: (c, s) => c.getIdv("K", opt(s)) },
  { method: "listIdvChildIdvs", model: "IDV", resource: "idvs", mode: P, list: true, call: (c, s) => c.listIdvChildIdvs({ key: "K", ...opt(s) }) },
  { method: "listVehicleAwardees", model: "IDV", resource: "idvs", mode: P, list: true, call: (c, s) => c.listVehicleAwardees("U", opt(s)) },
  { method: "listEntityIdvs", model: "IDV", resource: "idvs", mode: P, list: true, call: (c, s) => c.listEntityIdvs("U", opt(s)) },
  { method: "listOtas", model: "OTA", resource: "otas", mode: P, list: true, call: (c, s) => c.listOtas(opt(s)) },
  { method: "getOta", model: "OTA", resource: "otas", mode: P, list: false, call: (c, s) => c.getOta("K", opt(s)) },
  { method: "listOtidvAwards", model: "OTA", resource: "otas", mode: P, list: true, call: (c, s) => c.listOtidvAwards("K", opt(s)) },
  { method: "listEntityOtas", model: "OTA", resource: "otas", mode: P, list: true, call: (c, s) => c.listEntityOtas("U", opt(s)) },
  { method: "listOtidvs", model: "OTIDV", resource: "otidvs", mode: P, list: true, call: (c, s) => c.listOtidvs(opt(s)) },
  { method: "getOtidv", model: "OTIDV", resource: "otidvs", mode: P, list: false, call: (c, s) => c.getOtidv("K", opt(s)) },
  { method: "listEntityOtidvs", model: "OTIDV", resource: "otidvs", mode: P, list: true, call: (c, s) => c.listEntityOtidvs("U", opt(s)) },
  { method: "listSubawards", model: "Subaward", resource: "subawards", mode: P, list: true, call: (c, s) => c.listSubawards(opt(s)) },
  { method: "getSubaward", model: "Subaward", resource: "subawards", mode: P, list: false, call: (c, s) => c.getSubaward("K", opt(s)) },
  {
    method: "getContractSubawards",
    model: "Subaward",
    resource: "subawards",
    mode: P,
    list: true,
    call: (c, s) => c.getContractSubawards("K", opt(s)),
  },
  {
    method: "listEntitySubawards",
    model: "Subaward",
    resource: "subawards",
    mode: P,
    list: true,
    call: (c, s) => c.listEntitySubawards("U", opt(s)),
  },
  { method: "listEntities", model: "Entity", resource: "entities", mode: P, list: true, call: (c, s) => c.listEntities(opt(s)) },
  { method: "getEntity", model: "Entity", resource: "entities", mode: P, list: false, call: (c, s) => c.getEntity("U", opt(s)) },
  { method: "listVehicles", model: "Vehicle", resource: "vehicles", mode: P, list: true, call: (c, s) => c.listVehicles(opt(s)) },
  { method: "getVehicle", model: "Vehicle", resource: "vehicles", mode: P, list: false, call: (c, s) => c.getVehicle("U", opt(s)) },
  {
    method: "listGsaElibraryContracts",
    model: "GsaElibraryContract",
    resource: "gsa_elibrary_contracts",
    mode: P,
    list: true,
    call: (c, s) => c.listGsaElibraryContracts(opt(s)),
  },
  {
    method: "getGsaElibraryContract",
    model: "GsaElibraryContract",
    resource: "gsa_elibrary_contracts",
    mode: P,
    list: false,
    call: (c, s) => c.getGsaElibraryContract("U", opt(s)),
  },
  { method: "listOpportunities", model: "Opportunity", resource: "opportunities", mode: P, list: true, call: (c, s) => c.listOpportunities(opt(s)) },
  { method: "getOpportunity", model: "Opportunity", resource: "opportunities", mode: P, list: false, call: (c, s) => c.getOpportunity("O", opt(s)) },
  { method: "listNotices", model: "Notice", resource: "notices", mode: P, list: true, call: (c, s) => c.listNotices(opt(s)) },
  { method: "getNotice", model: "Notice", resource: "notices", mode: P, list: false, call: (c, s) => c.getNotice("N", opt(s)) },
  { method: "listForecasts", model: "Forecast", resource: "forecasts", mode: P, list: true, call: (c, s) => c.listForecasts(opt(s)) },
  { method: "getForecast", model: "Forecast", resource: "forecasts", mode: P, list: false, call: (c, s) => c.getForecast("1", opt(s)) },
  { method: "listGrants", model: "Grant", resource: "grants", mode: P, list: true, call: (c, s) => c.listGrants(opt(s)) },
  { method: "getGrant", model: "Grant", resource: "grants", mode: P, list: false, call: (c, s) => c.getGrant("1", opt(s)) },
  {
    method: "listAssistanceGrants",
    model: "AssistanceAward",
    resource: "assistance/grants",
    mode: P,
    list: true,
    call: (c, s) => c.listAssistanceGrants(opt(s)),
  },
  {
    method: "getAssistanceGrant",
    model: "AssistanceAward",
    resource: "assistance/grants",
    mode: P,
    list: false,
    call: (c, s) => c.getAssistanceGrant("K", opt(s)),
  },
  {
    method: "listAssistanceLoans",
    model: "AssistanceAward",
    resource: "assistance/loans",
    mode: P,
    list: true,
    call: (c, s) => c.listAssistanceLoans(opt(s)),
  },
  {
    method: "getAssistanceLoan",
    model: "AssistanceAward",
    resource: "assistance/loans",
    mode: P,
    list: false,
    call: (c, s) => c.getAssistanceLoan("K", opt(s)),
  },
  {
    method: "listAssistanceDirectPayments",
    model: "AssistanceAward",
    resource: "assistance/direct_payments",
    mode: P,
    list: true,
    call: (c, s) => c.listAssistanceDirectPayments(opt(s)),
  },
  {
    method: "getAssistanceDirectPayment",
    model: "AssistanceAward",
    resource: "assistance/direct_payments",
    mode: P,
    list: false,
    call: (c, s) => c.getAssistanceDirectPayment("K", opt(s)),
  },
  {
    method: "listAssistanceOther",
    model: "AssistanceAward",
    resource: "assistance/other",
    mode: P,
    list: true,
    call: (c, s) => c.listAssistanceOther(opt(s)),
  },
  {
    method: "getAssistanceOther",
    model: "AssistanceAward",
    resource: "assistance/other",
    mode: P,
    list: false,
    call: (c, s) => c.getAssistanceOther("K", opt(s)),
  },
  {
    method: "listAwardAnnouncements",
    model: "AwardAnnouncement",
    resource: "news/award_announcements",
    mode: P,
    list: true,
    call: (c, s) => c.listAwardAnnouncements(opt(s)),
  },
  {
    method: "getAwardAnnouncement",
    model: "AwardAnnouncement",
    resource: "news/award_announcements",
    mode: P,
    list: false,
    call: (c, s) => c.getAwardAnnouncement("U", opt(s)),
  },
  {
    method: "listFederalRegisterDocuments",
    model: "FederalRegisterDocument",
    resource: "federal_register",
    mode: P,
    list: true,
    call: (c, s) => c.listFederalRegisterDocuments(opt(s)),
  },
  {
    method: "getFederalRegisterDocument",
    model: "FederalRegisterDocument",
    resource: "federal_register",
    mode: P,
    list: false,
    call: (c, s) => c.getFederalRegisterDocument("U", opt(s)),
  },
  { method: "listDibbsRfqs", model: "DibbsRfq", resource: "dibbs/rfqs", mode: P, list: true, call: (c, s) => c.listDibbsRfqs(opt(s)) },
  { method: "getDibbsRfq", model: "DibbsRfq", resource: "dibbs/rfqs", mode: P, list: false, call: (c, s) => c.getDibbsRfq("U", opt(s)) },
  { method: "listDibbsRfps", model: "DibbsRfp", resource: "dibbs/rfps", mode: P, list: true, call: (c, s) => c.listDibbsRfps(opt(s)) },
  { method: "getDibbsRfp", model: "DibbsRfp", resource: "dibbs/rfps", mode: P, list: false, call: (c, s) => c.getDibbsRfp("U", opt(s)) },
  { method: "listDibbsAwards", model: "DibbsAward", resource: "dibbs/awards", mode: P, list: true, call: (c, s) => c.listDibbsAwards(opt(s)) },
  { method: "getDibbsAward", model: "DibbsAward", resource: "dibbs/awards", mode: P, list: false, call: (c, s) => c.getDibbsAward("U", opt(s)) },
  { method: "listExclusions", model: "Exclusion", resource: "exclusions", mode: P, list: true, call: (c, s) => c.listExclusions(opt(s)) },
  { method: "getExclusion", model: "Exclusion", resource: "exclusions", mode: P, list: false, call: (c, s) => c.getExclusion("K", opt(s)) },
  { method: "listSbirTopics", model: "SbirTopic", resource: "sbir/topics", mode: P, list: true, call: (c, s) => c.listSbirTopics(opt(s)) },
  { method: "getSbirTopic", model: "SbirTopic", resource: "sbir/topics", mode: P, list: false, call: (c, s) => c.getSbirTopic("T", opt(s)) },
  {
    method: "listSbirSolicitations",
    model: "SbirSolicitation",
    resource: "sbir/solicitations",
    mode: P,
    list: true,
    call: (c, s) => c.listSbirSolicitations(opt(s)),
  },
  {
    method: "getSbirSolicitation",
    model: "SbirSolicitation",
    resource: "sbir/solicitations",
    mode: P,
    list: false,
    call: (c, s) => c.getSbirSolicitation("S", opt(s)),
  },
  {
    method: "listSledOpportunities",
    model: "SledOpportunity",
    resource: "sled/opportunities",
    mode: P,
    list: true,
    call: (c, s) => c.listSledOpportunities(opt(s)),
  },
  {
    method: "getSledOpportunity",
    model: "SledOpportunity",
    resource: "sled/opportunities",
    mode: P,
    list: false,
    call: (c, s) => c.getSledOpportunity("O", opt(s)),
  },
  {
    method: "listSledForecasts",
    model: "SledForecast",
    resource: "sled/forecasts",
    mode: P,
    list: true,
    call: (c, s) => c.listSledForecasts(opt(s)),
  },
  {
    method: "getSledForecast",
    model: "SledForecast",
    resource: "sled/forecasts",
    mode: P,
    list: false,
    call: (c, s) => c.getSledForecast("F", opt(s)),
  },
  { method: "listAgencies", model: "Agency", resource: "agencies", mode: P, list: true, call: (c) => c.listAgencies() },
  { method: "getAgency", model: "Agency", resource: "agencies", mode: P, list: false, call: (c, s) => c.getAgency("097", opt(s)) },
  { method: "listDepartments", model: "Department", resource: "departments", mode: P, list: true, call: (c, s) => c.listDepartments(opt(s)) },
  { method: "getDepartment", model: "Department", resource: "departments", mode: P, list: false, call: (c) => c.getDepartment("097") },
  { method: "listOrganizations", model: "Organization", resource: "organizations", mode: P, list: true, call: (c, s) => c.listOrganizations(opt(s)) },
  {
    method: "getOrganization",
    model: "Organization",
    resource: "organizations",
    mode: P,
    list: false,
    call: (c, s) => c.getOrganization("O", opt(s)),
  },
  { method: "listOffices", model: "Office", resource: "offices", mode: P, list: true, call: (c, s) => c.listOffices(opt(s)) },
  { method: "getOffice", model: "Office", resource: "offices", mode: P, list: false, call: (c) => c.getOffice("O") },
  {
    method: "listBudgetAccounts",
    model: "BudgetAccount",
    resource: "budget/accounts",
    mode: P,
    list: true,
    call: (c, s) => c.listBudgetAccounts(opt(s)),
  },
  {
    method: "getBudgetAccount",
    model: "BudgetAccount",
    resource: "budget/accounts",
    mode: P,
    list: false,
    call: (c, s) => c.getBudgetAccount(1, opt(s)),
  },
  {
    method: "listItDashboard",
    model: "ITDashboardInvestment",
    resource: "itdashboard",
    mode: P,
    list: true,
    call: (c, s) => c.listItDashboard(opt(s)),
  },
  {
    method: "getItDashboard",
    model: "ITDashboardInvestment",
    resource: "itdashboard",
    mode: P,
    list: false,
    call: (c, s) => c.getItDashboard("U", opt(s)),
  },
  { method: "listNaics", model: "Naics", resource: "naics", mode: P, list: true, call: (c, s) => c.listNaics(opt(s)) },
  { method: "getNaics", model: "Naics", resource: "naics", mode: P, list: false, call: (c, s) => c.getNaics("541511", opt(s)) },
  { method: "listPsc", model: "PSC", resource: "psc", mode: P, list: true, call: (c, s) => c.listPsc(opt(s)) },
  { method: "getPsc", model: "PSC", resource: "psc", mode: P, list: false, call: (c, s) => c.getPsc("D302", opt(s)) },
  { method: "listMasSins", model: "MasSin", resource: "mas_sins", mode: P, list: true, call: (c, s) => c.listMasSins(opt(s)) },
  { method: "getMasSin", model: "MasSin", resource: "mas_sins", mode: P, list: false, call: (c, s) => c.getMasSin("54151S", opt(s)) },
  {
    method: "listBusinessTypes",
    model: "BusinessType",
    resource: "business_types",
    mode: P,
    list: true,
    call: (c, s) => c.listBusinessTypes(opt(s)),
  },
  {
    method: "getBusinessType",
    model: "BusinessType",
    resource: "business_types",
    mode: P,
    list: false,
    call: (c, s) => c.getBusinessType("A6", opt(s)),
  },
  {
    method: "listAssistanceListings",
    model: "AssistanceListing",
    resource: "assistance_listings",
    mode: P,
    list: true,
    call: (c, s) => c.listAssistanceListings(opt(s)),
  },
  {
    method: "getAssistanceListing",
    model: "AssistanceListing",
    resource: "assistance_listings",
    mode: P,
    list: false,
    call: (c, s) => c.getAssistanceListing("10.001", opt(s)),
  },
  { method: "listProtests", model: "Protest", resource: "protests", mode: P, list: true, call: (c, s) => c.listProtests(opt(s)) },
  { method: "getProtest", model: "Protest", resource: "protests", mode: P, list: false, call: (c, s) => c.getProtest("U", opt(s)) },
  {
    method: "listContractAppeals",
    model: "ContractAppeal",
    resource: "contract_appeals",
    mode: P,
    list: true,
    call: (c, s) => c.listContractAppeals(opt(s)),
  },
  {
    method: "getContractAppeal",
    model: "ContractAppeal",
    resource: "contract_appeals",
    mode: P,
    list: false,
    call: (c, s) => c.getContractAppeal("U", opt(s)),
  },
  { method: "listEbuyRequests", model: "EbuyRequest", resource: "ebuy/requests", mode: P, list: true, call: (c, s) => c.listEbuyRequests(opt(s)) },
  {
    method: "getEbuyRequest",
    model: "EbuyRequest",
    resource: "ebuy/requests",
    mode: P,
    list: false,
    call: (c, s) => c.getEbuyRequest("RFQ1", opt(s)),
  },
];

function clientFor(c: Case, fallbackShape: string, used: string[]): TangoClient {
  const fetchImpl = (async (url: string | URL) => {
    const shape = new URL(String(url)).searchParams.get("shape") ?? fallbackShape;
    used.push(shape);
    const row = { ...synthesize(c.model, parser.parse(shape).fields), zz_extra: "kept" };
    const body = c.list ? { count: 1, next: null, previous: null, results: [row] } : row;
    return { ok: true, status: 200, headers: new Headers(), text: async () => JSON.stringify(body) };
  }) as unknown as typeof fetch;
  return new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 });
}

async function decode(c: Case, shape?: string): Promise<{ row: Row; used: string }> {
  const used: string[] = [];
  const result = (await c.call(clientFor(c, probeShape(c.resource, c.model), used), shape)) as Row & { results?: Row[] };
  return { row: c.list ? (result.results as Row[])[0] : result, used: used[0] };
}

describe("typed models decode through their methods", () => {
  it("covers every typed list and get method", () => {
    expect(CASES.length).toBeGreaterThanOrEqual(90);
    expect(CASES.map((c) => c.method)).toEqual(
      expect.arrayContaining(["listContracts", "listEntityContracts", "getOta", "listSubawards", "getProtest"]),
    );
  });

  it.each(CASES)("$method decodes a default-shape row", async (c) => {
    const { row, used } = await decode(c);
    checkRow(c.model, parser.parse(used).fields, row, c.mode, c.method);
    expect(Object.keys(row).length).toBeGreaterThan(0);
  });

  it.each(CASES)("$method returns $mode dates and decimals, nested expands included", async (c) => {
    const shape = probeShape(c.resource, c.model);
    const { row } = await decode(c, shape);
    const checked = checkRow(c.model, parser.parse(shape).fields, row, c.mode, c.method);
    if (hasDatesOrDecimals(c.resource, c.model)) expect(checked).toBeGreaterThan(0);
  });

  it.each(CASES)("$method puts a key the model does not name in extra", async (c) => {
    const { row } = await decode(c);
    expect(row).not.toHaveProperty("zz_extra");
    expect((row.extra as Row).zz_extra).toBe("kept");
  });

  it.each(CASES.filter((c) => !["listAgencies", "getDepartment", "getOffice"].includes(c.method)))(
    "$method puts an aliased field in extra under its alias",
    async (c) => {
      const field = probeShape(c.resource, c.model).split(",")[0];
      const { row } = await decode(c, `${field}::renamed`);
      expect(Object.keys(row)).toEqual(["extra"]);
      expect(Object.keys(row.extra as Row)).toEqual(["renamed", "zz_extra"]);
      expect((row.extra as Row).renamed).not.toBeNull();
    },
  );
});
