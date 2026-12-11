// Each row is built from the contract's shape tree for its route (or, for an unshaped route, the paths prod sent), with every value in each JSON form prod sent at that path (contracts/observed_types.json), and checked against the model interface the method returns, read from src/models with the TypeScript compiler.
// A path prod sent decodes to the one type contracts/observed_shape_types.json gives it, and the model declares exactly that type; the check also covers parsed dates and decimals, nesting, and extra.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { loadModelTypes, nestedSchemaName, type Kind, type ModelType, type PropInfo, type ShapeNode } from "../../scripts/model-contract.js";
import { MODEL_RESOURCES } from "../../scripts/model-resources.js";
import { lookupPath, pinnedPaths, readPinned, valueEntry, type ObservedPath, type PinnedPath } from "../../scripts/observe-shape-types.js";
import { TangoClient } from "../../src/client.js";
import { SchemaRegistry } from "../../src/shapes/schema.js";

type Row = Record<string, unknown>;

const CONTRACT = JSON.parse(readFileSync(new URL("../../contracts/filter_shape_contract.json", import.meta.url), "utf8")) as {
  resources: Record<string, { runtime: { shape: ShapeNode } }>;
};
const TYPE_MAP = JSON.parse(readFileSync(new URL("../../contracts/observed_shape_types.json", import.meta.url), "utf8")) as Record<
  string,
  { paths: Record<string, ObservedPath> }
>;
const PINNED = readPinned();
const registry = new SchemaRegistry();
const types = loadModelTypes();
const MODEL_OF = new Map(MODEL_RESOURCES.map(({ registry: r, model }) => [r, model]));

/** The routes whose rows the same model types as `resource`'s, `resource` first: a path one route only sent as null, another may have filled. */
function siblings(resource: string): string[] {
  const entry = MODEL_RESOURCES.find((m) => m.resources.includes(resource) || m.observed?.includes(resource));
  return [resource, ...[...(entry?.resources ?? []), ...(entry?.observed ?? [])].filter((r) => r !== resource)];
}

/** The SDK type of each path, from the route itself or the first sibling that sent it. */
function typeMap(resource: string): Record<string, ObservedPath> {
  const merged: Record<string, ObservedPath> = {};
  for (const r of [...siblings(resource)].reverse()) Object.assign(merged, TYPE_MAP[r]?.paths ?? {});
  return merged;
}

/** Every JSON form prod sent at each path, across the route and its siblings. */
function wireMap(resource: string): Record<string, PinnedPath> {
  const merged = new Map<string, PinnedPath>();
  for (const r of siblings(resource)) {
    for (const [dotted, slot] of pinnedPaths(PINNED.resources[r] ?? {})) {
      const value = valueEntry(slot);
      if (!value) continue;
      const seen = merged.get(dotted);
      if (!seen) {
        merged.set(dotted, value);
        continue;
      }
      const kinds = (e: PinnedPath): string[] => (e.string_kind === undefined ? [] : [e.string_kind].flat());
      merged.set(dotted, {
        ...seen,
        types: [...new Set([...seen.types, ...value.types])],
        string_kind: [...new Set([...kinds(seen), ...kinds(value)])],
        naive_datetime: seen.naive_datetime || value.naive_datetime,
        hours_only_offset: seen.hours_only_offset || value.hours_only_offset,
        types_by_shape: { ...value.types_by_shape, ...seen.types_by_shape },
      });
    }
  }
  return Object.fromEntries(merged);
}

/** What a value sent in one JSON form decodes to under the field's SDK type. */
interface Form {
  sent: unknown;
  read: unknown;
}

const AT = Date.UTC(2024, 0, 15, 10, 30);
const MIDNIGHT = Date.UTC(2024, 0, 15);

/** Each JSON form prod sent a scalar in, and what the client reads it as. */
function scalarForms(type: string, name: string, wire: PinnedPath | undefined): Form[] {
  if (!wire) return [canonical(type, name)];
  const forms: Form[] = [];
  const kinds = wire.string_kind === undefined ? ["other"] : [wire.string_kind].flat();
  for (const json of wire.types) {
    if (json === "integer")
      forms.push(type === "str" ? { sent: 42, read: "42" } : type === "Decimal" ? { sent: 1234, read: "1234" } : { sent: 7, read: 7 });
    else if (json === "number") forms.push({ sent: 1234.5, read: "1234.5" });
    else if (json === "boolean") forms.push({ sent: true, read: true });
    else if (json === "string") for (const kind of kinds) forms.push(...stringForms(type, name, kind, wire));
  }
  return forms.length ? forms : [canonical(type, name)];
}

function stringForms(type: string, name: string, kind: string, wire: PinnedPath): Form[] {
  if (type === "date")
    return kind === "compact_date" ? [{ sent: "20240115", read: new Date(MIDNIGHT) }] : [{ sent: "2024-01-15", read: new Date(MIDNIGHT) }];
  if (type === "datetime") {
    if (kind === "date") return [{ sent: "2024-01-15", read: new Date(MIDNIGHT) }];
    const forms: Form[] = [];
    if (wire.naive_datetime) forms.push({ sent: "2024-01-15T10:30:00", read: new Date(AT) });
    if (wire.hours_only_offset) forms.push({ sent: "2024-01-15T10:30:00.000+00", read: new Date(AT) });
    if (wire.datetime_tz !== "naive")
      forms.push({ sent: "2024-01-15T10:30:00Z", read: new Date(AT) }, { sent: "2024-01-15T05:30:00-0500", read: new Date(AT) });
    return forms;
  }
  if (type === "int") return [{ sent: "7", read: 7 }];
  if (type === "Decimal") return [kind === "digits" ? { sent: "1234", read: "1234" } : { sent: "1234.50", read: "1234.50" }];
  if (type === "bool")
    return [
      { sent: "Y", read: true },
      { sent: "N", read: false },
    ];
  if (kind === "digits") return [{ sent: "0042", read: "0042" }];
  return [{ sent: `${name} value`, read: `${name} value` }];
}

/** A value of the registry's type, for a path prod never sent. */
function canonical(type: string, name: string): Form {
  switch (type) {
    case "date":
      return { sent: "2024-01-15", read: new Date(MIDNIGHT) };
    case "datetime":
      return { sent: "2024-01-15T10:30:00Z", read: new Date(AT) };
    case "Decimal":
      return { sent: 1234.5, read: "1234.5" };
    case "int":
      return { sent: 7, read: 7 };
    case "float":
      return { sent: 1.5, read: 1.5 };
    case "bool":
      return { sent: true, read: true };
    case "dict":
      return { sent: { note: "freeform" }, read: { note: "freeform" } };
    default:
      return { sent: `${name} value`, read: `${name} value` };
  }
}

/** One leaf of a fixture: every form it's sent in, and whether prod sent it (so its type is checked strictly). */
interface Leaf {
  forms: Form[];
  sampled: boolean;
}

/** A fixture: a row's leaves and nested rows, before choosing which form each leaf takes. */
interface Template {
  leaves: Record<string, Leaf & { list: boolean }>;
  nested: Record<string, { template: Template; list: boolean; bare: "json" | "code" | null }>;
  freeform: Record<string, { value: unknown; list: boolean }>;
}

/** A template with every key the shape tree publishes, valued in each JSON form prod sent at that path, or as the registry types it where prod never sent it. */
function template(resource: string, node: ShapeNode, schemaName: string, path: string): Template {
  const seen = typeMap(resource);
  const wire = wireMap(resource);
  const schema = registry.getSchema(schemaName).fields;
  const out: Template = { leaves: {}, nested: {}, freeform: {} };
  const expands = node.expands ?? {};
  for (const name of new Set([...(node.fields ?? []), ...Object.keys(expands)])) {
    if (name === "*") continue;
    const at = path ? `${path}.${name}` : name;
    const observed = lookupPath(seen, at);
    const field = schema[name];
    const list = observed?.is_list ?? field?.isList ?? false;
    const child = nestedSchemaName(registry, schemaName, name);
    // A list prod only sent empty records no item type, so the schema says what it holds.
    const known = observed && (observed.kind !== "scalar" || observed.type);
    const isObject = known ? observed.kind !== "scalar" : name in expands || Boolean(child) || field?.type === "dict";
    if (isObject && child) {
      const childNode = expands[name] ?? subtree(seen, at);
      const sent = lookupPath(wire, at);
      // An object prod sends as a string is JSON text, or its bare code where the type map says so; any other string is the shape-aware `X | string`.
      const bare = [sent?.string_kind].flat().includes("json_object")
        ? "json"
        : observed?.bare_code && sent?.types.includes("string")
          ? "code"
          : null;
      out.nested[name] = { template: template(resource, childNode, child, at), list, bare };
    } else if (isObject) {
      out.freeform[name] = { value: freeform(seen, wire, at), list };
    } else {
      const type = observed?.type ?? field?.type ?? "str";
      out.leaves[name] = {
        forms: scalarForms(type, name, observed?.type ? lookupPath(wire, at) : undefined),
        sampled: Boolean(observed?.type),
        list,
      };
    }
  }
  return out;
}

/** The shape tree the type map records under a path, for an object the contract publishes no tree for. */
function subtree(seen: Record<string, ObservedPath>, at: string): ShapeNode {
  const fields: string[] = [];
  const expands: Record<string, ShapeNode> = {};
  for (const [path, entry] of Object.entries(seen)) {
    const name = path.slice(at.length + 1);
    if (!path.startsWith(`${at}.`) || name.includes(".")) continue;
    if (entry.kind === "scalar") fields.push(name);
    else expands[name] = subtree(seen, path);
  }
  return { fields, expands };
}

/** A dict-valued field the shape tree doesn't expand, with each key prod sent under it, in the first form prod sent it. */
function freeform(seen: Record<string, ObservedPath>, wire: Record<string, PinnedPath>, at: string): Row {
  const row: Row = {};
  for (const [path, entry] of Object.entries(seen)) {
    const name = path.slice(at.length + 1);
    if (!path.startsWith(`${at}.`) || name.includes(".")) continue;
    const value = entry.kind === "scalar" ? scalarForms(entry.type ?? "str", name, wire[path])[0].sent : freeform(seen, wire, path);
    row[name] = entry.is_list ? [value] : value;
  }
  return Object.keys(row).length ? row : { note: "freeform" };
}

/** How many rows it takes to send every leaf in every form. */
function variants(t: Template): number {
  return Math.max(
    1,
    ...Object.values(t.leaves).map((l) => l.forms.length),
    ...Object.values(t.nested).map((n) => variants(n.template) * (n.bare ? 2 : 1)),
  );
}

/** The row sent in variant `k`, and the row the client should read back. */
function build(t: Template, k: number): { sent: Row; read: Row; sampled: Set<string> } {
  const sent: Row = {};
  const read: Row = {};
  const sampled = new Set<string>();
  for (const [name, leaf] of Object.entries(t.leaves)) {
    const form = leaf.forms[k % leaf.forms.length];
    sent[name] = leaf.list ? [form.sent] : form.sent;
    read[name] = leaf.list ? [form.read] : form.read;
    if (leaf.sampled) sampled.add(name);
  }
  for (const [name, { template: child, list, bare }] of Object.entries(t.nested)) {
    const inner = build(child, k);
    const asString = bare !== null && k % 2 === 1;
    const one = !asString ? inner.sent : bare === "code" ? `${name} code` : JSON.stringify(inner.sent);
    const readBack = asString && bare === "code" ? { code: `${name} code` } : inner.read;
    sent[name] = list ? [one] : one;
    read[name] = list ? [readBack] : readBack;
    NESTED_SAMPLED.set(readBack, asString && bare === "code" ? new Set() : inner.sampled);
  }
  for (const [name, { value, list }] of Object.entries(t.freeform)) {
    sent[name] = list ? [value] : value;
    read[name] = list ? [value] : value;
  }
  return { sent, read, sampled };
}

/** The sampled keys of each expected nested row, which are the ones whose model type is checked strictly. */
const NESTED_SAMPLED = new WeakMap<object, Set<string>>();

/** A row for a route the contract publishes no shape tree for, keyed by the registry schema it parses with. */
function registryTemplate(schemaName: string): Template {
  const out: Template = { leaves: {}, nested: {}, freeform: {} };
  for (const [name, field] of Object.entries(registry.getSchema(schemaName).fields)) {
    if (field.nestedModel) continue;
    out.leaves[name] = { forms: [canonical(field.type, name)], sampled: false, list: field.isList && field.type !== "list" };
  }
  return out;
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

/** Every key the fixture sent comes back declared on its model, read as expected, `extra` empty, and nesting as the model declares it; a key prod sent is typed as exactly one kind (plus null). */
function checkAgainst(type: ModelType, read: Row, got: Row, sampled: Set<string>, where: string): void {
  expect(got.extra, `${where}.extra`).toEqual({});
  for (const [name, expected] of Object.entries(read)) {
    const prop: PropInfo | undefined = type.props.get(name);
    const at = `${where}.${name}`;
    expect(prop, `${at} is declared on ${type.name}`).toBeDefined();
    const value = got[name];
    const items = Array.isArray(value) ? (value as unknown[]) : null;
    if (prop!.nested && (kindOf(value) === "object" || items)) {
      expect(admits(prop!.kinds, value), `${at}: ${kindOf(value)} is not ${[...prop!.kinds].join(" | ")}`).toBe(true);
      for (const [i, item] of (items ?? [value]).entries()) {
        const expectedItem = items ? (expected as Row[])[i] : (expected as Row);
        if (kindOf(item) === "object")
          checkAgainst(prop!.nested, expectedItem, item as Row, NESTED_SAMPLED.get(expectedItem) ?? new Set(), items ? `${at}[${i}]` : at);
      }
      continue;
    }
    expect(value, at).toEqual(expected);
    const leafKinds = new Set([...(items ? (prop!.elementKinds ?? prop!.kinds) : prop!.kinds)].filter((k) => k !== "null"));
    for (const leaf of items ?? [value]) {
      if (sampled.has(name))
        expect([...leafKinds], `${at}: prod's ${kindOf(leaf)} is declared as ${[...leafKinds].join(" | ")}`).toEqual([kindOf(leaf)]);
      else
        expect(admits(leafKinds, leaf), `${at}: the client reads a ${kindOf(leaf)} the model declares as ${[...leafKinds].join(" | ")}`).toBe(true);
    }
  }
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
  { method: "getContractTransactions", registry: "AwardTransaction", resource: null, list: true, call: (c) => c.getContractTransactions("K") },
  { method: "listIdvTransactions", registry: "AwardTransaction", resource: null, list: true, call: (c) => c.listIdvTransactions("K") },
  {
    method: "getBudgetAccountQuarters",
    registry: "BudgetAccountQuarter",
    resource: null,
    list: true,
    call: (c) => c.getBudgetAccountQuarters(1),
  },
  {
    method: "getBudgetAccountRecipients",
    registry: "BudgetAccountRecipient",
    resource: null,
    list: true,
    call: (c) => c.getBudgetAccountRecipients(1),
  },
  { method: "getEntityBudgetFlows", registry: "EntityBudgetFlow", resource: null, list: true, call: (c) => c.getEntityBudgetFlows("U") },
  { method: "getNaicsMetrics", registry: "MetricsResponse", resource: null, list: false, call: (c) => c.getNaicsMetrics("541511", 12, "month") },
  { method: "getNaicsMetrics rows", registry: "MetricsRow", resource: null, list: true, call: (c) => c.getNaicsMetrics("541511", 12, "month") },
  { method: "getPscMetrics rows", registry: "MetricsRow", resource: null, list: true, call: (c) => c.getPscMetrics("D302", 12, "month") },
  { method: "getEntityMetrics rows", registry: "MetricsRow", resource: null, list: true, call: (c) => c.getEntityMetrics("U", 12, "month") },
  { method: "getSledCoverage", registry: "SledCoverage", resource: null, list: false, call: (c) => c.getSledCoverage() },
];

function templateFor(c: Case): Template {
  if (c.resource) return template(c.resource, CONTRACT.resources[c.resource].runtime.shape, c.registry, "");
  const observed = MODEL_RESOURCES.find((m) => m.registry === c.registry)?.observed?.[0];
  return observed ? template(observed, subtree(typeMap(observed), ""), c.registry, "") : registryTemplate(c.registry);
}

function rowsFor(c: Case): Array<ReturnType<typeof build>> {
  const t = templateFor(c);
  return Array.from({ length: variants(t) }, (_, k) => build(t, k));
}

async function decode(c: Case, sent: Row[], shape?: string): Promise<Row[]> {
  const fetchImpl = (async () => {
    const body = c.list ? { count: sent.length, next: null, previous: null, results: sent } : sent[0];
    return { ok: true, status: 200, headers: new Headers(), text: async () => JSON.stringify(body) };
  }) as unknown as typeof fetch;
  const client = new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0 });
  const result = (await c.call(client, shape)) as Row & { results?: Row[] };
  return c.list ? (result.results as Row[]) : [result];
}

describe("typed models decode through their methods", () => {
  it("covers every model-returning method", () => {
    expect(CASES.length).toBeGreaterThanOrEqual(105);
    expect(new Set(CASES.map((c) => c.registry))).toEqual(
      new Set(MODEL_RESOURCES.filter((m) => m.registry !== "EbuyOpportunity").map((m) => m.registry)),
    );
  });

  it("sends codes, counts, flags, dates, and JSON-text objects in the forms prod uses", () => {
    const contract = rowsFor(CASES.find((c) => c.method === "listContracts")!).map((r) => r.sent);
    expect(contract.map((r) => (r.naics as Row).code)).toContain(42);
    expect(contract.map((r) => r.government_furnished_property)).toEqual(expect.arrayContaining(["Y", "N"]));
    expect(contract.map((r) => (r.transactions as Row[])[0].action_type)).toContain("action_type code");
    const vehicle = rowsFor(CASES.find((c) => c.method === "listVehicles")!).map((r) => (r.sent.agency_details as Row).awarding_office);
    expect(vehicle.some((o) => typeof o === "string" && o.startsWith("{"))).toBe(true);
    const entity = rowsFor(CASES.find((c) => c.method === "listEntities")!).map((r) => r.sent.entity_start_date);
    expect(entity).toEqual(expect.arrayContaining(["20240115", "2024-01-15"]));
  });

  it.each(CASES)("$method reads every key the contract publishes as its model types it", async (c) => {
    const type = types.get(MODEL_OF.get(c.registry)!)!;
    const rows = rowsFor(c);
    for (const shape of [undefined, ""]) {
      for (const batch of c.list ? [rows] : rows.map((r) => [r])) {
        const got = await decode(
          c,
          batch.map((r) => r.sent),
          shape,
        );
        batch.forEach((r, i) => checkAgainst(type, r.read, got[i], r.sampled, c.method));
      }
    }
  });

  it.each(CASES)("$method puts a key the model doesn't declare in extra", async (c) => {
    const [got] = await decode(c, [{ ...rowsFor(c)[0].sent, zz_unknown: "kept" }]);
    expect(got).not.toHaveProperty("zz_unknown");
    expect(got.extra).toEqual({ zz_unknown: "kept" });
  });

  it("builds an eBuy opportunity row from its typed fields, dates parsed", async () => {
    const type = types.get("EbuyOpportunityRecord")!;
    const { sent, read, sampled } = build(registryTemplate("EbuyOpportunity"), 0);
    const c: Case = {
      method: "listOpportunities",
      registry: "EbuyOpportunity",
      resource: null,
      list: true,
      call: (client) => client.listOpportunities(),
    };
    const [got] = await decode(c, [{ ...sent, domain: "ebuy" }]);
    checkAgainst(type, { ...read, domain: "ebuy" }, got, sampled, "ebuy");
    expect(got.posted_at).toBeInstanceOf(Date);
  });
});
