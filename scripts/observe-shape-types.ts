/**
 * Derive contracts/observed_shape_types.json, the SDK type of every shape path, from contracts/observed_types.json, the JSON types prod sent there.
 *
 * contracts/observed_types.json is the cross-SDK record of prod's JSON types per resource and path (every sampled row, old and new), without example values; the other three SDKs pin the same bytes and derive their type maps from them.
 * This script applies one rule set to it, so each concept gets one type however prod sends it:
 *   - a code or identifier (`code`, `*_code`, NAICS, PSC, UEI, `*_number`, `*_identifier`) is `str`, though prod sends some as integers;
 *   - a count, rank, year, or index is `int`, though prod sends some as digit strings;
 *   - money and ratios are `Decimal`, whether prod sends a JSON number or a decimal string;
 *   - a flag is `bool`, from a JSON boolean or a field prod only ever sends as `Y` or `N`;
 *   - a date is `date` (`YYYY-MM-DD` or `YYYYMMDD`), a timestamp `datetime`, with or without a UTC offset;
 *   - an object is `object`, or `code_object` for a `{code, description}` pair, whether prod sends it as an object, as JSON text, or (an award's FPDS choice field) as its bare code, marked `bare_code`.
 * The client decodes every form prod sends to that type (src/shapes/factory.ts).
 *
 * Per path it records `kind` (`scalar`, `object`, or `code_object`), the SDK `type` of a scalar (also kept beside `kind: object` where prod sends the field bare on some rows), `is_list`, and `is_optional` (prod sent null there).
 * A path prod sent only as null, or a list prod only sent empty, records no type: the curated schema types it, from the API's model field.
 * A map keyed by data (fiscal years, RINs, URLs) is one `<map>.*` path, which `lookupPath()` matches for any key.
 *
 * Its readers: scripts/generate-shape-overlay.ts (rerun it after this) and tests/unit/models.typed.test.ts, which also reads the pinned file to send each path in every JSON form prod used.
 *
 * Run: npm run observe-shape-types                     # rewrite the type map from the pinned file
 *      npm run observe-shape-types -- --pin PATH       # pin a new copy of the shared file, byte for byte, then rewrite
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), "..");
export const PINNED_PATH = path.join(REPO_ROOT, "contracts", "observed_types.json");
const OUT_PATH = path.join(REPO_ROOT, "contracts", "observed_shape_types.json");

/** What prod sent at one path of one resource: its JSON types (`null` included), and for strings what they looked like. `[]` marks a list's items. */
export interface PinnedPath {
  types: string[];
  non_null: number;
  rows: number;
  string_kind?: string | string[];
  empty_strings?: number;
  datetime_tz?: "aware" | "naive" | "mixed";
  /** Some datetime here had no UTC offset. */
  naive_datetime?: boolean;
  /** Some datetime here had an offset of hours only, such as `+00`. */
  hours_only_offset?: boolean;
  number_all_whole?: boolean;
  types_by_shape?: Record<string, string[]>;
}

export interface PinnedFile {
  source: string;
  generated: string;
  resources: Record<string, Record<string, PinnedPath>>;
}

export interface ObservedPath {
  kind: "scalar" | "object" | "code_object";
  type?: string;
  /** A `code_object` prod sends here as its bare code, read into `code`. */
  bare_code?: boolean;
  is_list: boolean;
  is_optional: boolean;
}

export type Observed = Record<string, { paths: Record<string, ObservedPath> }>;

// Codes and identifiers stay strings: zero padding and letters are part of the value, and prod sends some of these as integers.
// IT Dashboard's two category fields are codes too, though their names don't say so, and an opportunity's `department_id` is the department's CGAC code.
const CODE_NAMES = new Set([
  "department_id",
  "naics",
  "psc",
  "uei",
  "cage",
  "piid",
  "fain",
  "sin",
  "primary_naics",
  "top_naics",
  "top_psc",
  "it_infrastructure_and_management_type",
  "mission_delivery_and_management_support_area",
]);

/** Whether a field holds a code or identifier; `agencyCode(fromBudgetAccount)`-style keys are judged by the name before the parenthesis. */
export function isCode(name: string): boolean {
  const base = name.replace(/\(.*\)$/, "");
  if (CODE_NAMES.has(base) || /(^|_)codes?$/.test(base) || /[a-z]Codes?$/.test(base)) return true;
  if (/_identifier$/.test(base) || /[a-z]Identifier$/.test(base)) return true;
  return (/_number$/.test(base) || /[a-z]Number$/.test(base)) && !base.startsWith("number_of");
}

/** Whether a field holds a count, rank, year, or index, which prod sends as a digit string on some paths. */
function isCount(name: string): boolean {
  return /_count$|^number_of_|_rank$|(^|_)year$|^(index|month|quarter|sequence|level)$/.test(name);
}

/** Whether a field holds money or a ratio, which prod sends as a decimal string on some paths. */
function isMoney(name: string): boolean {
  return /_(amount|value|price|cost|fee|ceiling|obligated|obligations?)$/.test(name) || name === "price_evaluation_percent_difference";
}

// Money prod sends as whole JSON numbers, typed as money in every SDK whatever integer column the API keeps it in.
const WHOLE_MONEY = new Set([
  "award_ceiling",
  "award_floor",
  "estimated_total_funding",
  "fee_range_lower_value",
  "fee_range_upper_value",
  "revenue_limit",
]);

// Single-character FPDS and DIBBS fields prod sends only as `Y` or `N`.
// A field that also takes another letter stays a string: `cost_or_pricing_data` takes `W`, and `exclusion_status_flag` takes `D`.
const YES_NO_FLAGS = new Set([
  "closed_status",
  "consortia",
  "government_furnished_property",
  "local_area_set_aside",
  "purchase_card_as_payment_method",
  "simplified_procedures_for_certain_commercial_items",
]);
const RESOURCE_YES_NO_FLAGS: Readonly<Record<string, ReadonlySet<string>>> = { "dibbs/rfqs": new Set(["set_aside"]) };

/** The type a field's concept fixes whatever JSON type its value arrives as: a code is a string, whole-number money a `Decimal`, a `Y`/`N` field a boolean. */
export function conceptType(resource: string, name: string): string | undefined {
  if (isCode(name)) return "str";
  if (WHOLE_MONEY.has(name)) return "Decimal";
  if (YES_NO_FLAGS.has(name) || RESOURCE_YES_NO_FLAGS[resource]?.has(name)) return "bool";
  return undefined;
}

// FPDS fields that are `{code, description}` pairs on any award or vehicle record are pairs on every one. Where a record sends one as its bare code (an IDV, a vehicle's competition summary, a contract's vehicle summary, a transaction), the code is read into `code`.
// Look-alikes on other sources (an announcement's or assistance transaction's `action_type`, an opportunity's `set_aside`) are other concepts, outside these routes and paths.
const FPDS_CHOICE_FIELDS = new Set([
  "action_type",
  "award_type",
  "clinger_cohen_act_planning",
  "commercial_item_acquisition_procedures",
  "consolidated_contract",
  "construction_wage_rate_requirements",
  "contingency_humanitarian_or_peacekeeping_operation",
  "contract_bundling",
  "contract_type",
  "cost_accounting_standards_clause",
  "cost_or_pricing_data",
  "domestic_or_foreign_entity",
  "epa_designated_product",
  "evaluated_preference",
  "extent_competed",
  "fair_opportunity_limited_sources",
  "fed_biz_opps",
  "foreign_funding",
  "idv_type",
  "information_technology_commercial_item_category",
  "inherently_governmental_functions",
  "interagency_contracting_authority",
  "labor_standards",
  "materials_supplies_articles_equipment",
  "multiple_or_single_award_idv",
  "naics",
  "other_statutory_authority",
  "other_than_full_and_open_competition",
  "performance_based_service_acquisition",
  "place_of_manufacture",
  "psc",
  "recovered_materials_sustainability",
  "research",
  "sam_exception",
  "set_aside",
  "solicitation_procedures",
  "subcontracting_plan",
  "tradeoff_process",
  "type_of_idc",
  "type_of_ot_agreement",
  "undefinitized_action",
  "vehicle_type",
  "who_can_use",
]);
const AWARD_RESOURCES = new Set([
  "contracts",
  "contracts_transactions",
  "entities_contracts",
  "entities_idvs",
  "entities_otas",
  "entities_otidvs",
  "idvs",
  "idvs_awards",
  "idvs_idvs",
  "idvs_transactions",
  "otas",
  "otidvs",
  "otidvs_awards",
  "vehicles",
  "vehicles_orders",
]);
/** Whether the path holds an FPDS choice field on an award route, which is a `{code, description}` pair however prod sends it. */
export function isFpdsChoice(resource: string, dotted: string): boolean {
  if (!AWARD_RESOURCES.has(resource) || /(^|\.)opportunity\./.test(dotted)) return false;
  return FPDS_CHOICE_FIELDS.has(dotted.slice(dotted.lastIndexOf(".") + 1));
}

function stringKinds(entry: PinnedPath): Set<string> {
  const kind = entry.string_kind;
  return new Set(kind === undefined ? [] : Array.isArray(kind) ? kind : [kind]);
}

const subset = (a: Set<string>, b: readonly string[]): boolean => [...a].every((x) => b.includes(x));

/** The SDK type of the scalar at `dotted` (`[]` dropped) on `resource`, from the JSON types prod sent there. */
export function sdkType(resource: string, dotted: string, entry: PinnedPath): string {
  const name = dotted.slice(dotted.lastIndexOf(".") + 1);
  const types = new Set(entry.types.filter((t) => t !== "null" && t !== "object" && t !== "array"));
  const kinds = stringKinds(entry);
  if (isCode(name)) return "str";
  if (types.has("boolean")) return "bool";
  if (types.has("number")) return "Decimal";
  if (types.has("integer") && types.has("string")) return subset(kinds, ["digits"]) ? "int" : "str";
  if (types.has("integer")) return WHOLE_MONEY.has(name) ? "Decimal" : "int";
  if (YES_NO_FLAGS.has(name) || RESOURCE_YES_NO_FLAGS[resource]?.has(name)) return "bool";
  if (kinds.size && subset(kinds, ["date", "compact_date"])) return "date";
  if (kinds.has("datetime") && subset(kinds, ["date", "datetime"])) return "datetime";
  if (isCount(name) && subset(kinds, ["digits"])) return "int";
  if (isMoney(name) && kinds.size && subset(kinds, ["decimal", "digits"])) return "Decimal";
  return "str";
}

/** A resource's pinned paths by dotted path (`[]` dropped), each with its own entry and, for a list, its items' entry. */
export function pinnedPaths(resource: Record<string, PinnedPath>): Map<string, { self?: PinnedPath; items?: PinnedPath }> {
  const out = new Map<string, { self?: PinnedPath; items?: PinnedPath }>();
  for (const [at, entry] of Object.entries(resource)) {
    const dotted = at.replace(/\[\]/g, "");
    const slot = out.get(dotted) ?? {};
    if (at.endsWith("[]")) slot.items = entry;
    else slot.self = entry;
    out.set(dotted, slot);
  }
  return out;
}

/** What prod sent as the value at a dotted path: a list's items, or the path itself. */
export function valueEntry(slot: { self?: PinnedPath; items?: PinnedPath }): PinnedPath | undefined {
  return slot.self?.types.includes("array") ? slot.items : (slot.self ?? slot.items);
}

/** The entry for a dotted path, or for the `*` path of the data-keyed map it sits in. */
export function lookupPath<T>(paths: Readonly<Record<string, T>>, dotted: string): T | undefined {
  if (dotted in paths) return paths[dotted];
  const segments = dotted.split(".");
  for (const [at, entry] of Object.entries(paths)) {
    if (!at.includes("*")) continue;
    const pattern = at.split(".");
    if (pattern.length === segments.length && pattern.every((seg, i) => seg === "*" || seg === segments[i])) return entry;
  }
  return undefined;
}

function childNames(paths: Map<string, unknown>, dotted: string): Set<string> {
  const prefix = `${dotted}.`;
  return new Set([...paths.keys()].filter((p) => p.startsWith(prefix) && !p.slice(prefix.length).includes(".")).map((p) => p.slice(prefix.length)));
}

export function derive(pinned: PinnedFile): Observed {
  const out: Observed = {};
  for (const [resource, entries] of Object.entries(pinned.resources)) {
    const paths = pinnedPaths(entries);
    const derived: Record<string, ObservedPath> = {};
    for (const [dotted, slot] of paths) {
      const own = slot.self ?? slot.items!;
      const isList = Boolean(slot.self?.types.includes("array"));
      const value = valueEntry(slot);
      const isOptional = own.types.includes("null");
      if (!value || value.types.every((t) => t === "null")) {
        // A list prod only sent empty is still a list; a path only ever null says nothing.
        if (isList) derived[dotted] = { kind: "scalar", is_list: true, is_optional: isOptional };
        continue;
      }
      if (isFpdsChoice(resource, dotted) && !value.types.includes("object")) {
        derived[dotted] = { kind: "code_object", type: "str", bare_code: true, is_list: isList, is_optional: isOptional };
        continue;
      }
      // An object prod sends as JSON text keeps the wire type `string`, marked `json_object`, with its keys typed as inner paths.
      if (value.types.includes("object") || stringKinds(value).has("json_object")) {
        const children = childNames(paths, dotted);
        const kind = children.size === 2 && children.has("code") && children.has("description") ? "code_object" : "object";
        const bare = value.types.some((t) => t !== "object" && t !== "null" && t !== "array");
        // An award's FPDS choice field reads a bare code into `code` wherever it is a pair, so one type serves every route.
        const bareCode = kind === "code_object" && isFpdsChoice(resource, dotted) ? { bare_code: true } : {};
        derived[dotted] = {
          kind,
          ...(bare ? { type: sdkType(resource, dotted, value) } : {}),
          ...bareCode,
          is_list: isList,
          is_optional: isOptional,
        };
        continue;
      }
      derived[dotted] = { kind: "scalar", type: sdkType(resource, dotted, value), is_list: isList, is_optional: isOptional };
    }
    out[resource] = { paths: derived };
  }
  return out;
}

export function readPinned(file = PINNED_PATH): PinnedFile {
  return JSON.parse(fs.readFileSync(file, "utf8")) as PinnedFile;
}

/** JSON with object keys sorted at every depth, so a rerun on the same input writes the same bytes. */
function sortedJson(value: unknown): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((k) => [k, sort((v as Record<string, unknown>)[k])]),
      );
    }
    return v;
  };
  return `${JSON.stringify(sort(value), null, 2)}\n`;
}

function main(): number {
  const argv = process.argv.slice(2);
  const at = argv.indexOf("--pin");
  if (at !== -1) {
    const source = argv[at + 1];
    if (!source) {
      process.stderr.write("usage: npm run observe-shape-types -- [--pin PATH]\n");
      return 2;
    }
    const bytes = fs.readFileSync(path.resolve(source));
    // The repo is public: the pinned copy carries types only, never a value prod sent.
    const withValues = Object.values((JSON.parse(bytes.toString("utf8")) as PinnedFile).resources).some((entries) =>
      Object.values(entries).some((entry) => "examples" in entry),
    );
    if (withValues) {
      process.stderr.write(`${source} carries example values; pin the copy with them stripped\n`);
      return 1;
    }
    fs.writeFileSync(PINNED_PATH, bytes);
    process.stderr.write(`pinned ${path.relative(REPO_ROOT, PINNED_PATH)}\n`);
  }
  const observed = derive(readPinned());
  fs.writeFileSync(OUT_PATH, sortedJson(observed));
  const count = Object.values(observed).reduce((n, r) => n + Object.keys(r.paths).length, 0);
  process.stderr.write(`wrote ${path.relative(REPO_ROOT, OUT_PATH)}: ${count} paths across ${Object.keys(observed).length} resources\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) process.exitCode = main();
