import { isRecord } from "../utils/guards.js";
import { MODEL_KEYS, REGISTRY_MODEL_TYPES } from "./generatedModelKeys.js";

/** One model interface's declared keys, and the interface each object-valued key holds. */
export interface ModelKeyTable {
  keys: readonly string[];
  nested: Readonly<Record<string, string>>;
}

type AnyRecord = Record<string, unknown>;

const keySets = new Map<string, ReadonlySet<string>>();

function declaredKeys(typeName: string, table: ModelKeyTable): ReadonlySet<string> {
  let keys = keySets.get(typeName);
  if (!keys) {
    keys = new Set(table.keys);
    keySets.set(typeName, keys);
  }
  return keys;
}

function placeOne(value: unknown, typeName: string): unknown {
  return isRecord(value) && !(value instanceof Date) ? withExtra(value, typeName) : value;
}

function placeValue(value: unknown, typeName: string): unknown {
  return Array.isArray(value) ? (value as unknown[]).map((item) => placeOne(item, typeName)) : placeOne(value, typeName);
}

/**
 * Keep the keys `typeName` declares on the object and move every other key into its `extra`, recursing into the interfaces its object-valued keys hold.
 * A type the table doesn't know comes back unchanged.
 */
export function withExtra(row: AnyRecord, typeName: string): AnyRecord {
  const table = MODEL_KEYS[typeName];
  if (!table) return row;
  const keys = declaredKeys(typeName, table);
  const result: AnyRecord = {};
  const extra: AnyRecord = {};
  for (const [key, value] of Object.entries(row)) {
    if (!keys.has(key)) {
      extra[key] = value;
      continue;
    }
    const nested = table.nested[key];
    result[key] = nested ? placeValue(value, nested) : value;
  }
  result.extra = extra;
  return result;
}

/** The model interface a registry schema's rows are typed as, or `null` for a schema no model types. */
export function modelTypeFor(registryModel: string): string | null {
  return REGISTRY_MODEL_TYPES[registryModel] ?? null;
}
