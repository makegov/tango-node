import { ShapeParser } from "../../src/shapes/parser.js";
import { ModelFactory } from "../../src/shapes/factory.js";

describe("ModelFactory", () => {
  const parser = new ShapeParser();
  const factory = new ModelFactory();

  it("creates shaped Contract objects with nested recipient", () => {
    const spec = parser.parse("key,piid,award_date,total_contract_value,recipient(display_name,uei)");
    const raw = {
      key: "C-1",
      piid: "PIID-1",
      award_date: "2024-01-15",
      total_contract_value: "12345.67",
      recipient: {
        display_name: "Acme Corp",
        uei: "UEI123",
      },
    };

    const shaped = factory.createOne("Contract", spec, raw);

    expect(shaped.key).toBe("C-1");
    expect(shaped.piid).toBe("PIID-1");
    expect(shaped.total_contract_value).toBe("12345.67");
    expect(shaped.award_date).toBeInstanceOf(Date);
    expect(shaped.recipient.display_name).toBe("Acme Corp");
    expect(shaped.recipient.uei).toBe("UEI123");
  });

  it("handles list fields", () => {
    // Use the Entity model which has list fields (naics_codes, psc_codes, etc.)
    const spec = parser.parse("uei,naics_codes,psc_codes");
    const raw = {
      uei: "UEI123",
      naics_codes: ["541511", "541512"],
      psc_codes: ["D302"],
    };

    const shaped = factory.createOne("Entity", spec, raw);
    expect(shaped.uei).toBe("UEI123");
    expect(shaped.naics_codes).toEqual(["541511", "541512"]);
    expect(shaped.psc_codes).toEqual(["D302"]);
  });

  it("reads an aliased field from the key the API returns it under", () => {
    const spec = parser.parse("key::id,award_date::signed,recipient::vendor(display_name)");
    const raw = { id: "C-1", signed: "2024-01-15", vendor: { display_name: "Acme Corp" } };

    const shaped = factory.createOne("Contract", spec, raw);

    expect((shaped.extra as Record<string, unknown>).id).toBe("C-1");
    expect((shaped.extra as Record<string, unknown>).signed).toBeInstanceOf(Date);
    expect((shaped.extra as Record<string, unknown>).vendor).toEqual({ display_name: "Acme Corp" });
  });

  it("parses an object a wildcard expand returns whole, at every depth", () => {
    const spec = parser.parse("uuid,awardees(*)");
    const raw = {
      uuid: "V-1",
      awardees: [{ key: "IDV-1", orders: [{ key: "C-1", award_date: "2024-03-01", obligated: 2500.5 }] }],
    };

    const shaped = factory.createOne("Vehicle", spec, raw);
    const order = (shaped.awardees as Array<{ orders: Array<Record<string, unknown>> }>)[0].orders[0];

    expect(order.award_date).toEqual(new Date("2024-03-01"));
    expect(order.obligated).toBe("2500.5");
  });

  it("returns a freeform list expanded with (*) as sent", () => {
    const spec = parser.parse("uii,cio_evaluation(*)");
    const raw = { uii: "U-1", cio_evaluation: [{ cioRating: 3, ratedDate: "2024-02-01" }] };

    const shaped = factory.createOne("ITDashboardInvestment", spec, raw);

    expect(shaped.cio_evaluation).toEqual([{ cioRating: 3, ratedDate: "2024-02-01" }]);
  });
});

describe("ModelFactory decodes each form prod sends a field in to its one type", () => {
  const parser = new ShapeParser();
  const factory = new ModelFactory();

  it("reads a code sent as an integer as its decimal string", () => {
    const shaped = factory.createOne("Contract", parser.parse("naics_code"), { naics_code: 541511 });
    expect(shaped.naics_code).toBe("541511");
  });

  it("reads a count sent as a digit string as a number", () => {
    const shaped = factory.createOne("Opportunity", parser.parse("notice_history(index)"), { notice_history: [{ index: "3" }] });
    expect((shaped.notice_history as Array<Record<string, unknown>>)[0].index).toBe(3);
  });

  it.each([
    ["Y", true],
    ["n", false],
    ["TRUE", true],
    ["false", false],
  ])("reads the flag %s as %s", (sent, read) => {
    const shaped = factory.createOne("Contract", parser.parse("government_furnished_property"), { government_furnished_property: sent });
    expect(shaped.government_furnished_property).toBe(read);
  });

  it("keeps a flag value that is neither yes nor no as sent", () => {
    const shaped = factory.createOne("Contract", parser.parse("government_furnished_property"), { government_furnished_property: "X" });
    expect(shaped.government_furnished_property).toBe("X");
  });

  it("parses an object sent as JSON text, shaped or not", () => {
    const office = { office_code: "00001", office_name: null, agency_code: null };
    const raw = { agency_details: { awarding_office: JSON.stringify(office) } };
    for (const spec of [parser.parse("agency_details(awarding_office(office_code))"), null]) {
      const shaped = factory.createOne("Vehicle", spec, raw);
      expect((shaped.agency_details as { awarding_office: Record<string, unknown> }).awarding_office.office_code).toBe("00001");
    }
  });

  it("reads a datetime with no offset as UTC", () => {
    const shaped = factory.createOne("SledOpportunityRevision", null, { observed_at: "2026-12-09T10:42:41" });
    expect((shaped.observed_at as Date).toISOString()).toBe("2026-12-09T10:42:41.000Z");
  });
});
