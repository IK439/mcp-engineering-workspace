import { describe, expect, it } from "vitest";
import { enforceResponseSize, ResponseSizeError } from "../../src/resilience/response.js";

describe("enforceResponseSize", () => {
  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid response limits: %s",
    (limit) => {
      expect(() => enforceResponseSize({}, limit)).toThrow(RangeError);
    },
  );

  it("returns the original response", () => {
    const response = { message: "success" };

    expect(enforceResponseSize(response, 1024)).toBe(response);
  });

  it("accepts responses exactly at the byte limit", () => {
    expect(enforceResponseSize("abc", 5)).toBe("abc");
  });

  it("rejects responses exceeding the byte limit", () => {
    expect(() => enforceResponseSize("abc", 4)).toThrow(ResponseSizeError);
  });

  it("measures UTF-8 bytes rather than characters", () => {
    expect(enforceResponseSize("é", 4)).toBe("é");

    expect(() => enforceResponseSize("é", 3)).toThrow(ResponseSizeError);
  });

  it("rejects undefined responses", () => {
    expect(() => enforceResponseSize(undefined, 1024)).toThrow(TypeError);
  });

  it("rejects circular references", () => {
    const response: Record<string, unknown> = {};

    response.self = response;

    expect(() => enforceResponseSize(response, 1024)).toThrow(TypeError);
  });

  it("accepts null responses", () => {
    expect(enforceResponseSize(null, 4)).toBeNull();
  });
});
