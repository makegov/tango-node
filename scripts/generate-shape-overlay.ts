/**
 * Generate src/shapes/generatedOverlay.ts — the reverse shape-coverage overlay.
 *
 * Port of tango-python's scripts/generate_shape_overlay.py.
 *
 * check-shape-coverage.ts detects fields/expands Tango's shape trees expose that the hand-curated src/shapes/explicitSchemas.ts does not capture.
 * This generates the schema additions that close every such gap, and SchemaRegistry merges the result over the base so the SDK's typed shape API accepts everything the API returns.
 *
 * Inputs (both vendored — regenerates with no network/API key):
 *   contracts/filter_shape_contract.json   Tango's shape trees (names + nesting), and the response type of each field and the list-ness of each expand where the API publishes them.
 *   contracts/observed_shape_types.json    each shape path's SDK type and list-ness, from prod's JSON types (scripts/observe-shape-types.ts).
 *
 * Reads the curated base directly from EXPLICIT_SCHEMAS — never through SchemaRegistry, which auto-merges this overlay (that would feed the generator its own output).
 *
 * Type resolution per field: an object prod sent there -> the contract's published type (`contractType`), under the SDK's concept rules (`conceptType`) -> prod's observation on the route -> on another route the same model types -> structural equivalence (vehicles.awardees mirror idvs, .orders mirror contracts) -> the API's model field, for a path prod only sent as null -> name heuristic.
 * An expand is a list when the contract's `many` says so, and otherwise when prod sent it as one.
 * A contract without `field_types` or `many`, or a field it types `unknown`, resolves exactly as it did before the contract published types.
 * {code,description} expands and fields point at the shared "CodeDescription" schema; freeform ("*") expands and other object-valued fields stay plain dicts.
 * Identical nested shapes are interned to one schema.
 *
 * Output is deterministic: stable sort order everywhere, no timestamps.
 *
 * Run: npx tsx scripts/generate-shape-overlay.ts            # writes the module
 *      npx tsx scripts/generate-shape-overlay.ts --report   # print gaps, write nothing
 *
 * `TANGO_CONTRACT_PATH` (env) or `--contract PATH` points the generator at a non-vendored contract, matching the two check scripts.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import * as prettier from "prettier";

import { EXPLICIT_SCHEMAS } from "../src/shapes/explicitSchemas.js";
import type { FieldSchemaMap } from "../src/shapes/schemaTypes.js";
import { RESOURCE_TO_MODEL } from "./check-shape-coverage.js";
import type { Contract, ContractFieldType, ShapeNode } from "./check-shape-coverage.js";
import { MODEL_RESOURCES } from "./model-resources.js";
import { conceptType, isFpdsChoice, lookupPath } from "./observe-shape-types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const VENDORED_CONTRACT_PATH = path.join(REPO_ROOT, "contracts", "filter_shape_contract.json");

function resolveContractPath(): string {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--contract" && argv[i + 1]) return path.resolve(argv[i + 1]);
    if (argv[i].startsWith("--contract=")) return path.resolve(argv[i].slice("--contract=".length));
  }
  if (process.env.TANGO_CONTRACT_PATH) return path.resolve(process.env.TANGO_CONTRACT_PATH);
  return VENDORED_CONTRACT_PATH;
}

const OBSERVED_PATH = path.join(REPO_ROOT, "contracts", "observed_shape_types.json");
const OUT_PATH = path.join(REPO_ROOT, "src", "shapes", "generatedOverlay.ts");

interface ObservedPath {
  kind?: string;
  type?: string;
  bare_code?: boolean;
  is_list?: boolean;
  is_optional?: boolean;
}

export type ObservedFile = Record<string, { paths?: Record<string, ObservedPath> }>;

const DATE_NAMES = new Set(["start_date", "end_date", "award_date"]);

export interface Entry {
  type: string;
  isList: boolean;
  nested: string | null;
  /** A `{code, description}` pair prod sends as its bare code somewhere; the factory reads the string into `code`. */
  codeWhenBare: boolean;
}

export interface Overlay {
  overlay: Record<string, Record<string, Entry>>;
  nestedSchemas: Record<string, Record<string, Entry>>;
  reportRows: string[];
}

function baseSchema(modelName: string | undefined | null): FieldSchemaMap | null {
  if (!modelName) return null;
  return EXPLICIT_SCHEMAS[modelName] ?? null;
}

function heuristic(name: string): [string, boolean] {
  const n = name.toLowerCase();
  if (n.endsWith("_date") || DATE_NAMES.has(n)) return ["date", false];
  if (n.endsWith("_datetime") || n.endsWith("_at") || n.endsWith("_timestamp") || n === "created" || n === "modified") {
    return ["datetime", false];
  }
  if (
    n.endsWith("_amount") ||
    n.endsWith("_value") ||
    n.endsWith("_price") ||
    n.endsWith("_obligations") ||
    n.endsWith("_ceiling") ||
    n.endsWith("_cost") ||
    n.endsWith("_fee")
  ) {
    return ["Decimal", false];
  }
  if (n.startsWith("is_") || n.startsWith("has_")) return ["bool", false];
  if (n.endsWith("_count") || n.endsWith("_rank") || n.startsWith("number_of_")) return ["int", false];
  return ["str", false];
}

// The contract's response-type vocabulary in the SDK's types.
// A JSON `number` is money or a ratio wherever the API sends one, which the SDK keeps exact as a `Decimal`; the SDK has no uuid or time type, so both stay strings.
// `json` (any JSON value) and `unknown` map to nothing, so those fields resolve from the other sources.
export const CONTRACT_TYPE_TO_SDK: Readonly<Record<string, string>> = {
  string: "str",
  uuid: "str",
  time: "str",
  integer: "int",
  number: "Decimal",
  decimal: "Decimal",
  boolean: "bool",
  date: "date",
  datetime: "datetime",
  object: "dict",
};

/**
 * The SDK type and list-ness the contract publishes for a field, or `null` when it publishes nothing usable.
 * An array whose items the contract can't type is still a list: `[null, true]`, and the item type resolves from the other sources.
 */
export function contractType(declared: ContractFieldType | undefined): [string | null, boolean] | null {
  if (!declared) return null;
  if (declared.type === "array") return [CONTRACT_TYPE_TO_SDK[declared.items ?? ""] ?? null, true];
  const t = CONTRACT_TYPE_TO_SDK[declared.type];
  return t ? [t, false] : null;
}

function fullPath(nodePath: string, name: string): string {
  return nodePath && nodePath !== "(root)" ? `${nodePath}.${name}` : name;
}

/** `res` and the other routes whose rows the same model types, the route itself first: a path one route only sent as null, another may have filled. */
function siblings(res: string): string[] {
  const others = MODEL_RESOURCES.find((m) => m.resources.includes(res))?.resources ?? [];
  return [res, ...others.filter((r) => r !== res)];
}

// Paths prod sent only as null on every route, where the name heuristic would mistype the API's model field.
const UNOBSERVED: Readonly<Record<string, string>> = {
  // A JSON field on the API's GSA eLibrary contract.
  "idvs:gsa_elibrary.source_data": "dict",
  "vehicles:awardees.gsa_elibrary.source_data": "dict",
  "idvs_idvs:gsa_elibrary.source_data": "dict",
  "entities_idvs:gsa_elibrary.source_data": "dict",
  // The eLibrary contract's listing status, which postdates the sampled rows.
  "idvs:gsa_elibrary.active": "bool",
  "idvs:gsa_elibrary.listed": "bool",
  "idvs:gsa_elibrary.delisted_on": "date",
  "idvs:gsa_elibrary.current_option_period_end_date": "date",
  "vehicles:awardees.gsa_elibrary.active": "bool",
  "vehicles:awardees.gsa_elibrary.listed": "bool",
  "vehicles:awardees.gsa_elibrary.delisted_on": "date",
  "vehicles:awardees.gsa_elibrary.current_option_period_end_date": "date",
  // G2X's `employee_count`, a `CharField` holding a range.
  "entities:g2x_employee_count": "str",
  // A datetime field on the API's `Organization`.
  "organizations:end_date": "datetime",
  // A vehicle's display name and program acronym, which the contract types `unknown` on award embeds.
  "contracts:vehicle.name": "str",
  "contracts:vehicle.program_acronym": "str",
  "vehicles:awardees.orders.vehicle.name": "str",
  "vehicles:awardees.orders.vehicle.program_acronym": "str",
  // A child award's transactions requested bare: a list of transaction objects the contract types as an array of `unknown`.
  "idvs:awards.transactions": "dict",
  "idvs_idvs:awards.transactions": "dict",
  "entities_idvs:awards.transactions": "dict",
  "vehicles:awardees.awards.transactions": "dict",
  // A DIBBS RFQ's packaging block, a JSON object keyed by the labels printed on the solicitation.
  "dibbs/rfqs:details.packaging": "dict",
  // An eBuy attachment's CUI marking and status strings.
  "ebuy/requests:attachments.cui_marking": "str",
  "ebuy/requests:attachments.cui_status": "str",
};

function isWildcard(node: ShapeNode): boolean {
  return (node.fields ?? []).includes("*");
}

function titleName(name: string): string {
  return name
    .split("_")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w))
    .join("");
}

function entry(type: string, isList: boolean, nested: string | null = null, codeWhenBare = false): Entry {
  return { type, isList, nested, codeWhenBare };
}

/** Every schema addition the contract's shape trees need beyond the curated base, typed from the contract and prod's observations. */
export function buildOverlay(contract: Contract, observed: ObservedFile): Overlay {
  function observedPaths(res: string): Record<string, ObservedPath> {
    return observed[res]?.paths ?? {};
  }

  function onSiblings(res: string, full: string): ObservedPath | undefined {
    for (const r of siblings(res)) {
      const d = lookupPath(observedPaths(r), full);
      if (d) return d;
    }
    return undefined;
  }

  // Vehicles' awardees mirror idvs and awardees.orders mirror contracts, so their observations stand in where vehicles itself was never sampled at that depth.
  function observedAt(res: string, nodePath: string, name: string): ObservedPath | undefined {
    const full = fullPath(nodePath, name);
    const d = onSiblings(res, full);
    if (d || res !== "vehicles") return d;
    if (full.startsWith("awardees.orders.")) return onSiblings("contracts", full.slice("awardees.orders.".length));
    if (full.startsWith("awardees.")) return onSiblings("idvs", full.slice("awardees.".length));
    return undefined;
  }

  function resolveScalar(res: string, nodePath: string, name: string): [string, boolean] {
    const d = observedAt(res, nodePath, name);
    if (d && d.kind === "scalar" && d.type) return [d.type, Boolean(d.is_list)];
    const known = UNOBSERVED[`${res}:${fullPath(nodePath, name)}`];
    if (known) return [known, Boolean(d?.is_list)];
    return heuristic(name);
  }

  // A plain field can arrive as an object: a `{code, description}` pair parses with the shared schema, and any other object stays a freeform dict.
  // The contract types the model field a value is read from, so where prod sends an object there, the object is what the SDK must parse.
  // Above the contract's type sit the SDK's concept rules (`conceptType`), which every SDK applies to whatever type a code, whole-number money, or `Y`/`N` flag arrives as.
  function fieldEntry(res: string, nodePath: string, name: string, declared?: ContractFieldType): Entry {
    const d = observedAt(res, nodePath, name);
    if (d?.kind === "code_object") return entry("dict", Boolean(d.is_list), "CodeDescription", Boolean(d.bare_code));
    // An FPDS choice field prod never sent on this route is the pair it is on every other award route.
    if (!d && isFpdsChoice(res, fullPath(nodePath, name))) return entry("dict", false, "CodeDescription", true);
    if (d?.kind === "object") return entry("dict", Boolean(d.is_list));
    const declaredType = contractType(declared);
    if (declaredType) {
      const [t, lst] = declaredType;
      // `string` is only the wire type: where prod sent decimal, date, or flag strings here, the SDK decodes them to that richer type.
      const sdk = t === "dict" ? t : (conceptType(res, name) ?? (t === "str" && d?.kind === "scalar" && d.type ? d.type : t));
      const e = entry(sdk ?? resolveScalar(res, nodePath, name)[0], lst);
      published.add(e);
      return e;
    }
    const [t, lst] = resolveScalar(res, nodePath, name);
    return entry(t, lst);
  }

  function isCodeObject(node: ShapeNode, res: string, nodePath: string, name: string): boolean {
    const fields = new Set(node.fields ?? []);
    const expands = node.expands ?? {};
    if (fields.size === 2 && fields.has("code") && fields.has("description") && Object.keys(expands).length === 0) {
      return true;
    }
    return observedAt(res, nodePath, name)?.kind === "code_object";
  }

  function nodeIsList(res: string, nodePath: string, name: string, node: ShapeNode): boolean {
    if (typeof node.many === "boolean") return node.many;
    return Boolean(observedAt(res, nodePath, name)?.is_list);
  }

  const nestedSchemas: Record<string, Record<string, Entry>> = {};
  const bySignature = new Map<string, string>();
  const published = new Set<Entry>();

  // A model reached through another route's embed can be typed there only by the fallbacks (the contract publishes `unknown` throughout some embeds); that walk must not replace what the model's own route published.
  function keepPublished(prev: Entry | undefined, next: Entry): Entry {
    return prev && published.has(prev) && !published.has(next) ? prev : next;
  }

  function sig(schema: Record<string, Entry>): string {
    const rows = Object.entries(schema)
      .map(([k, v]) => [k, v.type, v.isList, v.nested ?? null, v.codeWhenBare])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    return JSON.stringify(rows);
  }

  function internNested(preferred: string, schema: Record<string, Entry>): string {
    const s = sig(schema);
    const existing = bySignature.get(s);
    if (existing) return existing;
    let name = preferred;
    let i = 2;
    // Also dodge curated model names: a generated nested named e.g. "Vehicle" would
    // merge its summary fields over the real Vehicle model schema in the registry.
    while (name in nestedSchemas || name in EXPLICIT_SCHEMAS) {
      name = `${preferred}${i}`;
      i += 1;
    }
    nestedSchemas[name] = schema;
    bySignature.set(s, name);
    return name;
  }

  function buildNested(res: string, nodePath: string, name: string, node: ShapeNode): string {
    const npath = fullPath(nodePath, name);
    const schema: Record<string, Entry> = {};
    for (const f of node.fields ?? []) {
      if (f === "*") continue;
      schema[f] = fieldEntry(res, npath, f, node.field_types?.[f]);
    }
    for (const [cname, cnode] of Object.entries(node.expands ?? {})) {
      schema[cname] = expandEntry(res, npath, cname, cnode);
    }
    return internNested(titleName(name), schema);
  }

  function expandEntry(res: string, nodePath: string, ename: string, enode: ShapeNode): Entry {
    const isList = nodeIsList(res, nodePath, ename, enode);
    if (isWildcard(enode)) return entry("dict", isList);
    if (isCodeObject(enode, res, nodePath, ename)) {
      return entry(
        "dict",
        isList,
        "CodeDescription",
        Boolean(observedAt(res, nodePath, ename)?.bare_code) || isFpdsChoice(res, fullPath(nodePath, ename)),
      );
    }
    return entry("dict", isList, buildNested(res, nodePath, ename, enode));
  }

  const overlay: Record<string, Record<string, Entry>> = {};
  const reportRows: string[] = [];

  // A model can be reached from more than one resource (vehicles embed an opportunity), so two walks can mint the same container expand.
  // Merge the two nested schemas instead of letting the later walk replace the earlier one: a narrower embedded shape must not erase fields the owning resource serves.
  // Where both define a field, the later walk still wins, as it did before merging, unless only the earlier one had the contract's type; an expand either walk observed as a list stays a list.
  function setExpand(container: string, ename: string, e: Entry): void {
    const slot = (overlay[container] ??= {});
    const prev = slot[ename];
    if (prev?.nested && e.nested && prev.nested !== e.nested && nestedSchemas[prev.nested] && nestedSchemas[e.nested]) {
      const merged = { ...nestedSchemas[prev.nested] };
      for (const [k, v] of Object.entries(nestedSchemas[e.nested])) merged[k] = keepPublished(merged[k], v);
      slot[ename] = entry(e.type, prev.isList || e.isList, internNested(titleName(ename), merged));
      return;
    }
    slot[ename] = e;
  }

  function walk(res: string, nodePath: string, node: ShapeNode, schema: FieldSchemaMap | null, container: string): void {
    if (schema === null) return;
    const fields = node.fields ?? [];
    if (!fields.includes("*")) {
      for (const f of fields) {
        if (f === "*" || f in schema) continue;
        const slot = (overlay[container] ??= {});
        const e = keepPublished(slot[f], fieldEntry(res, nodePath, f, node.field_types?.[f]));
        slot[f] = e;
        reportRows.push(`${res}:${nodePath || "(root)"}.${f}  ->  ${e.nested ?? e.type}${e.isList ? "[]" : ""}`);
      }
    }
    for (const [ename, enode] of Object.entries(node.expands ?? {})) {
      const fs_ = schema[ename];
      const childPath = fullPath(nodePath, ename);
      const nestedName = fs_?.nestedModel ?? null;
      const childSchema = nestedName ? baseSchema(nestedName) : null;
      if (fs_ === undefined || childSchema === null) {
        if (isWildcard(enode) && fs_ !== undefined) continue;
        setExpand(container, ename, expandEntry(res, nodePath, ename, enode));
        reportRows.push(`${res}:${nodePath || "(root)"}.${ename}  ->  expand`);
      } else {
        walk(res, childPath, enode, childSchema, nestedName!);
      }
    }
  }

  for (const [rkey, r] of Object.entries(contract.resources ?? {})) {
    const shape = r.runtime?.shape;
    if (!shape) continue;
    const modelName = RESOURCE_TO_MODEL[rkey];
    const schema = baseSchema(modelName);
    if (schema === null) {
      // No curated base at all — mint the whole model schema into the overlay.
      const s: Record<string, Entry> = {};
      for (const f of shape.fields ?? []) {
        if (f === "*") continue;
        s[f] = fieldEntry(rkey, "", f, shape.field_types?.[f]);
      }
      for (const [cname, cnode] of Object.entries(shape.expands ?? {})) {
        s[cname] = expandEntry(rkey, "", cname, cnode);
      }
      if (modelName) {
        overlay[modelName] = { ...(overlay[modelName] ?? {}), ...s };
        reportRows.push(`${rkey}:(root)  ->  full model schema (${Object.keys(s).length} fields)`);
      }
      continue;
    }
    walk(rkey, "", shape, schema, modelName);
  }

  return { overlay, nestedSchemas, reportRows };
}

// ---------------------------------------------------------------------------
// Emit
// ---------------------------------------------------------------------------

function emitKey(name: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : JSON.stringify(name);
}

function renderField(name: string, e: Entry): string {
  const args = [JSON.stringify(name), JSON.stringify(e.type)];
  if (e.isList || e.nested) args.push(String(e.isList));
  if (e.nested) args.push(JSON.stringify(e.nested));
  if (e.codeWhenBare) args.push("true");
  return `${emitKey(name)}: f(${args.join(", ")}),`;
}

function renderSchemaMap(schema: Record<string, Entry>, indent: string): string[] {
  return Object.keys(schema)
    .sort()
    .map((n) => `${indent}${renderField(n, schema[n])}`);
}

export function emit({ overlay, nestedSchemas }: Overlay): string {
  const lines: string[] = [
    "// GENERATED by scripts/generate-shape-overlay.ts — do not edit by hand.",
    "//",
    "// Reverse shape-coverage overlay: the fields and expands Tango's shape trees",
    "// expose that the hand-curated explicitSchemas.ts did not capture. SchemaRegistry",
    "// merges this over the base schemas so the SDK's typed shape API accepts everything",
    "// the API returns. Regenerate after refreshing the vendored contract or observations.",
    "",
    'import type { FieldSchema, FieldSchemaMap } from "./schemaTypes.js";',
    "",
    "function f(name: string, type: string, isList = false, nestedModel: string | null = null, codeWhenBare = false): FieldSchema {",
    "  return { name, type, isOptional: true, isList, nestedModel, ...(codeWhenBare ? { codeWhenBare } : {}) };",
    "}",
    "",
    "// Nested schemas referenced by overlay entries, registered as standalone models.",
    "export const GENERATED_NESTED: Record<string, FieldSchemaMap> = {",
  ];
  for (const ref of Object.keys(nestedSchemas).sort()) {
    lines.push(`  ${emitKey(ref)}: {`);
    lines.push(...renderSchemaMap(nestedSchemas[ref], "    "));
    lines.push("  },");
  }
  lines.push("};", "");
  lines.push("// Container model-name -> additional field schemas (merged over the base).");
  lines.push("export const GENERATED_OVERLAY: Record<string, FieldSchemaMap> = {");
  for (const model of Object.keys(overlay).sort()) {
    lines.push(`  ${emitKey(model)}: {`);
    lines.push(...renderSchemaMap(overlay[model], "    "));
    lines.push("  },");
  }
  lines.push("};", "");
  return lines.join("\n");
}

async function main(): Promise<number> {
  const report = process.argv.includes("--report");
  const contract = JSON.parse(fs.readFileSync(resolveContractPath(), "utf8")) as Contract;
  const observed = JSON.parse(fs.readFileSync(OBSERVED_PATH, "utf8")) as ObservedFile;
  const built = buildOverlay(contract, observed);
  const { overlay, nestedSchemas, reportRows } = built;
  const nFields = Object.values(overlay).reduce((acc, v) => acc + Object.keys(v).length, 0);
  const nNested = Object.keys(nestedSchemas).length;

  if (report) {
    for (const row of [...reportRows].sort()) process.stdout.write(`${row}\n`);
    process.stdout.write(`\n${nFields} additions across ${Object.keys(overlay).length} containers, ${nNested} nested schemas.\n`);
    return 0;
  }

  // Formatted as the repo formats its sources, so `npm run format` leaves the generated file as it is.
  const options = await prettier.resolveConfig(OUT_PATH);
  fs.writeFileSync(OUT_PATH, await prettier.format(emit(built), { ...options, filepath: OUT_PATH }), "utf8");
  process.stdout.write(
    `wrote ${path.relative(REPO_ROOT, OUT_PATH)}: ${nFields} fields across ${Object.keys(overlay).length} containers, ${nNested} nested schemas.\n`,
  );
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) process.exit(await main());
