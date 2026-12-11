import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { collectFindings, loadModelTypes, type ContractFile } from "../../scripts/model-contract.js";
import { MODEL_RESOURCES } from "../../scripts/model-resources.js";
import { SchemaRegistry } from "../../src/shapes/schema.js";

const VENDORED = JSON.parse(readFileSync(new URL("../../contracts/filter_shape_contract.json", import.meta.url), "utf8")) as ContractFile;
const types = loadModelTypes();
const registry = new SchemaRegistry();

function withContractsShape(mutate: (shape: { fields: string[]; expands: Record<string, { fields: string[] }> }) => void): ContractFile {
  const contract = structuredClone(VENDORED);
  mutate(contract.resources.contracts.runtime!.shape as never);
  return contract;
}

describe("model-contract gate", () => {
  it("walks every typed model, the resources it maps included", () => {
    expect(MODEL_RESOURCES.length).toBeGreaterThanOrEqual(40);
    expect(MODEL_RESOURCES.map((m) => m.model)).toEqual(expect.arrayContaining(["Contract", "IDV", "ProtestRecord", "Subgrant", "Lcat"]));
    for (const { model } of MODEL_RESOURCES) expect(types.get(model), model).not.toBeNull();
  });

  it("finds nothing against the vendored contract", () => {
    expect(collectFindings(VENDORED, types, registry)).toEqual([]);
  });

  it("flags a key the contract publishes that the model doesn't declare", () => {
    const contract = withContractsShape((shape) => shape.fields.push("brand_new_field"));
    const findings = collectFindings(contract, types, registry);
    expect(findings).toContainEqual(
      expect.objectContaining({ kind: "missing_on_model", type: "Contract", name: "brand_new_field", resource: "contracts" }),
    );
  });

  it("flags a nested key the contract publishes that the nested model doesn't declare", () => {
    const contract = withContractsShape((shape) => shape.expands.recipient.fields.push("brand_new_field"));
    const findings = collectFindings(contract, types, registry);
    expect(findings).toContainEqual(
      expect.objectContaining({ kind: "missing_on_model", type: "EntityBasic", path: "recipient", name: "brand_new_field" }),
    );
  });

  it("flags an object the model types with an interface but the registry parses as a freeform dict", () => {
    const entity = registry.getSchema("Entity");
    const freeform = { ...entity.fields, federal_obligations: { ...entity.fields.federal_obligations, nestedModel: null } };
    const patched = {
      getSchema: (name: string) => (name === "Entity" ? { ...entity, fields: freeform } : registry.getSchema(name)),
    } as SchemaRegistry;
    expect(collectFindings(VENDORED, types, patched)).toContainEqual(
      expect.objectContaining({ kind: "nested_not_registry", model: "Entity", name: "federal_obligations" }),
    );
  });

  it("flags a key the model declares that no contract node publishes", () => {
    const contract = structuredClone(VENDORED);
    for (const resource of [
      "contracts",
      "idvs_awards",
      "vehicles_orders",
      "entities_contracts",
      "agencies_contracts_awarding",
      "agencies_contracts_funding",
    ]) {
      const shape = contract.resources[resource].runtime!.shape!;
      shape.fields = (shape.fields ?? []).filter((f) => f !== "piid");
    }
    const findings = collectFindings(contract, types, registry);
    expect(findings).toContainEqual(expect.objectContaining({ kind: "not_in_contract", type: "Contract", name: "piid" }));
  });
});
