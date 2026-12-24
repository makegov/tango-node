import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import * as prettier from "prettier";
import { describe, it, expect } from "vitest";

import type { Contract, ShapeNode } from "../../scripts/check-shape-coverage.js";
import { buildOverlay, contractType, emit, type ObservedFile } from "../../scripts/generate-shape-overlay.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const TYPED = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "typed-contract.json"), "utf8")) as Contract;

function typed(): Contract {
  return structuredClone(TYPED);
}

function shape(contract: Contract, resource: string): ShapeNode {
  return contract.resources![resource].runtime!.shape!;
}

function stripTypes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripTypes);
  if (value && typeof value === "object") {
    const isNode = "fields" in value;
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => !(isNode && ["field_types", "many", "nullable"].includes(k)))
        .map(([k, v]) => [k, stripTypes(v)]),
    );
  }
  return value;
}

const NO_OBSERVATIONS: ObservedFile = {};

describe("generate-shape-overlay with contract field types", () => {
  it("a published type wins over the name heuristic", () => {
    const { overlay, nestedSchemas } = buildOverlay(typed(), NO_OBSERVATIONS);
    expect(overlay.EbuyRequest.contains_cui.type).toBe("bool");
    expect(nestedSchemas.Details.delivery_days.type).toBe("int");
    expect(nestedSchemas.Details.clause_codes).toMatchObject({ type: "str", isList: true });

    const untyped = buildOverlay(stripTypes(typed()) as Contract, NO_OBSERVATIONS);
    expect(untyped.overlay.EbuyRequest.contains_cui.type).toBe("str");
    expect(untyped.nestedSchemas.Details.delivery_days.type).toBe("str");
  });

  it("an unknown type falls back to prod's observation, then the name heuristic", () => {
    const contract = typed();
    const details = shape(contract, "dibbs/rfqs").expands!.details;
    details.field_types!.delivery_days = { type: "unknown" };
    details.field_types!.has_drawings = { type: "unknown" };
    const observed: ObservedFile = {
      "dibbs/rfqs": { paths: { "details.delivery_days": { kind: "scalar", type: "Decimal", is_list: false, is_optional: true } } },
    };
    const { nestedSchemas } = buildOverlay(contract, observed);
    expect(nestedSchemas.Details.delivery_days.type).toBe("Decimal");
    expect(nestedSchemas.Details.has_drawings.type).toBe("bool");
  });

  it("many: true makes an expand a list", () => {
    const { overlay } = buildOverlay(typed(), NO_OBSERVATIONS);
    for (const name of ["approved_sources", "procurement_history", "reference_drawings"]) {
      expect(overlay.DibbsRfq[name]).toMatchObject({ isList: true, nested: expect.any(String) });
    }
    expect(overlay.DibbsRfq.details.isList).toBe(false);
  });

  it("many: null falls back to prod's observation", () => {
    const contract = typed();
    shape(contract, "dibbs/rfqs").expands!.approved_sources.many = null;
    expect(buildOverlay(contract, NO_OBSERVATIONS).overlay.DibbsRfq.approved_sources.isList).toBe(false);

    const observed: ObservedFile = { "dibbs/rfqs": { paths: { approved_sources: { kind: "object", is_list: true, is_optional: false } } } };
    expect(buildOverlay(contract, observed).overlay.DibbsRfq.approved_sources.isList).toBe(true);
  });

  it("an object prod sent and the SDK's code rule outrank the published type", () => {
    const contract = typed();
    const history = shape(contract, "dibbs/rfqs").expands!.procurement_history;
    history.field_types!.cage_code = { type: "integer" };
    history.field_types!.contract_number = { type: "string" };
    const observed: ObservedFile = {
      "dibbs/rfqs": { paths: { "procurement_history.contract_number": { kind: "object", is_list: false, is_optional: true } } },
    };
    const { nestedSchemas } = buildOverlay(contract, observed);
    expect(nestedSchemas.ProcurementHistory.cage_code.type).toBe("str");
    expect(nestedSchemas.ProcurementHistory.contract_number.type).toBe("dict");
  });

  it("a published string keeps the richer type prod's strings decode to", () => {
    const contract = typed();
    shape(contract, "dibbs/rfqs").expands!.procurement_history.field_types!.award_date = { type: "string" };
    const observed: ObservedFile = {
      "dibbs/rfqs": { paths: { "procurement_history.award_date": { kind: "scalar", type: "date", is_list: false, is_optional: false } } },
    };
    expect(buildOverlay(contract, observed).nestedSchemas.ProcurementHistory.award_date.type).toBe("date");
    expect(buildOverlay(contract, NO_OBSERVATIONS).nestedSchemas.ProcurementHistory.award_date.type).toBe("str");
  });

  it("a later route that leaves a shared model's field unknown keeps the type an earlier route published", () => {
    const contains = shape(typed(), "ebuy/requests").field_types!.contains_cui;
    const contract = {
      resources: {
        "assistance/grants": { runtime: { shape: { fields: ["contains_cui"], field_types: { contains_cui: contains } } } },
        "assistance/loans": { runtime: { shape: { fields: ["contains_cui"], field_types: { contains_cui: { type: "unknown" } } } } },
      },
    } as Contract;
    expect(buildOverlay(contract, NO_OBSERVATIONS).overlay.AssistanceAward.contains_cui.type).toBe("bool");
  });

  it("maps the contract vocabulary to SDK types", () => {
    expect(contractType({ type: "number" })).toEqual(["Decimal", false]);
    expect(contractType({ type: "uuid" })).toEqual(["str", false]);
    expect(contractType({ type: "array", items: "object" })).toEqual(["dict", true]);
    expect(contractType({ type: "array", items: "unknown" })).toEqual([null, true]);
    expect(contractType({ type: "json" })).toBeNull();
    expect(contractType({ type: "unknown" })).toBeNull();
    expect(contractType(undefined)).toBeNull();
  });

  it("a contract without field types regenerates the committed overlay byte for byte", async () => {
    const outPath = path.join(REPO_ROOT, "src", "shapes", "generatedOverlay.ts");
    const contract = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "contracts", "filter_shape_contract.json"), "utf8")) as Contract;
    const observed = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "contracts", "observed_shape_types.json"), "utf8")) as ObservedFile;
    expect(JSON.stringify(contract)).not.toContain('"field_types"');
    const options = await prettier.resolveConfig(outPath);
    const rendered = await prettier.format(emit(buildOverlay(contract, observed)), { ...options, filepath: outPath });
    expect(rendered).toBe(fs.readFileSync(outPath, "utf8"));
  });
});
