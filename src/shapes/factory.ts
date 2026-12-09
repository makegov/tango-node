import { ModelInstantiationError } from "../errors.js";
import { parseDate, parseDateTime } from "../utils/dates.js";
import { isRecord } from "../utils/guards.js";
import { parseDecimal } from "../utils/number.js";
import type { ShapeSpec } from "./types.js";
import type { FieldSchema } from "./schemaTypes.js";
import type { GeneratedField, GeneratedModel } from "./generator.js";
import { TypeGenerator } from "./generator.js";
import { modelTypeFor, withExtra } from "./modelKeys.js";
import { SchemaRegistry } from "./schema.js";

type AnyRecord = Record<string, unknown>;

const PRIMITIVE_TYPES = new Set(["str", "int", "float", "bool", "Decimal", "date", "datetime", "dict", "Any", "list"]);

function parseScalar(type: string, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  switch (type) {
    case "date":
      return parseDate(value);
    case "datetime":
      return parseDateTime(value);
    case "Decimal":
      return parseDecimal(value);
    default:
      return value;
  }
}

export interface ModelFactoryOptions {
  typeGenerator?: TypeGenerator;
  /** The schemas a response without a shape is parsed against; defaults to a fresh registry, shared with the default `typeGenerator`. */
  schemaRegistry?: SchemaRegistry;
}

/**
 * Model factory for creating shaped instances from API responses.
 *
 * This is the Node/TS analogue of tango.shapes.factory.ModelFactory.
 * Instead of creating dynamic dataclass instances, it returns plain
 * JavaScript objects with the correct structure and basic type parsing.
 */
export class ModelFactory {
  private readonly typeGenerator: TypeGenerator;
  private readonly schemaRegistry: SchemaRegistry;

  constructor(options: ModelFactoryOptions = {}) {
    this.schemaRegistry = options.schemaRegistry ?? new SchemaRegistry();
    this.typeGenerator = options.typeGenerator ?? new TypeGenerator({ schemaRegistry: this.schemaRegistry });
  }

  /**
   * Create a list of objects from a list response, parsed through `shapeSpec`, or against the model's whole schema when the request sent no shape.
   * Keys the model's interface doesn't declare go in each object's `extra`.
   */
  createList(baseModelName: string, shapeSpec: ShapeSpec | null, rawItems: unknown[]): AnyRecord[] {
    const descriptor = shapeSpec ? this.typeGenerator.generateModelDescriptor(baseModelName, shapeSpec) : null;
    return rawItems.map((item, index) =>
      this.placeExtra(
        baseModelName,
        descriptor ? this.createOneFromDescriptor(descriptor, item, `index ${index}`) : this.createUnshaped(baseModelName, item, `index ${index}`),
      ),
    );
  }

  /**
   * Create a single object from a detail response, parsed through `shapeSpec`, or against the model's whole schema when the request sent no shape.
   */
  createOne(baseModelName: string, shapeSpec: ShapeSpec | null, rawItem: unknown): AnyRecord {
    if (!shapeSpec) return this.placeExtra(baseModelName, this.createUnshaped(baseModelName, rawItem, "root"));
    const descriptor = this.typeGenerator.generateModelDescriptor(baseModelName, shapeSpec);
    return this.placeExtra(baseModelName, this.createOneFromDescriptor(descriptor, rawItem, "root"));
  }

  // The model interface's declared keys stay on the object and every other key, an alias included, moves into `extra`, at every level.
  private placeExtra(baseModelName: string, parsed: AnyRecord): AnyRecord {
    const typeName = modelTypeFor(baseModelName);
    return typeName ? withExtra(parsed, typeName) : parsed;
  }

  /** The registered schema a field's value parses with, or `null` for a scalar or freeform field. */
  private nestedSchemaName(fieldSchema: FieldSchema): string | null {
    const name = fieldSchema.nestedModel || (PRIMITIVE_TYPES.has(fieldSchema.type) ? null : fieldSchema.type);
    if (!name) return null;
    try {
      this.schemaRegistry.getSchema(name);
      return name;
    } catch {
      return null;
    }
  }

  // Without a shape, every key the API sent is kept, and each one the schema knows is parsed by its type.
  private createUnshaped(modelName: string, raw: unknown, context: string): AnyRecord {
    if (!isRecord(raw)) {
      throw new ModelInstantiationError(`Expected object for model "${modelName}" at ${context}, got ${typeof raw}`);
    }
    const schema = this.schemaRegistry.getSchema(modelName).fields;
    const result: AnyRecord = {};
    for (const [key, value] of Object.entries(raw)) {
      const fieldSchema = schema[key];
      result[key] = fieldSchema ? this.parseUnshapedField(fieldSchema, value, `${context}.${key}`) : value;
    }
    return result;
  }

  private parseUnshapedField(fieldSchema: FieldSchema, value: unknown, context: string): unknown {
    const nested = this.nestedSchemaName(fieldSchema);
    // No shape asked for this field's expand, so a value that isn't the object the schema expects (a bare code, say) is kept as sent.
    if (fieldSchema.isList) {
      if (!Array.isArray(value)) return [];
      return (value as unknown[]).map((item, index) => {
        if (!nested) return parseScalar(fieldSchema.type, item);
        return isRecord(item) ? this.createUnshaped(nested, item, `${context}[${index}]`) : item;
      });
    }
    if (!nested) return parseScalar(fieldSchema.type, value);
    if (value === null || value === undefined) return null;
    return isRecord(value) ? this.createUnshaped(nested, value, context) : value;
  }

  private createOneFromDescriptor(model: GeneratedModel, raw: unknown, context: string): AnyRecord {
    if (raw === null || raw === undefined || typeof raw !== "object" || Array.isArray(raw)) {
      throw new ModelInstantiationError(`Expected object for model "${model.modelName}" at ${context}, got ${typeof raw}`);
    }

    const src = raw as AnyRecord;
    const result: AnyRecord = {};
    const consumed = new Set<string>();

    for (const field of model.fields) {
      const { field: fieldSchema, alias } = field;
      // The API returns an aliased field (`name::alias`) under its alias.
      const sourceKey = alias in src ? alias : fieldSchema.name;

      // A field the shape named but the payload lacks is skipped, as the Python factory does for partial payloads.
      if (!(sourceKey in src)) continue;

      consumed.add(sourceKey);
      result[alias] = this.parseFieldValue(field, src[sourceKey], `${context}.${sourceKey}`);
    }

    // A key the shape didn't name, such as one the API adds or sends whatever the shape, is kept and parsed as it would be without a shape.
    const schema = this.schemaRegistry.getSchema(model.modelName).fields;
    for (const [key, value] of Object.entries(src)) {
      if (consumed.has(key)) continue;
      const fieldSchema = schema[key];
      result[key] = fieldSchema ? this.parseUnshapedField(fieldSchema, value, `${context}.${key}`) : value;
    }

    return result;
  }

  private parseFieldValue(field: GeneratedField, rawValue: unknown, context: string): unknown {
    const { field: fieldSchema, nestedModel } = field;

    // Nested model: recurse
    if (nestedModel) {
      if (fieldSchema.isList) {
        if (!Array.isArray(rawValue)) {
          return [];
        }
        return (rawValue as unknown[]).map((item, index) => this.createOneFromDescriptor(nestedModel, item, `${context}[${index}]`));
      }

      if (rawValue === null || rawValue === undefined) {
        return null;
      }

      if (typeof rawValue !== "object" || Array.isArray(rawValue)) {
        throw new ModelInstantiationError(`Expected object for nested field "${fieldSchema.name}" at ${context}`);
      }

      return this.createOneFromDescriptor(nestedModel, rawValue, context);
    }

    // Non-nested field
    if (fieldSchema.isList) {
      if (!Array.isArray(rawValue)) {
        return [];
      }
      return (rawValue as unknown[]).map((item) => parseScalar(fieldSchema.type, item));
    }

    return parseScalar(fieldSchema.type, rawValue);
  }
}
