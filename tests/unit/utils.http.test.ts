import { CommaParam, HttpClient, PipeParam, RepeatedParam } from "../../src/utils/http.js";
import { TangoAPIError, TangoAuthError, TangoNotFoundError, TangoRateLimitError, TangoTimeoutError, TangoValidationError } from "../../src/errors.js";

describe("HttpClient", () => {
  it("builds URLs with query parameters and passes headers", async () => {
    const calls: { url: string; init: RequestInit }[] = [];

    const fetchImpl = async (url: string | URL, init?: RequestInit): Promise<any> => {
      calls.push({ url: String(url), init: init ?? {} });

      const payload = {
        count: 1,
        next: null,
        previous: null,
        results: [{ key: "C-1" }],
      };

      return {
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify(payload);
        },
      };
    };

    const client = new HttpClient({
      baseUrl: "https://example.test",
      apiKey: "test-key",
      fetchImpl,
    });

    const result = await client.get("/api/contracts/", {
      page: 2,
      limit: 10,
      search: "cloud",
    });

    expect(result).toHaveProperty("results");
    expect(calls).toHaveLength(1);

    const { url, init } = calls[0];
    const parsed = new URL(url);
    expect(parsed.origin).toBe("https://example.test");
    expect(parsed.pathname).toBe("/api/contracts/");
    expect(parsed.searchParams.get("page")).toBe("2");
    expect(parsed.searchParams.get("limit")).toBe("10");
    expect(parsed.searchParams.get("search")).toBe("cloud");

    expect(init.method).toBe("GET");
    expect(init.headers).toMatchObject({
      Accept: "application/json",
      "X-API-KEY": "test-key",
    });
  });

  it("maps HTTP status codes to specific error classes", async () => {
    const makeClient = (status: number, body: any) =>
      new HttpClient({
        baseUrl: "https://example.test",
        retries: 0,
        fetchImpl: async (): Promise<any> => ({
          ok: status >= 200 && status < 300,
          status,
          async text() {
            return JSON.stringify(body);
          },
        }),
      });

    await expect(makeClient(401, { detail: "nope" }).get("/api/contracts/")).rejects.toBeInstanceOf(TangoAuthError);

    await expect(makeClient(404, { detail: "missing" }).get("/api/contracts/")).rejects.toBeInstanceOf(TangoNotFoundError);

    await expect(makeClient(429, { detail: "slow down" }).get("/api/contracts/")).rejects.toBeInstanceOf(TangoRateLimitError);

    await expect(makeClient(400, { detail: "bad" }).get("/api/contracts/")).rejects.toBeInstanceOf(TangoValidationError);

    await expect(makeClient(500, { detail: "oops" }).get("/api/contracts/")).rejects.toBeInstanceOf(TangoAPIError);
  });

  it("surfaces handled errors that arrive in a 200 payload", async () => {
    const client = new HttpClient({
      baseUrl: "https://example.test",
      fetchImpl: async (): Promise<any> => ({
        ok: true,
        status: 200,
        async text() {
          return JSON.stringify({
            error: "Request taking too long. Please try again later.",
          });
        },
      }),
    });

    await expect(client.get("/api/contracts/")).rejects.toBeInstanceOf(TangoAPIError);
  });

  it("maps abort/timeout errors to TangoTimeoutError", async () => {
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 0,
      fetchImpl: async () => {
        const err = new Error("This operation was aborted");
        err.name = "AbortError";
        throw err;
      },
    });

    await expect(client.get("/api/contracts/")).rejects.toBeInstanceOf(TangoTimeoutError);
  });

  it("sends strings as given, booleans lowercase, and numbers in plain decimal", async () => {
    const calls: { url: string; init: RequestInit }[] = [];

    const client = new HttpClient({
      baseUrl: "https://example.test/",
      fetchImpl: async (url: string | URL, init?: RequestInit): Promise<any> => {
        calls.push({ url: String(url), init: init ?? {} });
        return {
          ok: true,
          status: 200,
          async text() {
            return "{}";
          },
        };
      },
    });

    await client.get("/api/contracts/", {
      page: 1,
      piid: "47QTCA19D00AB",
      exact: true,
      active: false,
      obligated_gte: 2500.75,
      big: 1e21,
      tiny: -1.5e-7,
      id: 9007199254740993n,
    });

    const search = new URL(calls[0].url).searchParams;
    expect(Object.fromEntries(search)).toEqual({
      page: "1",
      piid: "47QTCA19D00AB",
      exact: "true",
      active: "false",
      obligated_gte: "2500.75",
      big: "1000000000000000000000",
      tiny: "-0.00000015",
      id: "9007199254740993",
    });
  });

  it.each([
    ["a plain array", ["a", "b"], 'Query param "tags" is an array'],
    ["an object", { foo: "bar" }, 'Query param "tags" is of type object'],
    ["a Map", new Map([["a", "b"]]), 'Query param "tags" is of type object'],
    ["a Date", new Date("2024-01-01T00:00:00Z"), 'Query param "tags" is a Date'],
    ["NaN", Number.NaN, 'Query param "tags" is NaN'],
    ["Infinity", Number.POSITIVE_INFINITY, 'Query param "tags" is Infinity'],
  ])("rejects %s rather than guessing how the API reads it", async (_name, value, message) => {
    const calls: string[] = [];
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 0,
      fetchImpl: async (url: string | URL): Promise<any> => {
        calls.push(String(url));
        return { ok: true, status: 200, text: async () => "{}" };
      },
    });

    await expect(client.get("/api/contracts/", { tags: value })).rejects.toThrow(message);
    expect(calls).toHaveLength(0);
  });

  it("sends each wrapper's list the way it names", async () => {
    const calls: string[] = [];
    const client = new HttpClient({
      baseUrl: "https://example.test",
      fetchImpl: async (url: string | URL): Promise<any> => {
        calls.push(String(url));
        return {
          ok: true,
          status: 200,
          async text() {
            return "{}";
          },
        };
      },
    });

    await client.get("/api/budget/accounts/", {
      naics: new PipeParam(["541511", "541512"]),
      ordering: new CommaParam(["-fiscal_year", "enacted_ba"]),
      fiscal_year__in: new CommaParam([2024, 2025]),
      type: new RepeatedParam(["DEPARTMENT", "AGENCY"]),
      empty: new PipeParam([]),
    });

    const search = new URL(calls[0]).searchParams;
    expect(search.get("naics")).toBe("541511|541512");
    expect(search.get("ordering")).toBe("-fiscal_year,enacted_ba");
    expect(search.get("fiscal_year__in")).toBe("2024,2025");
    expect(search.getAll("type")).toEqual(["DEPARTMENT", "AGENCY"]);
    expect(search.has("empty")).toBe(false);
  });

  it("falls back to empty object when JSON parsing fails", async () => {
    const client = new HttpClient({
      baseUrl: "https://example.test",
      fetchImpl: async (): Promise<any> => ({
        ok: true,
        status: 200,
        async text() {
          return "not-json";
        },
      }),
    });

    const result = await client.get("/api/contracts/");
    expect(result).toEqual({});
  });

  it("extracts validation detail from field errors", async () => {
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 0,
      fetchImpl: async (): Promise<any> => ({
        ok: false,
        status: 400,
        async text() {
          return JSON.stringify({ field: ["bad input"] });
        },
      }),
    });

    await expect(client.get("/api/contracts/")).rejects.toThrow("Invalid request parameters: bad input");
  });

  it("retries on 5xx and eventually succeeds", async () => {
    let calls = 0;
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 3,
      retryBackoffMs: 1, // keep test fast
      fetchImpl: async (): Promise<any> => {
        calls += 1;
        if (calls < 3) {
          return {
            ok: false,
            status: 503,
            headers: new Headers(),
            async text() {
              return "{}";
            },
          };
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          async text() {
            return JSON.stringify({ ok: true });
          },
        };
      },
    });

    const result = await client.get<{ ok: boolean }>("/api/contracts/");
    expect(result.ok).toBe(true);
    expect(calls).toBe(3);
  });

  it("does NOT retry on 4xx (except 408/429)", async () => {
    let calls = 0;
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 5,
      retryBackoffMs: 1,
      fetchImpl: async (): Promise<any> => {
        calls += 1;
        return {
          ok: false,
          status: 403,
          headers: new Headers(),
          async text() {
            return JSON.stringify({ detail: "forbidden" });
          },
        };
      },
    });

    await expect(client.get("/api/contracts/")).rejects.toBeInstanceOf(TangoAPIError);
    expect(calls).toBe(1);
  });

  it("honors Retry-After on 429", async () => {
    let calls = 0;
    const t0 = Date.now();
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 2,
      retryBackoffMs: 5_000, // would dominate if not for Retry-After
      fetchImpl: async (): Promise<any> => {
        calls += 1;
        if (calls === 1) {
          return {
            ok: false,
            status: 429,
            headers: new Headers({ "Retry-After": "0" }), // tell client to retry immediately
            async text() {
              return JSON.stringify({ detail: "slow down" });
            },
          };
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          async text() {
            return JSON.stringify({ ok: true });
          },
        };
      },
    });

    const result = await client.get<{ ok: boolean }>("/api/contracts/");
    const elapsed = Date.now() - t0;
    expect(result.ok).toBe(true);
    expect(calls).toBe(2);
    // Retry-After: 0 should mean we beat the (otherwise 5s) exponential backoff.
    expect(elapsed).toBeLessThan(1000);
  });

  it("gives up after retries are exhausted", async () => {
    let calls = 0;
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 2,
      retryBackoffMs: 1,
      fetchImpl: async (): Promise<any> => {
        calls += 1;
        return {
          ok: false,
          status: 500,
          headers: new Headers(),
          async text() {
            return JSON.stringify({ detail: "boom" });
          },
        };
      },
    });

    await expect(client.get("/api/contracts/")).rejects.toBeInstanceOf(TangoAPIError);
    expect(calls).toBe(3); // 1 initial + 2 retries
  });

  it("retries on network errors", async () => {
    let calls = 0;
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 2,
      retryBackoffMs: 1,
      fetchImpl: async (): Promise<any> => {
        calls += 1;
        if (calls < 2) {
          throw new TypeError("fetch failed");
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          async text() {
            return JSON.stringify({ ok: true });
          },
        };
      },
    });

    const result = await client.get<{ ok: boolean }>("/api/contracts/");
    expect(result.ok).toBe(true);
    expect(calls).toBe(2);
  });
});

describe("HttpClient — retry policy", () => {
  const failingClient = (status: number, headers: Record<string, string> = {}, body: unknown = { detail: "nope" }) => {
    const calls: string[] = [];
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 3,
      retryBackoffMs: 1,
      fetchImpl: async (_url: string | URL, init?: RequestInit): Promise<any> => {
        calls.push(String(init?.method));
        return {
          ok: false,
          status,
          headers: new Headers(headers),
          async text() {
            return JSON.stringify(body);
          },
        };
      },
    });
    return { client, calls };
  };

  it.each([
    ["POST", (c: HttpClient) => c.post("/api/resolve/", { name: "x" })],
    ["PATCH", (c: HttpClient) => c.patch("/api/webhooks/alerts/a/", { name: "x" })],
    ["DELETE", (c: HttpClient) => c.delete("/api/webhooks/alerts/a/")],
  ])("never retries a %s", async (method, send) => {
    const { client, calls } = failingClient(503);

    await expect(send(client)).rejects.toBeInstanceOf(TangoAPIError);
    expect(calls).toEqual([method]);
  });

  it("never retries a write after a network error", async () => {
    let calls = 0;
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 3,
      retryBackoffMs: 1,
      fetchImpl: async (): Promise<any> => {
        calls += 1;
        throw new TypeError("fetch failed");
      },
    });

    await expect(client.post("/api/validate/", { type: "uei", value: "X" })).rejects.toBeInstanceOf(TangoAPIError);
    expect(calls).toBe(1);
  });

  it("raises a 429 whose Retry-After exceeds 10 s at once, with the full wait", async () => {
    const { client, calls } = failingClient(429, { "Retry-After": "3600" }, { detail: "Rate limit exceeded for daily." });

    const err = (await client.get("/api/contracts/").catch((e: unknown) => e)) as TangoRateLimitError;

    expect(err).toBeInstanceOf(TangoRateLimitError);
    expect(err.waitInSeconds).toBe(3600);
    expect(calls).toEqual(["GET"]);
  });

  it("raises a daily lockout at once from the body's wait_in_seconds", async () => {
    const { client, calls } = failingClient(429, {}, { detail: "Rate limit exceeded for daily.", wait_in_seconds: 61080 });

    const err = (await client.get("/api/contracts/").catch((e: unknown) => e)) as TangoRateLimitError;

    expect(err.waitInSeconds).toBe(61080);
    expect(calls).toEqual(["GET"]);
  });

  it("retries a 429 with no stated wait on the exponential backoff", async () => {
    const { client, calls } = failingClient(429, {}, { detail: "Too many requests.", wait_in_seconds: null });

    await expect(client.get("/api/contracts/")).rejects.toBeInstanceOf(TangoRateLimitError);
    expect(calls).toHaveLength(4);
  });
});

describe("HttpClient — structured 400 payloads", () => {
  it("a shape-error 400 surfaces issues and availableFields on the thrown error", async () => {
    const body = {
      error: "Invalid shape",
      issues: [{ path: "tradeoff_process", reason: "unknown_field" }],
      available_fields: { fields: ["key", "piid"] },
    };
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 0,
      fetchImpl: async (): Promise<any> => ({
        ok: false,
        status: 400,
        async text() {
          return JSON.stringify(body);
        },
      }),
    });

    const err = await client.get("/api/contracts/").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TangoValidationError);
    const validation = err as TangoValidationError;
    expect(validation.message).toBe("Invalid request parameters: Invalid shape");
    expect(validation.detail).toBe("Invalid shape");
    expect(validation.issues).toEqual([{ path: "tradeoff_process", reason: "unknown_field" }]);
    expect(validation.availableFields).toEqual({ fields: ["key", "piid"] });
  });
});

describe("HttpClient — error reason on statuses without a dedicated error", () => {
  const rejectionFor = async (status: number, text: string): Promise<TangoAPIError> => {
    const client = new HttpClient({
      baseUrl: "https://example.test",
      retries: 0,
      fetchImpl: async (): Promise<any> => ({
        ok: false,
        status,
        async text() {
          return text;
        },
      }),
    });
    const err = await client.get("/api/contracts/").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TangoAPIError);
    return err as TangoAPIError;
  };

  it("appends the server's reason and keeps the parsed body", async () => {
    const body = { detail: "G2X shape fields are not allowed for your account." };
    const err = await rejectionFor(403, JSON.stringify(body));

    expect(err.message).toBe("API request failed with status 403: G2X shape fields are not allowed for your account.");
    expect(err.statusCode).toBe(403);
    expect(err.responseData).toEqual(body);
  });

  it("reads a tier gate's reason and code", async () => {
    const body = {
      error: "The 'psc' filter requires a Small plan or higher.",
      code: "tier_required",
      required_tier: "Small",
      current_tier: "Free",
      filter: "psc",
      upgrade_url: "https://docs.makegov.com/getting-started/pricing/",
    };
    const err = await rejectionFor(403, JSON.stringify(body));

    expect(err.message).toBe("API request failed with status 403: The 'psc' filter requires a Small plan or higher.");
    expect([err.detail, err.code]).toEqual([body.error, "tier_required"]);
  });

  it("keeps the bare message for a JSON body with no reason", async () => {
    const body = {};
    const err = await rejectionFor(403, JSON.stringify(body));

    expect(err.message).toBe("API request failed with status 403");
    expect(err.responseData).toEqual(body);
  });

  it("keeps the bare message for a non-JSON body", async () => {
    const err = await rejectionFor(502, "<html>Bad Gateway</html>");

    expect(err.message).toBe("API request failed with status 502");
    expect(err.responseData).toBeNull();
  });
});
