// Each row is built from the contract's shape tree for its route, with values of the JSON type prod sent at that path (contracts/observed_shape_types.json), and checked against the model interface the method returns, read from src/models with the TypeScript compiler.
// The check covers what the client produces: parsed dates and decimals, nesting, extra, and every plain scalar's type.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  loadModelTypes,
  MODEL_RESOURCES,
  nestedSchemaName,
  type Kind,
  type ModelType,
  type PropInfo,
  type ShapeNode,
} from "../../scripts/model-contract.js";
import { TangoClient } from "../../src/client.js";
import { SchemaRegistry } from "../../src/shapes/schema.js";

type Row = Record<string, unknown>;

interface ObservedPath {
  is_list?: boolean;
  kind: "scalar" | "object" | "code_object";
  type?: string;
}

const CONTRACT = JSON.parse(readFileSync(new URL("../../contracts/filter_shape_contract.json", import.meta.url), "utf8")) as {
  resources: Record<string, { runtime: { shape: ShapeNode } }>;
};
const OBSERVED = JSON.parse(readFileSync(new URL("../../contracts/observed_shape_types.json", import.meta.url), "utf8")) as Record<
  string,
  { paths: Record<string, ObservedPath> }
>;
const registry = new SchemaRegistry();
const types = loadModelTypes();
const MODEL_OF = new Map(MODEL_RESOURCES.map(({ registry: r, model }) => [r, model]));

/** What prod sent at each path of a resource, falling back to the other routes the same model types, since a path one route only sent as null another may have filled. */
function observedPaths(resource: string): Record<string, ObservedPath> {
  const siblings = MODEL_RESOURCES.find((m) => m.resources.includes(resource))?.resources ?? [];
  const merged: Record<string, ObservedPath> = {};
  for (const other of [...siblings].reverse()) Object.assign(merged, OBSERVED[other]?.paths ?? {});
  return { ...merged, ...(OBSERVED[resource]?.paths ?? {}) };
}

/** The keys of each fixture row whose value took the type prod sent, which are the ones a scalar's type is checked on. */
const SAMPLED = new WeakMap<object, Set<string>>();

function sampled(row: Row, name: string): void {
  const names = SAMPLED.get(row) ?? new Set<string>();
  names.add(name);
  SAMPLED.set(row, names);
}

function realistic(type: string, name: string): unknown {
  switch (type) {
    case "date":
      return "2024-01-15";
    case "datetime":
      return "2024-01-15T10:30:00Z";
    case "Decimal":
      return 1234.5;
    case "int":
      return 7;
    case "float":
      return 1.5;
    case "bool":
      return true;
    case "dict":
      return { note: "freeform" };
    default:
      return name.endsWith("code") ? "A1" : `${name} value`;
  }
}

/** A row with every key the shape tree publishes, valued as the API sends it: the sampled type at that path, or the registry's where the path wasn't sampled. */
function fixture(resource: string, node: ShapeNode, schemaName: string, path: string): Row {
  const observed = observedPaths(resource);
  const schema = registry.getSchema(schemaName).fields;
  const row: Row = {};
  for (const name of node.fields ?? []) {
    if (name === "*" || name in (node.expands ?? {})) continue;
    const at = path ? `${path}.${name}` : name;
    const seen = observed[at];
    const field = schema[name];
    const type = seen?.type ?? field?.type ?? "str";
    const child = nestedSchemaName(registry, schemaName, name);
    const value =
      seen?.kind === "code_object"
        ? { code: "A1", description: `${name} description` }
        : seen?.kind === "object"
          ? observedObject(resource, at)
          : !seen && child
            ? registryFixture(child)
            : realistic(type, name);
    row[name] = (seen?.is_list ?? field?.isList) && type !== "dict" ? [value] : value;
    if (seen?.kind === "scalar" && seen.type) sampled(row, name);
  }
  for (const [name, child] of Object.entries(node.expands ?? {})) {
    const at = path ? `${path}.${name}` : name;
    const childSchema = nestedSchemaName(registry, schemaName, name);
    const one = childSchema
      ? fixture(resource, child, childSchema, at)
      : observed[at]?.kind === "object"
        ? observedObject(resource, at)
        : { note: "freeform" };
    row[name] = (observed[at]?.is_list ?? schema[name]?.isList) ? [one] : one;
  }
  return row;
}

/** A dict-valued field the shape tree doesn't expand, with each key prod sent under it, valued by the type it arrived as. */
function observedObject(resource: string, at: string): Row {
  const row: Row = {};
  for (const [path, seen] of Object.entries(observedPaths(resource))) {
    const name = path.slice(at.length + 1);
    if (!path.startsWith(`${at}.`) || name.includes(".")) continue;
    const value =
      seen.kind === "code_object"
        ? { code: "A1", description: `${name} description` }
        : seen.kind === "object"
          ? observedObject(resource, path)
          : realistic(seen.type ?? "str", name);
    row[name] = seen.is_list ? [value] : value;
    if (seen.kind === "scalar" && seen.type) sampled(row, name);
  }
  return row;
}

/** A row for a route the contract publishes no shape tree for, keyed by the registry schema it parses with. */
function registryFixture(schemaName: string): Row {
  const row: Row = {};
  for (const [name, field] of Object.entries(registry.getSchema(schemaName).fields)) {
    const value = realistic(field.type, name);
    row[name] = field.isList && field.type !== "list" ? [value] : value;
  }
  return row;
}

function kindOf(value: unknown): Kind {
  if (value === null) return "null";
  if (value instanceof Date) return "Date";
  if (Array.isArray(value)) return "array";
  const type = typeof value;
  if (type === "string" || type === "number" || type === "boolean") return type;
  return "object";
}

function admits(kinds: Set<Kind>, value: unknown): boolean {
  const kind = kindOf(value);
  return kinds.has("unknown") || kinds.has(kind) || (kind === "object" && kinds.has("record"));
}

const isDateString = (v: unknown): boolean => typeof v === "string" && /^\d{4}-\d{2}-\d{2}(T|$)/.test(v);

/** Every key the fixture sent comes back declared on its model, `extra` empty, dates and decimals parsed the way the model types them, and nesting as the model declares it; returns the parsed leaves checked. */
function checkAgainst(type: ModelType, sent: Row, got: Row, where: string): number {
  let parsed = 0;
  expect(got.extra, `${where}.extra`).toEqual({});
  for (const [name, sentValue] of Object.entries(sent)) {
    const prop: PropInfo | undefined = type.props.get(name);
    const at = `${where}.${name}`;
    expect(prop, `${at} is declared on ${type.name}`).toBeDefined();
    const value = got[name];
    const items = Array.isArray(value) ? (value as unknown[]) : null;
    if (prop!.nested && (kindOf(value) === "object" || items)) {
      expect(admits(prop!.kinds, value), `${at}: ${kindOf(value)} is not ${[...prop!.kinds].join(" | ")}`).toBe(true);
      for (const [i, item] of (items ?? [value]).entries()) {
        const sentItem = items ? (sentValue as Row[])[i] : (sentValue as Row);
        if (kindOf(item) === "object") parsed += checkAgainst(prop!.nested, sentItem, item as Row, items ? `${at}[${i}]` : at);
      }
      continue;
    }
    const leafKinds = items ? (prop!.elementKinds ?? prop!.kinds) : prop!.kinds;
    for (const [i, leaf] of (items ?? [value]).entries()) {
      const sentLeaf = items ? (sentValue as unknown[])[i] : sentValue;
      const leafAt = items ? `${at}[${i}]` : at;
      if (leaf instanceof Date) {
        expect(leafKinds.has("Date"), `${leafAt} parsed to a Date the model types as ${[...leafKinds].join(" | ")}`).toBe(true);
        parsed += 1;
      } else if (typeof sentLeaf === "number" && typeof leaf === "string") {
        expect(
          leafKinds.has("string") && !leafKinds.has("number"),
          `${leafAt} parsed to a decimal string the model types as ${[...leafKinds].join(" | ")}`,
        ).toBe(true);
        parsed += 1;
      } else if (leafKinds.has("Date") && !leafKinds.has("string")) {
        expect(isDateString(sentLeaf) ? leaf : null, `${leafAt}: the model types a Date the client didn't parse`).toBeNull();
      } else {
        expect(leaf, leafAt).toEqual(sentLeaf);
        if (SAMPLED.get(sent)?.has(name))
          expect(admits(leafKinds, leaf), `${leafAt}: ${kindOf(leaf)} is not ${[...leafKinds].join(" | ")}`).toBe(true);
      }
    }
  }
  return parsed;
}

interface Case {
  method: string;
  registry: string;
  resource: string | null;
  list: boolean;
  call: (c: TangoClient, shape?: string) => Promise<unknown>;
}

const opt = (shape?: string): Row => (shape === undefined ? {} : { shape });

const CASES: Case[] = [
  { method: "listContracts", registry: "Contract", resource: "contracts", list: true, call: (c, s) => c.listContracts(opt(s)) },
  { method: "getContract", registry: "Contract", resource: "contracts", list: false, call: (c, s) => c.getContract("K", opt(s)) },
  { method: "listIdvAwards", registry: "Contract", resource: "idvs_awards", list: true, call: (c, s) => c.listIdvAwards("K", opt(s)) },
  { method: "listVehicleOrders", registry: "Contract", resource: "vehicles_orders", list: true, call: (c, s) => c.listVehicleOrders("U", opt(s)) },
  {
    method: "listEntityContracts",
    registry: "Contract",
    resource: "entities_contracts",
    list: true,
    call: (c, s) => c.listEntityContracts("U", opt(s)),
  },
  {
    method: "listAgencyAwardingContracts",
    registry: "Contract",
    resource: "agencies_contracts_awarding",
    list: true,
    call: (c, s) => c.listAgencyAwardingContracts("097", opt(s)),
  },
  {
    method: "listAgencyFundingContracts",
    registry: "Contract",
    resource: "agencies_contracts_funding",
    list: true,
    call: (c, s) => c.listAgencyFundingContracts("097", opt(s)),
  },
  { method: "listIdvs", registry: "IDV", resource: "idvs", list: true, call: (c, s) => c.listIdvs(opt(s)) },
  { method: "getIdv", registry: "IDV", resource: "idvs", list: false, call: (c, s) => c.getIdv("K", opt(s)) },
  { method: "listIdvChildIdvs", registry: "IDV", resource: "idvs_idvs", list: true, call: (c, s) => c.listIdvChildIdvs({ key: "K", ...opt(s) }) },
  { method: "listEntityIdvs", registry: "IDV", resource: "entities_idvs", list: true, call: (c, s) => c.listEntityIdvs("U", opt(s)) },
  { method: "listOtas", registry: "OTA", resource: "otas", list: true, call: (c, s) => c.listOtas(opt(s)) },
  { method: "getOta", registry: "OTA", resource: "otas", list: false, call: (c, s) => c.getOta("K", opt(s)) },
  { method: "listOtidvAwards", registry: "OTA", resource: "otidvs_awards", list: true, call: (c, s) => c.listOtidvAwards("K", opt(s)) },
  { method: "listEntityOtas", registry: "OTA", resource: "entities_otas", list: true, call: (c, s) => c.listEntityOtas("U", opt(s)) },
  { method: "listOtidvs", registry: "OTIDV", resource: "otidvs", list: true, call: (c, s) => c.listOtidvs(opt(s)) },
  { method: "getOtidv", registry: "OTIDV", resource: "otidvs", list: false, call: (c, s) => c.getOtidv("K", opt(s)) },
  { method: "listEntityOtidvs", registry: "OTIDV", resource: "entities_otidvs", list: true, call: (c, s) => c.listEntityOtidvs("U", opt(s)) },
  { method: "listSubawards", registry: "Subaward", resource: "subawards", list: true, call: (c, s) => c.listSubawards(opt(s)) },
  { method: "getSubaward", registry: "Subaward", resource: "subawards", list: false, call: (c, s) => c.getSubaward("K", opt(s)) },
  {
    method: "getContractSubawards",
    registry: "Subaward",
    resource: "contracts_subawards",
    list: true,
    call: (c, s) => c.getContractSubawards("K", opt(s)),
  },
  {
    method: "listEntitySubawards",
    registry: "Subaward",
    resource: "entities_subawards",
    list: true,
    call: (c, s) => c.listEntitySubawards("U", opt(s)),
  },
  { method: "listSubgrants", registry: "Subgrant", resource: "assistance/subgrants", list: true, call: (c, s) => c.listSubgrants(opt(s)) },
  { method: "getSubgrant", registry: "Subgrant", resource: "assistance/subgrants", list: false, call: (c, s) => c.getSubgrant("K", opt(s)) },
  {
    method: "listAssistanceDirectPaymentSubgrants",
    registry: "Subgrant",
    resource: "assistance_direct_payments_subgrants",
    list: true,
    call: (c, s) => c.listAssistanceDirectPaymentSubgrants("K", opt(s)),
  },
  {
    method: "listEntitySubgrants",
    registry: "Subgrant",
    resource: "entities_subgrants",
    list: true,
    call: (c, s) => c.listEntitySubgrants("U", opt(s)),
  },
  { method: "listEntityLcats", registry: "Lcat", resource: "entities_lcats", list: true, call: (c, s) => c.listEntityLcats("U", opt(s)) },
  { method: "listIdvLcats", registry: "Lcat", resource: "idvs_lcats", list: true, call: (c, s) => c.listIdvLcats("K", opt(s)) },
  { method: "listEntities", registry: "Entity", resource: "entities", list: true, call: (c, s) => c.listEntities(opt(s)) },
  { method: "getEntity", registry: "Entity", resource: "entities", list: false, call: (c, s) => c.getEntity("U", opt(s)) },
  { method: "listVehicles", registry: "Vehicle", resource: "vehicles", list: true, call: (c, s) => c.listVehicles(opt(s)) },
  { method: "getVehicle", registry: "Vehicle", resource: "vehicles", list: false, call: (c, s) => c.getVehicle("U", opt(s)) },
  {
    method: "listGsaElibraryContracts",
    registry: "GsaElibraryContract",
    resource: "gsa_elibrary_contracts",
    list: true,
    call: (c, s) => c.listGsaElibraryContracts(opt(s)),
  },
  {
    method: "getGsaElibraryContract",
    registry: "GsaElibraryContract",
    resource: "gsa_elibrary_contracts",
    list: false,
    call: (c, s) => c.getGsaElibraryContract("U", opt(s)),
  },
  { method: "listOpportunities", registry: "Opportunity", resource: "opportunities", list: true, call: (c, s) => c.listOpportunities(opt(s)) },
  { method: "getOpportunity", registry: "Opportunity", resource: "opportunities", list: false, call: (c, s) => c.getOpportunity("O", opt(s)) },
  { method: "listNotices", registry: "Notice", resource: "notices", list: true, call: (c, s) => c.listNotices(opt(s)) },
  { method: "getNotice", registry: "Notice", resource: "notices", list: false, call: (c, s) => c.getNotice("N", opt(s)) },
  { method: "listForecasts", registry: "Forecast", resource: "forecasts", list: true, call: (c, s) => c.listForecasts(opt(s)) },
  { method: "getForecast", registry: "Forecast", resource: "forecasts", list: false, call: (c, s) => c.getForecast("1", opt(s)) },
  { method: "listGrants", registry: "Grant", resource: "grants", list: true, call: (c, s) => c.listGrants(opt(s)) },
  { method: "getGrant", registry: "Grant", resource: "grants", list: false, call: (c, s) => c.getGrant("1", opt(s)) },
  {
    method: "listAssistanceGrants",
    registry: "AssistanceAward",
    resource: "assistance/grants",
    list: true,
    call: (c, s) => c.listAssistanceGrants(opt(s)),
  },
  {
    method: "getAssistanceGrant",
    registry: "AssistanceAward",
    resource: "assistance/grants",
    list: false,
    call: (c, s) => c.getAssistanceGrant("K", opt(s)),
  },
  {
    method: "listAssistanceLoans",
    registry: "AssistanceAward",
    resource: "assistance/loans",
    list: true,
    call: (c, s) => c.listAssistanceLoans(opt(s)),
  },
  {
    method: "listAssistanceDirectPayments",
    registry: "AssistanceAward",
    resource: "assistance/direct_payments",
    list: true,
    call: (c, s) => c.listAssistanceDirectPayments(opt(s)),
  },
  {
    method: "listAssistanceOther",
    registry: "AssistanceAward",
    resource: "assistance/other",
    list: true,
    call: (c, s) => c.listAssistanceOther(opt(s)),
  },
  {
    method: "listAwardAnnouncements",
    registry: "AwardAnnouncement",
    resource: "news/award_announcements",
    list: true,
    call: (c, s) => c.listAwardAnnouncements(opt(s)),
  },
  {
    method: "getAwardAnnouncement",
    registry: "AwardAnnouncement",
    resource: "news/award_announcements",
    list: false,
    call: (c, s) => c.getAwardAnnouncement("U", opt(s)),
  },
  {
    method: "listFederalRegisterDocuments",
    registry: "FederalRegisterDocument",
    resource: "federal_register",
    list: true,
    call: (c, s) => c.listFederalRegisterDocuments(opt(s)),
  },
  {
    method: "getFederalRegisterDocument",
    registry: "FederalRegisterDocument",
    resource: "federal_register",
    list: false,
    call: (c, s) => c.getFederalRegisterDocument("U", opt(s)),
  },
  { method: "listDibbsRfqs", registry: "DibbsRfq", resource: "dibbs/rfqs", list: true, call: (c, s) => c.listDibbsRfqs(opt(s)) },
  { method: "getDibbsRfq", registry: "DibbsRfq", resource: "dibbs/rfqs", list: false, call: (c, s) => c.getDibbsRfq("U", opt(s)) },
  { method: "listDibbsRfps", registry: "DibbsRfp", resource: "dibbs/rfps", list: true, call: (c, s) => c.listDibbsRfps(opt(s)) },
  { method: "getDibbsRfp", registry: "DibbsRfp", resource: "dibbs/rfps", list: false, call: (c, s) => c.getDibbsRfp("U", opt(s)) },
  { method: "listDibbsAwards", registry: "DibbsAward", resource: "dibbs/awards", list: true, call: (c, s) => c.listDibbsAwards(opt(s)) },
  { method: "getDibbsAward", registry: "DibbsAward", resource: "dibbs/awards", list: false, call: (c, s) => c.getDibbsAward("U", opt(s)) },
  { method: "listExclusions", registry: "Exclusion", resource: "exclusions", list: true, call: (c, s) => c.listExclusions(opt(s)) },
  { method: "getExclusion", registry: "Exclusion", resource: "exclusions", list: false, call: (c, s) => c.getExclusion("K", opt(s)) },
  { method: "listSbirTopics", registry: "SbirTopic", resource: "sbir/topics", list: true, call: (c, s) => c.listSbirTopics(opt(s)) },
  { method: "getSbirTopic", registry: "SbirTopic", resource: "sbir/topics", list: false, call: (c, s) => c.getSbirTopic("T", opt(s)) },
  {
    method: "listSbirSolicitations",
    registry: "SbirSolicitation",
    resource: "sbir/solicitations",
    list: true,
    call: (c, s) => c.listSbirSolicitations(opt(s)),
  },
  {
    method: "getSbirSolicitation",
    registry: "SbirSolicitation",
    resource: "sbir/solicitations",
    list: false,
    call: (c, s) => c.getSbirSolicitation("S", opt(s)),
  },
  {
    method: "listSledOpportunities",
    registry: "SledOpportunity",
    resource: "sled/opportunities",
    list: true,
    call: (c, s) => c.listSledOpportunities(opt(s)),
  },
  {
    method: "getSledOpportunity",
    registry: "SledOpportunity",
    resource: "sled/opportunities",
    list: false,
    call: (c, s) => c.getSledOpportunity("O", opt(s)),
  },
  { method: "listSledForecasts", registry: "SledForecast", resource: "sled/forecasts", list: true, call: (c, s) => c.listSledForecasts(opt(s)) },
  { method: "getSledForecast", registry: "SledForecast", resource: "sled/forecasts", list: false, call: (c, s) => c.getSledForecast("F", opt(s)) },
  { method: "listAgencies", registry: "Agency", resource: "agencies", list: true, call: (c) => c.listAgencies() },
  { method: "getAgency", registry: "Agency", resource: "agencies", list: false, call: (c, s) => c.getAgency("097", opt(s)) },
  { method: "listDepartments", registry: "Department", resource: "departments", list: true, call: (c, s) => c.listDepartments(opt(s)) },
  { method: "getDepartment", registry: "Department", resource: "departments", list: false, call: (c) => c.getDepartment("097") },
  { method: "listOrganizations", registry: "Organization", resource: "organizations", list: true, call: (c, s) => c.listOrganizations(opt(s)) },
  { method: "getOrganization", registry: "Organization", resource: "organizations", list: false, call: (c, s) => c.getOrganization("O", opt(s)) },
  { method: "listOffices", registry: "Office", resource: "offices", list: true, call: (c, s) => c.listOffices(opt(s)) },
  { method: "getOffice", registry: "Office", resource: "offices", list: false, call: (c) => c.getOffice("O") },
  { method: "listBudgetAccounts", registry: "BudgetAccount", resource: "budget/accounts", list: true, call: (c, s) => c.listBudgetAccounts(opt(s)) },
  { method: "getBudgetAccount", registry: "BudgetAccount", resource: "budget/accounts", list: false, call: (c, s) => c.getBudgetAccount(1, opt(s)) },
  { method: "listItDashboard", registry: "ITDashboardInvestment", resource: "itdashboard", list: true, call: (c, s) => c.listItDashboard(opt(s)) },
  {
    method: "getItDashboard",
    registry: "ITDashboardInvestment",
    resource: "itdashboard",
    list: false,
    call: (c, s) => c.getItDashboard("U", opt(s)),
  },
  { method: "listNaics", registry: "Naics", resource: "naics", list: true, call: (c, s) => c.listNaics(opt(s)) },
  { method: "getNaics", registry: "Naics", resource: "naics", list: false, call: (c, s) => c.getNaics("541511", opt(s)) },
  { method: "listPsc", registry: "PSC", resource: "psc", list: true, call: (c, s) => c.listPsc(opt(s)) },
  { method: "getPsc", registry: "PSC", resource: "psc", list: false, call: (c, s) => c.getPsc("D302", opt(s)) },
  { method: "listMasSins", registry: "MasSin", resource: "mas_sins", list: true, call: (c, s) => c.listMasSins(opt(s)) },
  { method: "getMasSin", registry: "MasSin", resource: "mas_sins", list: false, call: (c, s) => c.getMasSin("54151S", opt(s)) },
  { method: "listBusinessTypes", registry: "BusinessType", resource: "business_types", list: true, call: (c, s) => c.listBusinessTypes(opt(s)) },
  { method: "getBusinessType", registry: "BusinessType", resource: "business_types", list: false, call: (c, s) => c.getBusinessType("A6", opt(s)) },
  {
    method: "listAssistanceListings",
    registry: "AssistanceListing",
    resource: "assistance_listings",
    list: true,
    call: (c, s) => c.listAssistanceListings(opt(s)),
  },
  {
    method: "getAssistanceListing",
    registry: "AssistanceListing",
    resource: "assistance_listings",
    list: false,
    call: (c, s) => c.getAssistanceListing("10.001", opt(s)),
  },
  { method: "listProtests", registry: "Protest", resource: "protests", list: true, call: (c, s) => c.listProtests(opt(s)) },
  { method: "getProtest", registry: "Protest", resource: "protests", list: false, call: (c, s) => c.getProtest("U", opt(s)) },
  {
    method: "listContractAppeals",
    registry: "ContractAppeal",
    resource: "contract_appeals",
    list: true,
    call: (c, s) => c.listContractAppeals(opt(s)),
  },
  {
    method: "getContractAppeal",
    registry: "ContractAppeal",
    resource: "contract_appeals",
    list: false,
    call: (c, s) => c.getContractAppeal("U", opt(s)),
  },
  { method: "listEbuyRequests", registry: "EbuyRequest", resource: "ebuy/requests", list: true, call: (c, s) => c.listEbuyRequests(opt(s)) },
  { method: "getEbuyRequest", registry: "EbuyRequest", resource: "ebuy/requests", list: false, call: (c, s) => c.getEbuyRequest("RFQ1", opt(s)) },
  {
    method: "listAssistanceGrantTransactions",
    registry: "AssistanceTransaction",
    resource: null,
    list: true,
    call: (c) => c.listAssistanceGrantTransactions("K"),
  },
  {
    method: "listAssistanceGrantListings",
    registry: "AssistanceAwardListing",
    resource: null,
    list: true,
    call: (c) => c.listAssistanceGrantListings("K"),
  },
  {
    method: "listSledOpportunityRevisions",
    registry: "SledOpportunityRevision",
    resource: null,
    list: true,
    call: (c) => c.listSledOpportunityRevisions("O"),
  },
];

function rowFor(c: Case): Row {
  if (!c.resource) return registryFixture(c.registry);
  return fixture(c.resource, CONTRACT.resources[c.resource].runtime.shape, c.registry, "");
}

async function decode(c: Case, sent: Row, shape?: string): Promise<Row> {
  const fetchImpl = (async () => {
    const body = c.list ? { count: 1, next: null, previous: null, results: [sent] } : sent;
    return { ok: true, status: 200, headers: new Headers(), text: async () => JSON.stringify(body) };
  }) as unknown as typeof fetch;
  const client = new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 });
  const result = (await c.call(client, shape)) as Row & { results?: Row[] };
  return c.list ? (result.results as Row[])[0] : result;
}

describe("typed models decode through their methods", () => {
  it("covers every model-returning method", () => {
    expect(CASES.length).toBeGreaterThanOrEqual(95);
    expect(new Set(CASES.map((c) => c.registry))).toEqual(
      new Set(MODEL_RESOURCES.filter((m) => m.registry !== "EbuyOpportunity").map((m) => m.registry)),
    );
  });

  it.each(CASES)("$method returns every key the contract publishes, typed as its model says", async (c) => {
    const type = types.get(MODEL_OF.get(c.registry)!)!;
    const sent = rowFor(c);
    for (const shape of [undefined, ""]) {
      const got = await decode(c, sent, shape);
      checkAgainst(type, sent, got, c.method);
    }
  });

  it.each(CASES)("$method puts a key the model doesn't declare in extra", async (c) => {
    const got = await decode(c, { ...rowFor(c), zz_unknown: "kept" });
    expect(got).not.toHaveProperty("zz_unknown");
    expect(got.extra).toEqual({ zz_unknown: "kept" });
  });

  it("builds an eBuy opportunity row from its typed fields, dates parsed", async () => {
    const type = types.get("EbuyOpportunityRecord")!;
    const sent = { ...registryFixture("EbuyOpportunity"), domain: "ebuy" };
    const c: Case = {
      method: "listOpportunities",
      registry: "EbuyOpportunity",
      resource: null,
      list: true,
      call: (client) => client.listOpportunities(),
    };
    const got = await decode(c, sent);
    expect(checkAgainst(type, sent, got, "ebuy")).toBe(2);
    expect(got.posted_at).toBeInstanceOf(Date);
  });
});
