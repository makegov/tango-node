/**
 * Model-vs-contract gate: the hand-written model interfaces in `src/models/` (and the shaped records in `src/types.ts`) against the vendored contract's shape trees and the client's schema registry.
 *
 * For every typed resource it walks the contract's `runtime.shape` tree alongside the model interface (read with the TypeScript compiler) and the schema registry entry the client parses that resource with, and reports:
 *
 *
 *   missing_on_model      The contract exposes a key the model interface doesn't declare.
 *   not_in_contract       The model declares a key no contract node it stands for exposes (`@deprecated` keys and UNPUBLISHED_KEYS are exempt).
 *   model_not_registry    The model declares a key the schema registry doesn't parse at that path, so a date or decimal there would come back unparsed.
 *   nested_not_registry   The model types a key with an interface, but the registry parses it as a freeform dict, so the values inside come back as sent.
 *   index_signature       A model interface keeps a `[key: string]` index signature instead of an `extra` field.
 *   no_extra              A model interface has no `extra: Record<string, unknown>` field for unknown keys.
 *   unmapped_model        A model named in MODEL_RESOURCES doesn't exist.
 *
 * Fully local: it reads the vendored contract, the model sources, and the registry. TANGO_CONTRACT_PATH points it at another contract.
 * Exit codes: 0 = clean, 1 = findings, 2 = setup error.
 * Run: npx tsx scripts/model-contract.ts [--json]
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

import { SchemaRegistry } from "../src/shapes/schema.js";
import { MODEL_RESOURCES } from "./model-resources.js";

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), "..");
const VENDORED_CONTRACT_PATH = path.join(REPO_ROOT, "contracts", "filter_shape_contract.json");

export interface ShapeNode {
  fields?: string[] | null;
  expands?: Record<string, ShapeNode> | null;
}

export interface ContractFile {
  resources: Record<string, { runtime?: { shape?: ShapeNode | null } | null }>;
}

// ---------------------------------------------------------------------------
// Model types, read with the TypeScript compiler
// ---------------------------------------------------------------------------

/** What a property's declared type admits, by runtime kind. */
export type Kind = "string" | "number" | "boolean" | "Date" | "null" | "object" | "array" | "record" | "unknown";

export interface PropInfo {
  name: string;
  deprecated: boolean;
  kinds: Set<Kind>;
  /** The interface an object-valued property (or an array's element) is typed as. */
  nested: ModelType | null;
  /** Kinds an array property's elements admit. */
  elementKinds: Set<Kind> | null;
}

export interface ModelType {
  name: string;
  props: Map<string, PropInfo>;
  hasIndexSignature: boolean;
  hasExtra: boolean;
}

export interface ModelTypes {
  get(name: string): ModelType | null;
}

/** Load every model interface from `src/models/index.ts` and `src/types.ts`. */
export function loadModelTypes(root = REPO_ROOT): ModelTypes {
  const files = [path.join(root, "src", "models", "index.ts"), path.join(root, "src", "types.ts")];
  const program = ts.createProgram(files, {
    strict: true,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const declarations = new Map<string, ts.Node>();
  for (const sf of program.getSourceFiles()) {
    if (!sf.fileName.startsWith(path.join(root, "src"))) continue;
    for (const st of sf.statements) {
      if ((ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) && !declarations.has(st.name.text)) {
        declarations.set(st.name.text, st.name);
      }
    }
  }
  const cache = new Map<string, ModelType>();

  const isDate = (t: ts.Type): boolean => t.getSymbol()?.getName() === "Date";

  const describe = (t: ts.Type, name: string): ModelType => {
    const cached = cache.get(name);
    if (cached) return cached;
    const model: ModelType = {
      name,
      props: new Map(),
      hasIndexSignature: checker.getIndexInfosOfType(t).length > 0,
      hasExtra: false,
    };
    cache.set(name, model);
    for (const symbol of checker.getPropertiesOfType(t)) {
      const decl = symbol.valueDeclaration ?? symbol.declarations?.[0];
      if (!decl) continue;
      const propType = checker.getTypeOfSymbolAtLocation(symbol, decl);
      if (symbol.name === "extra") {
        model.hasExtra = true;
        continue;
      }
      const info: PropInfo = {
        name: symbol.name,
        deprecated: ts.getJSDocTags(decl).some((tag) => tag.tagName.text === "deprecated"),
        kinds: new Set(),
        nested: null,
        elementKinds: null,
      };
      classify(propType, info.kinds, info, false);
      model.props.set(symbol.name, info);
    }
    return model;
  };

  const classify = (t: ts.Type, kinds: Set<Kind>, info: PropInfo, inArray: boolean): void => {
    const members = t.isUnion() ? t.types : [t];
    for (const m of members) {
      const flags = m.getFlags();
      if (flags & ts.TypeFlags.Undefined) continue;
      if (flags & ts.TypeFlags.Null) kinds.add("null");
      else if (flags & (ts.TypeFlags.StringLike | ts.TypeFlags.TemplateLiteral)) kinds.add("string");
      else if (flags & ts.TypeFlags.NumberLike) kinds.add("number");
      else if (flags & ts.TypeFlags.BooleanLike) kinds.add("boolean");
      else if (flags & (ts.TypeFlags.Unknown | ts.TypeFlags.Any)) kinds.add("unknown");
      else if (isDate(m)) kinds.add("Date");
      else if (checker.isArrayType(m)) {
        kinds.add("array");
        if (!inArray) {
          info.elementKinds = new Set();
          const [element] = checker.getTypeArguments(m as ts.TypeReference);
          classify(element, info.elementKinds, info, true);
        }
      } else if (flags & ts.TypeFlags.Object) {
        const props = checker.getPropertiesOfType(m);
        if (props.length === 0) {
          kinds.add("record");
          continue;
        }
        kinds.add("object");
        const symbolName = m.aliasSymbol?.getName() ?? m.getSymbol()?.getName() ?? "__object";
        info.nested = describe(m, symbolName);
      }
    }
  };

  return {
    get(name: string): ModelType | null {
      const node = declarations.get(name);
      if (!node) return null;
      return describe(checker.getTypeAtLocation(node), name);
    },
  };
}

// ---------------------------------------------------------------------------
// Diff
// ---------------------------------------------------------------------------

export interface Finding {
  kind: "missing_on_model" | "not_in_contract" | "model_not_registry" | "nested_not_registry" | "index_signature" | "no_extra" | "unmapped_model";
  model: string;
  /** The interface the finding is on, which differs from `model` for a nested type. */
  type: string;
  path: string;
  name?: string;
  resource?: string;
}

/**
 * Keys a model declares that no contract shape tree publishes, each because the API serves it on a route or action the contract doesn't describe.
 * Exempt from not_in_contract only; every other check still applies to them.
 */
export const UNPUBLISHED_KEYS: Readonly<Record<string, { keys: readonly string[]; why: string }>> = {
  FederalRegisterDocument: { keys: ["full_text"], why: "the retrieve action allows it in a shape; the contract publishes the list's shape tree" },
  ProtestDocket: { keys: ["base_case_number"], why: "prod's `dockets(*)` rows carry it, but the contract's dockets tree doesn't list it" },
  AwardTransaction: {
    keys: [
      "approval_date",
      "approved_by",
      "base_and_all_options_value",
      "base_and_exercised_options_value",
      "closed_by",
      "closed_date",
      "closed_status",
      "contingency_humanitarian_or_peacekeeping_operation",
      "created_by",
      "created_date",
      "current_completion_date",
      "domestic_or_foreign_entity",
      "last_date_to_order",
      "last_modified_by",
      "last_modified_date",
      "non_governmental_dollars",
      "purchase_card_as_payment_method",
      "status",
      "total_estimated_order_value",
      "transaction_number",
      "ultimate_completion_date",
      "undefinitized_action",
    ],
    why: "the bare `transactions` field, an IDV's `awards(key,transactions)` included, sends the whole FPDS transaction record; the contract's `transactions` tree lists only the expand's five fields",
  },
  IDV: {
    keys: ["uuid", "title", "order_count", "idv_obligations", "idv_contracts_value"],
    why: "listVehicleAwardees() rows carry them, and the contract publishes no tree for /vehicles/{uuid}/awardees/",
  },
};

const PRIMITIVES = new Set(["str", "int", "float", "bool", "Decimal", "date", "datetime", "dict", "Any", "list"]);

/** The registry schema an object-valued field parses its value with, or `null` for a scalar or freeform field. */
export function nestedSchemaName(registry: SchemaRegistry, model: string, field: string): string | null {
  const fs_ = registry.getSchema(model).fields[field];
  if (!fs_) return null;
  const name = fs_.nestedModel ?? (PRIMITIVES.has(fs_.type) ? null : fs_.type);
  if (!name) return null;
  try {
    registry.getSchema(name);
    return name;
  } catch {
    return null;
  }
}

function contractKeys(node: ShapeNode): string[] {
  return [...(node.fields ?? []).filter((f) => f !== "*"), ...Object.keys(node.expands ?? {})];
}

function isWildcard(node: ShapeNode): boolean {
  return (node.fields ?? []).includes("*");
}

export function collectFindings(contract: ContractFile, types: ModelTypes, registry: SchemaRegistry): Finding[] {
  const findings: Finding[] = [];
  const seen = new Set<string>();
  const push = (f: Finding): void => {
    const key = findingKey(f);
    if (seen.has(key)) return;
    seen.add(key);
    findings.push(f);
  };
  // Keys each interface is exposed under across every contract node it types, for not_in_contract.
  const exposed = new Map<string, { type: ModelType; model: string; path: string; keys: Set<string>; wildcard: boolean }>();

  // Every interface a model reaches carries `extra` and no index signature, whether or not the contract publishes its route.
  const visited = new Set<string>();
  const checkTypes = (model: string, type: ModelType, typePath: string): void => {
    if (visited.has(type.name)) return;
    visited.add(type.name);
    if (type.hasIndexSignature) push({ kind: "index_signature", model, type: type.name, path: typePath });
    if (!type.hasExtra) push({ kind: "no_extra", model, type: type.name, path: typePath });
    for (const [name, prop] of type.props) {
      if (prop.nested) checkTypes(model, prop.nested, typePath === "(root)" ? name : `${typePath}.${name}`);
    }
  };

  // The registry parses every key the model declares, so a declared date or decimal comes back parsed.
  const checkRegistry = (model: string, type: ModelType, schemaName: string, typePath: string, done: Set<string>): void => {
    const key = `${type.name}|${schemaName}`;
    if (done.has(key)) return;
    done.add(key);
    const schema = registry.getSchema(schemaName).fields;
    for (const [name, prop] of type.props) {
      if (!(name in schema) && !prop.deprecated)
        push({ kind: "model_not_registry", model, type: `${type.name} (registry ${schemaName})`, path: typePath, name });
      const child = nestedSchemaName(registry, schemaName, name);
      if (prop.nested && name in schema && !child)
        push({ kind: "nested_not_registry", model, type: `${type.name} (registry ${schemaName})`, path: typePath, name });
      if (prop.nested && child) checkRegistry(model, prop.nested, child, typePath === "(root)" ? name : `${typePath}.${name}`, done);
    }
  };

  const walk = (model: string, resource: string, nodePath: string, node: ShapeNode, type: ModelType, schemaName: string): void => {
    const entry = exposed.get(type.name) ?? { type, model, path: nodePath || "(root)", keys: new Set<string>(), wildcard: false };
    exposed.set(type.name, entry);
    if (isWildcard(node)) entry.wildcard = true;
    for (const key of contractKeys(node)) {
      entry.keys.add(key);
      if (!type.props.has(key)) push({ kind: "missing_on_model", model, type: type.name, path: nodePath || "(root)", name: key, resource });
    }
    for (const [ename, enode] of Object.entries(node.expands ?? {})) {
      const prop = type.props.get(ename);
      const childSchemaName = nestedSchemaName(registry, schemaName, ename);
      if (!prop?.nested || !childSchemaName) continue;
      walk(model, resource, nodePath ? `${nodePath}.${ename}` : ename, enode, prop.nested, childSchemaName);
    }
  };

  const registryDone = new Set<string>();
  for (const { model, registry: registryName, resources } of MODEL_RESOURCES) {
    const type = types.get(model);
    if (!type) {
      push({ kind: "unmapped_model", model, type: model, path: "(root)" });
      continue;
    }
    try {
      registry.getSchema(registryName);
    } catch {
      push({ kind: "unmapped_model", model, type: `registry ${registryName}`, path: "(root)" });
      continue;
    }
    checkTypes(model, type, "(root)");
    checkRegistry(model, type, registryName, "(root)", registryDone);
    for (const resource of resources) {
      const shape = contract.resources[resource]?.runtime?.shape;
      if (!shape) continue;
      walk(model, resource, "", shape, type, registryName);
    }
  }

  for (const { type, model, path: typePath, keys, wildcard } of exposed.values()) {
    if (wildcard) continue;
    const unpublished = new Set(UNPUBLISHED_KEYS[type.name]?.keys ?? []);
    for (const [name, prop] of type.props) {
      if (!keys.has(name) && !prop.deprecated && !unpublished.has(name))
        push({ kind: "not_in_contract", model, type: type.name, path: typePath, name });
    }
  }
  return findings;
}

export function findingKey(f: Finding): string {
  return [f.kind, f.type, f.path, f.name ?? ""].join("|");
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

export function runModelContract(opts: { contractPath?: string; json?: boolean } = {}): number {
  const contractPath =
    opts.contractPath ?? (process.env.TANGO_CONTRACT_PATH ? path.resolve(process.env.TANGO_CONTRACT_PATH) : VENDORED_CONTRACT_PATH);
  if (!fs.existsSync(contractPath)) {
    process.stderr.write(`error: contract not found at ${contractPath}\n`);
    return 2;
  }
  const contract = JSON.parse(fs.readFileSync(contractPath, "utf8")) as ContractFile;
  const findings = collectFindings(contract, loadModelTypes(), new SchemaRegistry());
  if (opts.json) {
    process.stdout.write(JSON.stringify(findings, null, 2) + "\n");
  } else if (findings.length === 0) {
    process.stdout.write(`Every typed model matches its contract shape tree and registry schema (${MODEL_RESOURCES.length} models).\n`);
  } else {
    process.stdout.write(`${findings.length} model/contract mismatches:\n`);
    for (const f of [...findings].sort((a, b) => findingKey(a).localeCompare(findingKey(b)))) {
      process.stdout.write(`  ${f.kind}: ${f.type} at ${f.path}${f.name ? ` -> ${f.name}` : ""}${f.resource ? ` (${f.resource})` : ""}\n`);
    }
  }
  return findings.length === 0 ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  process.exit(runModelContract({ json: process.argv.includes("--json") }));
}
