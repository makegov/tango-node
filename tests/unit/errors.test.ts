import {
  ModelInstantiationError,
  ShapeError,
  ShapeParseError,
  ShapeValidationError,
  TangoAPIError,
  TangoAuthError,
  TangoNotFoundError,
  TangoRateLimitError,
  TangoValidationError,
} from "../../src/errors.js";

describe("Error classes", () => {
  it("should preserve message and name for TangoAPIError and subclasses", () => {
    const base = new TangoAPIError("base", 500, { foo: "bar" });
    expect(base).toBeInstanceOf(Error);
    expect(base).toBeInstanceOf(TangoAPIError);
    expect(base.name).toBe("TangoAPIError");
    expect(base.statusCode).toBe(500);
    expect(base.responseData).toEqual({ foo: "bar" });

    const auth = new TangoAuthError("auth", 401);
    expect(auth).toBeInstanceOf(TangoAPIError);
    expect(auth.name).toBe("TangoAuthError");
    expect(auth.statusCode).toBe(401);

    const notFound = new TangoNotFoundError();
    expect(notFound.name).toBe("TangoNotFoundError");

    const validation = new TangoValidationError("bad", 400);
    expect(validation).toBeInstanceOf(TangoAPIError);
    expect(validation.name).toBe("TangoValidationError");

    const rate = new TangoRateLimitError("slow down", 429);
    expect(rate.name).toBe("TangoRateLimitError");
    expect(rate.statusCode).toBe(429);
  });

  it("should expose shape-related error types", () => {
    const shapeErr = new ShapeError("shape");
    expect(shapeErr).toBeInstanceOf(Error);
    expect(shapeErr.name).toBe("ShapeError");

    const parseErr = new ShapeParseError("bad shape");
    expect(parseErr).toBeInstanceOf(ShapeError);
    expect(parseErr.name).toBe("ShapeParseError");

    const valErr = new ShapeValidationError("bad field");
    expect(valErr).toBeInstanceOf(ShapeError);
    expect(valErr.name).toBe("ShapeValidationError");

    const instErr = new ModelInstantiationError("bad model", "field", "str", 123);
    expect(instErr).toBeInstanceOf(ShapeError);
    expect(instErr.name).toBe("ModelInstantiationError");
    expect(instErr.fieldName).toBe("field");
    expect(instErr.expectedType).toBe("str");
    expect(instErr.actualValue).toBe(123);
  });
});

describe("TangoValidationError structured shape errors", () => {
  it("exposes issues and availableFields from the response body", () => {
    const err = new TangoValidationError("bad shape", 400, {
      issues: [{ path: "tradeoff_process", reason: "unknown_field" }, "not-a-record", null],
      available_fields: { fields: ["key", "piid"], expands: { recipient: ["uei"] } },
    });
    expect(err.issues).toEqual([{ path: "tradeoff_process", reason: "unknown_field" }]);
    expect(err.availableFields).toEqual({ fields: ["key", "piid"], expands: { recipient: ["uei"] } });
  });

  it("stays total when the body carries no structured payload", () => {
    expect(new TangoValidationError("bad", 400).issues).toEqual([]);
    expect(new TangoValidationError("bad", 400).availableFields).toBeNull();
    const malformed = new TangoValidationError("bad", 400, { issues: "nope", available_fields: ["nope"] });
    expect(malformed.issues).toEqual([]);
    expect(malformed.availableFields).toBeNull();
  });
});

describe("TangoAPIError detail, code, and issues", () => {
  const unknownParam = { error: "Unknown query parameter: 'awarding_agnecy'. Did you mean: 'awarding_agnecy' -> 'awarding_agency'?" };
  const shapeError = {
    error: "Invalid shape",
    issues: [{ path: "recipient.foo", reason: "unknown_field" }],
    available_fields: { fields: ["key", "piid"], expands: { recipient: ["uei", "display_name"] } },
  };
  const tierRequired = {
    error: "The 'psc' filter requires a Small plan or higher.",
    code: "tier_required",
    required_tier: "Small",
    current_tier: "Free",
    filter: "psc",
    upgrade_url: "https://docs.makegov.com/getting-started/pricing/",
  };
  const rateLimited = { detail: "Rate limit exceeded for daily. Please try again in 16 hours, 58 minutes.", wait_in_seconds: 61080 };
  const notFound = { error: "No result found matching your query for contract." };

  it.each([
    ["an unknown-param 400", new TangoValidationError("bad", 400, unknownParam), [unknownParam.error, null, []]],
    ["a shape-error 400", new TangoValidationError("bad", 400, shapeError), ["Invalid shape", null, shapeError.issues]],
    ["a tier_required 403", new TangoAPIError("forbidden", 403, tierRequired), [tierRequired.error, "tier_required", []]],
    ["a 429", new TangoRateLimitError("slow", 429, rateLimited), [rateLimited.detail, null, []]],
    ["a 404", new TangoNotFoundError("missing", 404, notFound), [notFound.error, null, []]],
  ])("reads %s as prod sends it", (_name, err, expected) => {
    expect([err.detail, err.code, err.issues]).toEqual(expected);
  });

  it("is empty when the body carries none of them", () => {
    const err = new TangoNotFoundError("missing", 404, "<html></html>");

    expect([err.detail, err.code, err.issues]).toEqual([null, null, []]);
  });
});
