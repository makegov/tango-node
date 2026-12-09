/**
 * Update contracts/observed_shape_types.json from recorded API responses: the JSON type each shape path arrives as.
 *
 * Port of the `--from-samples` mode of tango-python's scripts/probe_shape_types.py, which derives the file from live responses; this one reads recordings and makes no request.
 * A recording is `<resource>__list_*.json` (a page) or `<resource>__detail_*.json` (one record), the resource's `/` written as `-`.
 * Each path the recordings show replaces its observation. A path they don't show keeps the earlier one, unless that says `int` or `Decimal`: the probe that wrote the file before read digit strings as numbers, so those two can't be trusted and are dropped, and readers fall back to the registry's type there.
 *
 * Per path it records whether the value is a list, a `{code, description}` object, a nested object, or a scalar, and for a scalar the type it decodes to: `int`, `Decimal` for a number written with a fraction (`1234.0` included), `bool`, `date` or `datetime` for an ISO string, else `str` (a digit string like `"057"` is a code, not a number). Telling `1234.0` from `1234` needs Node 21 or later.
 * A path that arrives as two types fails the run unless one type holds both (an int beside floats is `Decimal`, a date beside datetimes is `datetime`).
 *
 * Unlike tango-python's prober it also walks freeform objects, so a dict-valued field's keys are recorded with their types.
 * Its readers: scripts/generate-shape-overlay.ts (rerun it after this) and tests/unit/models.typed.test.ts, whose fixtures take these types and structures.
 *
 * Run: npx tsx scripts/observe-shape-types.ts --from-samples path/to/recordings
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), "..");
const CONTRACT_PATH = path.join(REPO_ROOT, "contracts", "filter_shape_contract.json");
const OUT_PATH = path.join(REPO_ROOT, "contracts", "observed_shape_types.json");

interface ShapeNode {
  fields?: string[] | null;
  expands?: Record<string, ShapeNode> | null;
}

export interface ObservedPath {
  kind: "scalar" | "object" | "code_object";
  type?: string;
  is_list?: boolean;
  is_optional?: boolean;
}

export type Observed = Record<string, { paths: Record<string, ObservedPath> }>;

/** A JSON number written with a fraction or exponent (`1234.0`), which `JSON.parse` alone can't tell from an integer. */
class JsonFloat {
  constructor(readonly value: number) {}
}

/** Parse JSON keeping whether each number was written as a float, from the reviver's source text (Node 21 and later). */
function parseJson(text: string): unknown {
  return JSON.parse(text, (_key, value, context?: { source?: string }) => {
    if (typeof value !== "number") return value;
    if (context?.source === undefined) throw new Error("this script needs JSON.parse source text access: run it on Node 21 or later");
    return /[.eE]/.test(context.source) ? new JsonFloat(value) : value;
  });
}

interface Seen {
  kinds: Set<string>;
  list: boolean;
  nonnull: boolean;
  dictKeys: Set<string>;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;
// ISO 8601's basic form; the API sends a few dates as `19980701`.
const BASIC_DATE = /^\d{8}$/;

function isBasicDate(value: string): boolean {
  const [y, m, d] = [Number(value.slice(0, 4)), Number(value.slice(4, 6)), Number(value.slice(6, 8))];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function scalarKind(value: unknown): string | null {
  if (typeof value === "boolean") return "bool";
  if (value instanceof JsonFloat) return "Decimal";
  if (typeof value === "number") return "int";
  if (typeof value === "string") {
    if (DATE.test(value) || (BASIC_DATE.test(value) && isBasicDate(value))) return "date";
    if (DATETIME.test(value)) return "datetime";
    return "str";
  }
  return null;
}

function observe(value: unknown, node: ShapeNode | undefined, at: string, seen: Map<string, Seen>): void {
  let rec = seen.get(at);
  if (!rec) {
    rec = { kinds: new Set(), list: false, nonnull: false, dictKeys: new Set() };
    seen.set(at, rec);
  }
  if (value === null || value === undefined) return;
  rec.nonnull = true;
  if (value instanceof JsonFloat) {
    rec.kinds.add("Decimal");
    return;
  }
  if (Array.isArray(value)) {
    rec.list = true;
    for (const item of value) observe(item, node, at, seen);
    return;
  }
  if (typeof value === "object") {
    for (const key of Object.keys(value)) rec.dictKeys.add(key);
    // A freeform object (a `*` expand or a dict-valued field) is walked too, so a fixture can rebuild the structure it arrives in; the overlay generator reads only the contract's paths, so these mint no schema.
    const expands = node?.expands ?? {};
    for (const [key, child] of Object.entries(value)) {
      if (!key.includes(".")) observe(child, expands[key] ?? {}, at ? `${at}.${key}` : key, seen);
    }
    return;
  }
  const kind = scalarKind(value);
  if (kind) rec.kinds.add(kind);
}

// Kinds that can share a path and the type that holds them all: an integral amount arrives as an int beside floats, a date-only value beside datetimes.
const COMPATIBLE: Record<string, string> = { "Decimal,int": "Decimal", "date,datetime": "datetime" };

function scalarType(at: string, kinds: Set<string>): string {
  if (kinds.size <= 1) return [...kinds][0] ?? "str";
  const joined = COMPATIBLE[[...kinds].sort().join(",")];
  if (!joined) throw new Error(`${at} arrives as ${[...kinds].sort().join(" and ")}; type it by hand`);
  return joined;
}

function derive(at: string, rec: Seen): ObservedPath {
  if (rec.dictKeys.size === 2 && rec.dictKeys.has("code") && rec.dictKeys.has("description")) return { kind: "code_object", is_list: rec.list };
  // Only empty lists came back: the path is a list, but nothing says of what.
  if (rec.list && rec.dictKeys.size === 0 && rec.kinds.size === 0) return { kind: "scalar", is_list: true, is_optional: true };
  // An object on some rows and a scalar on others keeps the scalar's type beside `kind: "object"`.
  if (rec.dictKeys.size > 0) {
    const scalar = rec.kinds.size ? { type: scalarType(at, rec.kinds) } : {};
    return { kind: "object", ...scalar, is_list: rec.list, is_optional: !rec.nonnull };
  }
  return { kind: "scalar", type: scalarType(at, rec.kinds), is_list: rec.list, is_optional: true };
}

/** The rows the recordings hold for `resource`, skipping error bodies, which carry none of a record's keys. */
function recordedRows(samples: string, resource: string): unknown[] {
  const prefix = `${resource.replace(/\//g, "-")}__`;
  const rows: unknown[] = [];
  for (const file of fs.readdirSync(samples).sort()) {
    if (!file.startsWith(prefix) || !file.endsWith(".json")) continue;
    const variant = file.slice(prefix.length, -".json".length);
    const data = parseJson(fs.readFileSync(path.join(samples, file), "utf8"));
    if (typeof data !== "object" || data === null || Array.isArray(data)) continue;
    const record = data as Record<string, unknown>;
    if (variant.startsWith("list") && Array.isArray(record.results)) rows.push(...record.results);
    else if (variant.startsWith("detail") && !Object.keys(record).every((k) => ["detail", "error", "code", "issues"].includes(k))) rows.push(record);
  }
  return rows;
}

/** The earlier observations that still stand: every one except a scalar typed `int` or `Decimal`. */
function trusted(base: Observed): Observed {
  const out: Observed = {};
  for (const [resource, entry] of Object.entries(base)) {
    const paths = Object.entries(entry.paths).filter(([, seen]) => !(seen.kind === "scalar" && (seen.type === "int" || seen.type === "Decimal")));
    out[resource] = { paths: Object.fromEntries(paths) };
  }
  return out;
}

export function fromSamples(
  samples: string,
  contract: { resources: Record<string, { runtime?: { shape?: ShapeNode | null } | null }> },
  base: Observed,
): Observed {
  const out = trusted(base);
  for (const [resource, entry] of Object.entries(contract.resources)) {
    const tree = entry.runtime?.shape;
    const rows = tree ? recordedRows(samples, resource) : [];
    if (!tree || rows.length === 0) continue;
    const seen = new Map<string, Seen>();
    for (const row of rows) observe(row, tree, "", seen);
    const paths: Record<string, ObservedPath> = {};
    for (const [at, rec] of seen) {
      // A path seen only as null says nothing.
      if (at && (rec.kinds.size || rec.dictKeys.size || rec.list)) paths[at] = derive(`${resource}:${at}`, rec);
    }
    out[resource] = { paths: { ...(out[resource]?.paths ?? {}), ...paths } };
    process.stderr.write(`${resource.padEnd(38)} rows=${String(rows.length).padStart(4)} paths=${Object.keys(paths).length}\n`);
  }
  return out;
}

/** JSON with object keys sorted at every depth, so a rerun on the same recordings writes the same bytes. */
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
  const at = argv.indexOf("--from-samples");
  const samples = at === -1 ? undefined : argv[at + 1];
  if (!samples) {
    process.stderr.write("usage: npx tsx scripts/observe-shape-types.ts --from-samples DIR\n");
    return 2;
  }
  const contract = JSON.parse(fs.readFileSync(CONTRACT_PATH, "utf8"));
  const base = fs.existsSync(OUT_PATH) ? (JSON.parse(fs.readFileSync(OUT_PATH, "utf8")) as Observed) : {};
  fs.writeFileSync(OUT_PATH, sortedJson(fromSamples(path.resolve(samples), contract, base)));
  process.stderr.write(`wrote ${path.relative(REPO_ROOT, OUT_PATH)}\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) process.exitCode = main();
