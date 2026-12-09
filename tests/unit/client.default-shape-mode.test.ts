import { TangoClient } from "../../src/client.js";
import { ShapeConfig } from "../../src/config.js";
import { TangoValidationError } from "../../src/errors.js";
import type { DefaultShapeMode } from "../../src/types.js";

const CONTRACT = {
  key: "CONT_AWD_1",
  piid: "W91QUZ",
  award_date: "2026-01-02",
  recipient: { display_name: "Acme", uei: "ABCDEF123456" },
  description: "Base ops",
  total_contract_value: 1000,
  obligated: 750,
  naics_code: "541512",
};

function makeClient(
  defaultShapeMode?: DefaultShapeMode,
  body: unknown = { count: 1, next: null, previous: null, results: [CONTRACT] },
): { client: TangoClient; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl = (async (url: string | URL) => {
    urls.push(new URL(String(url)));
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify(body);
      },
    };
  }) as unknown as typeof fetch;
  const client = new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0, defaultShapeMode });
  return { client, urls };
}

type Call = (c: TangoClient, options: { shape?: string }) => Promise<unknown>;

const ROUTES: Array<[string, Call, string, string]> = [
  ["listContracts", (c, o) => c.listContracts(o), ShapeConfig.CONTRACTS_MINIMAL, "key,piid"],
  ["getContract", (c, o) => c.getContract("K1", o), ShapeConfig.CONTRACTS_MINIMAL, "key,piid"],
  ["listExclusions", (c, o) => c.listExclusions(o), ShapeConfig.EXCLUSIONS_MINIMAL, "exclusion_key,uei"],
  ["getEntity", (c, o) => c.getEntity("UEI1", o), ShapeConfig.ENTITIES_COMPREHENSIVE, "uei,legal_business_name"],
  ["listSubawards", (c, o) => c.listSubawards(o), ShapeConfig.SUBAWARDS_MINIMAL, "award_key"],
  ["listOtas", (c, o) => c.listOtas(o), ShapeConfig.OTAS_MINIMAL, "key,piid"],
  ["getOta", (c, o) => c.getOta("OTA1", o), ShapeConfig.OTAS_MINIMAL, "key,piid"],
  ["listAssistanceGrants", (c, o) => c.listAssistanceGrants(o), ShapeConfig.ASSISTANCE_AWARDS_MINIMAL, "key,fain"],
];

const MODES: Array<DefaultShapeMode | undefined> = [undefined, "minimal", "api_default"];

type FlatCall = (c: TangoClient, options: { shape?: string; flat?: boolean; flatLists?: boolean; joiner?: string }) => Promise<unknown>;

const FLAT_ROUTES: Array<[string, FlatCall]> = [
  ["listContracts", (c, o) => c.listContracts(o)],
  ["getContract", (c, o) => c.getContract("K1", o)],
  ["listExclusions", (c, o) => c.listExclusions(o)],
  ["getEntity", (c, o) => c.getEntity("UEI1", o)],
  ["listAssistanceGrants", (c, o) => c.listAssistanceGrants(o)],
];

const UNSHAPED: Array<[string, DefaultShapeMode | undefined, { shape?: string }]> = [
  ['shape: ""', undefined, { shape: "" }],
  ["api_default mode", "api_default", {}],
];

describe("defaultShapeMode", () => {
  it.each(ROUTES)("%s sends its ShapeConfig preset when the mode is not set", async (_name, call, preset) => {
    const { client, urls } = makeClient();
    await call(client, {});
    expect(urls[0].searchParams.get("shape")).toBe(preset);
  });

  it.each(ROUTES)("%s sends its ShapeConfig preset in minimal mode", async (_name, call, preset) => {
    const { client, urls } = makeClient("minimal");
    await call(client, {});
    expect(urls[0].searchParams.get("shape")).toBe(preset);
  });

  it.each(ROUTES)("%s sends no shape in api_default mode", async (_name, call) => {
    const { client, urls } = makeClient("api_default");
    await call(client, {});
    expect(urls[0].searchParams.has("shape")).toBe(false);
  });

  describe.each(MODES)("mode %s", (mode) => {
    it.each(ROUTES)("%s sends the caller's shape", async (_name, call, _preset, shape) => {
      const { client, urls } = makeClient(mode);
      await call(client, { shape });
      expect(urls[0].searchParams.get("shape")).toBe(shape);
    });

    it.each(ROUTES)('%s sends no shape for shape: ""', async (_name, call) => {
      const { client, urls } = makeClient(mode);
      await call(client, { shape: "" });
      expect(urls[0].searchParams.has("shape")).toBe(false);
    });
  });

  describe.each(UNSHAPED)("with no shape sent (%s)", (_label, mode, shapeOption) => {
    it.each(FLAT_ROUTES)("%s sends flat with its joiner", async (_name, call) => {
      const { client, urls } = makeClient(mode);
      await call(client, { ...shapeOption, flat: true, joiner: "__" });
      const q = urls[0].searchParams;
      expect([q.has("shape"), q.get("flat"), q.get("joiner")]).toEqual([false, "true", "__"]);
    });

    it.each(FLAT_ROUTES)("%s sends flat_lists, and no joiner without flat", async (_name, call) => {
      const { client, urls } = makeClient(mode);
      await call(client, { ...shapeOption, flatLists: true, joiner: "__" });
      const q = urls[0].searchParams;
      expect([q.has("shape"), q.get("flat_lists"), q.has("flat"), q.has("joiner")]).toEqual([false, "true", false, false]);
    });
  });

  const PARSED = {
    ...CONTRACT,
    award_date: new Date("2026-01-02"),
    total_contract_value: "1000",
    obligated: "750",
    recipient: { ...CONTRACT.recipient, extra: {} },
    extra: {},
  };

  it("listContracts parses the API's wider rows in api_default mode, as the Contract type says", async () => {
    const { client } = makeClient("api_default");
    const resp = await client.listContracts();
    expect(resp.results).toEqual([PARSED]);
    expect(resp.results[0].award_date?.getTime()).toBe(Date.UTC(2026, 0, 2));
  });

  it("getContract parses the API's wider record in api_default mode", async () => {
    const { client } = makeClient("api_default", CONTRACT);
    expect(await client.getContract("K1")).toEqual(PARSED);
  });

  it('parses a shape: "" response the same way in minimal mode', async () => {
    const { client } = makeClient("minimal", CONTRACT);
    expect(await client.getContract("K1", { shape: "" })).toEqual(PARSED);
  });

  it("iterateContracts sends no shape on any page in api_default mode", async () => {
    const urls: URL[] = [];
    const pages = [
      { count: 2, next: "http://localhost:8000/api/contracts/?cursor=c2", previous: null, results: [CONTRACT] },
      { count: 2, next: null, previous: null, results: [CONTRACT] },
    ];
    const fetchImpl = (async (url: string | URL) => {
      urls.push(new URL(String(url)));
      const body = pages[urls.length - 1];
      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify(body);
        },
      };
    }) as unknown as typeof fetch;
    const client = new TangoClient({ apiKey: "k", baseUrl: "http://localhost:8000", fetchImpl, retries: 0, defaultShapeMode: "api_default" });

    const rows = [];
    for await (const row of client.iterateContracts()) rows.push(row);

    expect(rows).toHaveLength(2);
    expect(urls.map((u) => u.searchParams.has("shape"))).toEqual([false, false]);
    expect(urls[1].searchParams.get("cursor")).toBe("c2");
  });

  it("rejects an unknown mode", () => {
    const build = () => new TangoClient({ apiKey: "k", defaultShapeMode: "full" as DefaultShapeMode });
    expect(build).toThrow(RangeError);
    expect(build).not.toThrow(TangoValidationError);
  });
});
