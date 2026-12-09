/**
 * Derive contracts/observed_shape_types.json, the SDK type of every shape path, from contracts/observed_types.json, the JSON types prod sent there.
 *
 * contracts/observed_types.json is the cross-SDK record of prod's JSON types per resource and path (every sampled row, old and new), pinned here without its example values; the other three SDKs derive their type maps from the same file.
 * This script applies one rule set to it, so each concept gets one type however prod sends it:
 *   - a code or identifier (`code`, `*_code`, NAICS, PSC, UEI, `*_number`, `*_identifier`) is `str`, though prod sends some as integers;
 *   - a count, rank, year, or index is `int`, though prod sends some as digit strings;
 *   - money and ratios are `Decimal`, whether prod sends a JSON number or a decimal string;
 *   - a flag is `bool`, from a JSON boolean or a field prod only ever sends as `Y` or `N`;
 *   - a date is `date` (`YYYY-MM-DD` or `YYYYMMDD`), a timestamp `datetime`, with or without a UTC offset;
 *   - an object is `object`, or `code_object` for a `{code, description}` pair, whether prod sends it as an object or as JSON text.
 * The client decodes every form prod sends to that type (src/shapes/factory.ts).
 *
 * Per path it records `kind` (`scalar`, `object`, or `code_object`), the SDK `type` of a scalar (also kept beside `kind: object` where prod sends the field bare on some rows), `is_list`, and `is_optional` (prod sent null there).
 * A path prod sent only as null, or a list prod only sent empty, records no type: the curated schema types it, from tango's model field.
 *
 * Its readers: scripts/generate-shape-overlay.ts (rerun it after this) and tests/unit/models.typed.test.ts, which also reads the pinned file to send each path in every JSON form prod used.
 *
 * Run: npm run observe-shape-types                     # rewrite the type map from the pinned file
 *      npm run observe-shape-types -- --pin PATH       # re-pin from a fresh cross-SDK observed-types.json, then rewrite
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
  is_list: boolean;
  is_optional: boolean;
}

export type Observed = Record<string, { paths: Record<string, ObservedPath> }>;

// Codes and identifiers stay strings: zero padding and letters are part of the value, and prod sends some of these as integers.
// IT Dashboard's two category fields are codes too, though their names don't say so.
const CODE_NAMES = new Set([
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

// Money prod sends as whole JSON numbers: fee ranges are money, and tango stores `revenue_limit` as a decimal.
// Grants' `award_ceiling`, `award_floor`, and `estimated_total_funding` aren't here: tango stores them as integers.
const WHOLE_MONEY = new Set(["fee_range_lower_value", "fee_range_upper_value", "revenue_limit"]);

// Single-character FPDS and DIBBS fields prod sends only as `Y` or `N`.
// A field that also takes another letter stays a string: `cost_or_pricing_data` takes `W`, and `exclusion_status_flag` takes `D`.
const YES_NO_FLAGS = new Set([
  "consortia",
  "government_furnished_property",
  "local_area_set_aside",
  "purchase_card_as_payment_method",
  "simplified_procedures_for_certain_commercial_items",
]);
const RESOURCE_YES_NO_FLAGS: Readonly<Record<string, ReadonlySet<string>>> = { "dibbs/rfqs": new Set(["set_aside"]) };

// Objects prod sends as JSON text, which the pinned file's classifier records as strings: a vehicle's agency offices arrive that way on some rows (`funding_office` on every sampled one).
const JSON_TEXT_OBJECTS = new Set(["vehicles:agency_details.awarding_office", "vehicles:agency_details.funding_office"]);

// Timestamps whose UTC offset has hours only (`2026-12-09T02:31:09.085+00`), every one these paths sent, which the pinned file's classifier counts as text.
const HOUR_OFFSET_TIMESTAMPS = new Set(["opportunities:notice_history.posted_date", "vehicles:opportunity.notice_history.posted_date"]);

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
  if ((kinds.has("datetime") && subset(kinds, ["date", "datetime"])) || HOUR_OFFSET_TIMESTAMPS.has(`${resource}:${dotted}`)) return "datetime";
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
      if (value.types.includes("object") || JSON_TEXT_OBJECTS.has(`${resource}:${dotted}`)) {
        const children = childNames(paths, dotted);
        const kind = children.size === 2 && children.has("code") && children.has("description") ? "code_object" : "object";
        const bare = value.types.some((t) => t !== "object" && t !== "null" && t !== "array");
        derived[dotted] = { kind, ...(bare ? { type: sdkType(resource, dotted, value) } : {}), is_list: isList, is_optional: isOptional };
        continue;
      }
      derived[dotted] = { kind: "scalar", type: sdkType(resource, dotted, value), is_list: isList, is_optional: isOptional };
    }
    out[resource] = { paths: derived };
  }
  return out;
}

/** The cross-SDK observed-types file with its example values dropped: types only, nothing prod sent. */
export function pin(canonical: PinnedFile & { resources: Record<string, Record<string, PinnedPath & { examples?: unknown }>> }): PinnedFile {
  const resources: PinnedFile["resources"] = {};
  for (const [resource, entries] of Object.entries(canonical.resources)) {
    resources[resource] = Object.fromEntries(Object.entries(entries).map(([at, { examples: _examples, ...entry }]) => [at, entry]));
  }
  return { source: canonical.source, generated: canonical.generated, resources };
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
    fs.writeFileSync(PINNED_PATH, sortedJson(pin(JSON.parse(fs.readFileSync(path.resolve(source), "utf8")))));
    process.stderr.write(`pinned ${path.relative(REPO_ROOT, PINNED_PATH)}\n`);
  }
  const observed = derive(readPinned());
  fs.writeFileSync(OUT_PATH, sortedJson(observed));
  const count = Object.values(observed).reduce((n, r) => n + Object.keys(r.paths).length, 0);
  process.stderr.write(`wrote ${path.relative(REPO_ROOT, OUT_PATH)}: ${count} paths across ${Object.keys(observed).length} resources\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) process.exitCode = main();
