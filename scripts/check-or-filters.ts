/**
 * Check every typed filter option against the canonical list of how the API reads each filter, pinned at contracts/or_filters.json.
 *
 * For each method the conformance check maps to a contract resource (plus the sibling methods below), every typed option is probed through the real client with a fake fetch:
 * - a single value finds the query param the option sends, which is looked up in the pinned list for that resource;
 * - the option's TypeScript type must take a list exactly when the API reads one (`or_pipe`, `comma_list`, or `repeated`; `ordering` is always `comma_list`);
 * - a list sent through it must go out the way the API reads it: joined with `|`, joined with `,`, or as repeated keys, and an option the API reads as one value must refuse a list.
 *
 * An option whose param isn't a contract filter for the resource (such as `exact`) is reported as unmapped, not checked.
 *
 * Usage:
 *   npx tsx scripts/check-or-filters.ts
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

import { TangoClient } from "../src/client.js";
import { TangoValidationError } from "../src/errors.js";
import { RESOURCE_TO_METHOD } from "./check-filter-shape-conformance.js";

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), "..");
const CLIENT_PATH = path.join(REPO_ROOT, "src", "client.ts");
export const OR_FILTERS_PATH = path.join(REPO_ROOT, "contracts", "or_filters.json");
const CONTRACT_PATH = path.join(REPO_ROOT, "contracts", "filter_shape_contract.json");

/** Methods that read the same view as a mapped one; the contract publishes only one route per view. */
export const SIBLING_METHODS: Record<string, string> = {
  listAssistanceGrantSubgrants: "assistance_direct_payments_subgrants",
  listAssistanceLoanSubgrants: "assistance_direct_payments_subgrants",
  listAssistanceOtherSubgrants: "assistance_direct_payments_subgrants",
  listLcats: "entities_lcats",
};

/** Options a method needs before it will send a request at all. */
const REQUIRED_OPTIONS: Record<string, Record<string, unknown>> = {
  listLcats: { uei: "PARENT" },
  listIdvChildIdvs: { key: "PARENT" },
};

/** Options that build a param rather than send one, so the list can't classify them. */
const SUGAR: Record<string, string> = {
  sort: "one `ordering` field, with `order` for its direction; `ordering` takes several",
  order: "the direction of `sort`",
};

/** Paging, shaping, and the untyped `filters` bag: none of them is a filter the pinned list classifies. */
const NOT_FILTERS = new Set(["page", "cursor", "limit", "shape", "flat", "flatLists", "joiner", "filters"]);

export type Encoding = "or_pipe" | "comma_list" | "repeated" | "single";

export interface OrFilters {
  resources: Record<string, { or_pipe: string[]; comma_list: string[]; repeated: string[] }>;
  source: string;
}

interface ContractFile {
  resources: Record<string, { runtime?: { filter_params?: string[] } }>;
}

export interface OptionResult {
  method: string;
  resource: string;
  option: string;
  param: string;
  expected: Encoding;
  typedAsList: boolean;
  sent: Encoding | "error";
}

export interface UnmappedOption {
  method: string;
  option: string;
  reason: string;
}

export interface OrFiltersResult {
  checked: OptionResult[];
  unmapped: UnmappedOption[];
  errors: string[];
}

export function loadOrFilters(file = OR_FILTERS_PATH): OrFilters {
  return JSON.parse(fs.readFileSync(file, "utf8")) as OrFilters;
}

export function expectedEncoding(orFilters: OrFilters, resource: string, param: string): Encoding {
  if (param === "ordering") return "comma_list";
  const entry = orFilters.resources[resource];
  if (!entry) return "single";
  if (entry.or_pipe.includes(param)) return "or_pipe";
  if (entry.comma_list.includes(param)) return "comma_list";
  if (entry.repeated.includes(param)) return "repeated";
  return "single";
}

interface MethodShape {
  positional: number;
  options: Map<string, boolean>;
}

/** Each method's count of arguments before `options`, and each typed option with whether its type takes a list. */
function readMethodShapes(methods: string[]): Map<string, MethodShape> {
  const program = ts.createProgram([CLIENT_PATH], {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    strict: true,
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(CLIENT_PATH);
  if (!source) throw new Error(`cannot read ${CLIENT_PATH}`);
  const wanted = new Set(methods);
  const shapes = new Map<string, MethodShape>();

  const takesList = (type: ts.Type): boolean => {
    const parts = type.isUnion() ? type.types : [type];
    return parts.some((part) => checker.isArrayType(part) || checker.isTupleType(part));
  };

  for (const stmt of source.statements) {
    if (!ts.isClassDeclaration(stmt) || stmt.name?.text !== "TangoClient") continue;
    for (const member of stmt.members) {
      if (!ts.isMethodDeclaration(member) || !ts.isIdentifier(member.name) || !wanted.has(member.name.text)) continue;
      const index = member.parameters.findIndex((p) => ts.isIdentifier(p.name) && p.name.text === "options");
      if (index === -1) {
        shapes.set(member.name.text, { positional: member.parameters.length, options: new Map() });
        continue;
      }
      const param = member.parameters[index];
      const options = new Map<string, boolean>();
      for (const prop of checker.getPropertiesOfType(checker.getTypeAtLocation(param))) {
        if (NOT_FILTERS.has(prop.name)) continue;
        const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(prop, param));
        if (type.flags & ts.TypeFlags.Never) continue;
        options.set(prop.name, takesList(type));
      }
      shapes.set(member.name.text, { positional: index, options });
    }
  }
  return shapes;
}

/** A client whose every request records its URL and answers an empty page. */
function probeClient(): { client: TangoClient; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl = (async (url: string | URL) => {
    urls.push(new URL(String(url)));
    return new Response(JSON.stringify({ count: 0, next: null, previous: null, results: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  return { client: new TangoClient({ apiKey: "k", baseUrl: "http://probe.test", fetchImpl, retries: 0 }), urls };
}

async function send(method: string, positional: number, options: Record<string, unknown>): Promise<URL> {
  const { client, urls } = probeClient();
  const args: unknown[] = [...Array.from({ length: positional }, () => "PARENT"), { ...REQUIRED_OPTIONS[method], ...options }];
  await (client as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args);
  if (urls.length !== 1) throw new Error(`${method} sent ${urls.length} requests`);
  return urls[0];
}

/** How a two-item list went out under `param`, or `single` when the client refused it. */
async function sentEncoding(method: string, positional: number, option: string, param: string): Promise<Encoding | "error"> {
  let url: URL;
  try {
    url = await send(method, positional, { [option]: ["zzone", "zztwo"] });
  } catch (err) {
    return err instanceof TangoValidationError ? "single" : "error";
  }
  const values = url.searchParams.getAll(param);
  if (values.length === 2 && values[0] === "zzone" && values[1] === "zztwo") return "repeated";
  if (values.length === 1 && values[0] === "zzone|zztwo") return "or_pipe";
  if (values.length === 1 && values[0] === "zzone,zztwo") return "comma_list";
  return "error";
}

export async function checkOrFilters(orFilters: OrFilters = loadOrFilters()): Promise<OrFiltersResult> {
  const contract = JSON.parse(fs.readFileSync(CONTRACT_PATH, "utf8")) as ContractFile;
  const targets: Array<[string, string]> = [
    ...Object.entries(RESOURCE_TO_METHOD).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string" && entry[0] in contract.resources,
    ),
    ...Object.entries(SIBLING_METHODS).map(([method, resource]): [string, string] => [resource, method]),
  ];
  const shapes = readMethodShapes(targets.map(([, method]) => method));
  const result: OrFiltersResult = { checked: [], unmapped: [], errors: [] };

  for (const [resource, method] of targets) {
    const shape = shapes.get(method);
    if (!shape) {
      result.errors.push(`${method}: not found on TangoClient`);
      continue;
    }
    const filterParams = new Set(contract.resources[resource].runtime?.filter_params ?? []);
    for (const [option, typedAsList] of shape.options) {
      if (option in SUGAR) {
        result.unmapped.push({ method, option, reason: SUGAR[option] });
        continue;
      }
      let url: URL;
      try {
        url = await send(method, shape.positional, { [option]: "zzprobe" });
      } catch (err) {
        result.unmapped.push({ method, option, reason: `a single value throws: ${(err as Error).message}` });
        continue;
      }
      const params = [...url.searchParams.entries()].filter(([, value]) => value.includes("zzprobe")).map(([key]) => key);
      if (params.length !== 1) {
        result.unmapped.push({ method, option, reason: params.length ? `sent as ${params.join(", ")}` : "sends no query param" });
        continue;
      }
      const param = params[0];
      if (param !== "ordering" && !filterParams.has(param)) {
        result.unmapped.push({ method, option, reason: `sends \`${param}\`, which is not a ${resource} filter in the contract` });
        continue;
      }
      const expected = expectedEncoding(orFilters, resource, param);
      const sent = await sentEncoding(method, shape.positional, option, param);
      result.checked.push({ method, resource, option, param, expected, typedAsList, sent });

      const label = `${method}({ ${option} }) → ${resource}.${param}`;
      if (expected === "single" && typedAsList) result.errors.push(`${label}: the API reads one value, but the option's type takes a list`);
      if (expected !== "single" && !typedAsList)
        result.errors.push(`${label}: the API reads a list (${expected}), but the option's type takes one value`);
      if (sent !== expected) result.errors.push(`${label}: a list goes out as ${sent}, but the API reads ${expected}`);
    }
  }
  return result;
}

async function main(): Promise<number> {
  const orFilters = loadOrFilters();
  const result = await checkOrFilters(orFilters);
  const lists = result.checked.filter((r) => r.expected !== "single").length;
  process.stdout.write(
    `Checked ${result.checked.length} typed filter options against contracts/or_filters.json (${orFilters.source}): ${lists} take a list, ${result.checked.length - lists} one value.\n`,
  );
  for (const u of result.unmapped) process.stdout.write(`unmapped: ${u.method}({ ${u.option} }): ${u.reason}\n`);
  for (const e of result.errors) process.stdout.write(`ERROR ${e}\n`);
  return result.errors.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  // `exitCode` rather than `process.exit()`, which can cut off output still buffered for a pipe.
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stderr.write(`or-filters check failed: ${(err as Error).stack ?? err}\n`);
      process.exitCode = 2;
    },
  );
}
