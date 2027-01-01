import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("loads default configuration", () => {
    expect(loadConfig({})).toEqual({
      transport: "stdio",
      host: "127.0.0.1",
      port: 3000,
      requestTimeoutMs: 5000,
      maxConcurrentRequests: 10,
      maxRequestBytes: 65536,
      maxResponseBytes: 1048576,
      maxSearchResults: 20,
      authToken: undefined,
      allowedProjectIds: null,
    });
  });

  it("loads configuration from environment variables", () => {
    expect(
      loadConfig({
        MCP_TRANSPORT: "http",
        MCP_HOST: "127.0.0.1",
        MCP_PORT: "8080",
        MCP_REQUEST_TIMEOUT_MS: "10000",
        MCP_MAX_CONCURRENT_REQUESTS: "25",
        MCP_MAX_REQUEST_BYTES: "131072",
        MCP_MAX_SEARCH_RESULTS: "50",
        MCP_AUTH_TOKEN: "a".repeat(43),
      }),
    ).toEqual({
      transport: "http",
      host: "127.0.0.1",
      port: 8080,
      requestTimeoutMs: 10000,
      maxConcurrentRequests: 25,
      maxRequestBytes: 131072,
      maxResponseBytes: 1048576,
      maxSearchResults: 50,
      authToken: "a".repeat(43),
      allowedProjectIds: null,
    });
  });

  it("loads configuration from the process environment", () => {
    expect(loadConfig()).toEqual(loadConfig(process.env));
  });

  it("returns immutable configuration", () => {
    expect(Object.isFrozen(loadConfig({}))).toBe(true);
  });

  it("ignores unrelated environment variables", () => {
    expect(loadConfig({ UNRELATED_VARIABLE: "value" })).toEqual(loadConfig({}));
  });

  describe("invalid configuration", () => {
    it.each([
      ["MCP_TRANSPORT", "websocket"],
      ["MCP_TRANSPORT", ""],
      ["MCP_HOST", "0.0.0.0"],
      ["MCP_HOST", "localhost"],
      ["MCP_HOST", "::1"],
      ["MCP_PORT", "1023"],
      ["MCP_PORT", "65536"],
      ["MCP_PORT", "3000.5"],
      ["MCP_PORT", "invalid"],
      ["MCP_PORT", ""],
      ["MCP_REQUEST_TIMEOUT_MS", "99"],
      ["MCP_REQUEST_TIMEOUT_MS", "60001"],
      ["MCP_REQUEST_TIMEOUT_MS", "100.5"],
      ["MCP_MAX_CONCURRENT_REQUESTS", "0"],
      ["MCP_MAX_CONCURRENT_REQUESTS", "101"],
      ["MCP_MAX_CONCURRENT_REQUESTS", "1.5"],
      ["MCP_MAX_REQUEST_BYTES", "1023"],
      ["MCP_MAX_REQUEST_BYTES", "1048577"],
      ["MCP_MAX_REQUEST_BYTES", "1024.5"],
      ["MCP_MAX_SEARCH_RESULTS", "0"],
      ["MCP_MAX_SEARCH_RESULTS", "101"],
      ["MCP_MAX_SEARCH_RESULTS", "1.5"],
    ])("rejects %s with value %s", (key, value) => {
      expect(() => loadConfig({ [key]: value })).toThrow();
    });
  });

  describe("configuration boundaries", () => {
    it.each([
      ["MCP_PORT", "port", 1024, 65535],
      ["MCP_REQUEST_TIMEOUT_MS", "requestTimeoutMs", 100, 60000],
      ["MCP_MAX_CONCURRENT_REQUESTS", "maxConcurrentRequests", 1, 100],
      ["MCP_MAX_REQUEST_BYTES", "maxRequestBytes", 1024, 1048576],
      ["MCP_MAX_SEARCH_RESULTS", "maxSearchResults", 1, 100],
    ] as const)("accepts minimum and maximum values for %s", (envKey, configKey, min, max) => {
      expect(loadConfig({ [envKey]: String(min) })[configKey]).toBe(min);
      expect(loadConfig({ [envKey]: String(max) })[configKey]).toBe(max);
    });
  });

  it("supports a custom response size limit", () => {
    const config = loadConfig({
      MCP_MAX_RESPONSE_BYTES: "2097152",
    });

    expect(config.maxResponseBytes).toBe(2097152);
  });

  it.each([1024, 10485760])("accepts response size boundary: %s", (limit) => {
    const config = loadConfig({
      MCP_MAX_RESPONSE_BYTES: String(limit),
    });

    expect(config.maxResponseBytes).toBe(limit);
  });

  it.each(["0", "-1", "1023", "10485761", "1024.5", "invalid", "Infinity"])(
    "rejects invalid response size limits: %s",
    (limit) => {
      expect(() =>
        loadConfig({
          MCP_MAX_RESPONSE_BYTES: limit,
        }),
      ).toThrow();
    },
  );
});

describe("security configuration", () => {
  const token = "a".repeat(43);

  it("allows stdio without authentication", () => {
    expect(loadConfig({}).authToken).toBeUndefined();
  });

  it("rejects HTTP without authentication", () => {
    expect(() => loadConfig({ MCP_TRANSPORT: "http" })).toThrow();
  });

  it("accepts HTTP with a valid token", () => {
    const config = loadConfig({
      MCP_TRANSPORT: "http",
      MCP_AUTH_TOKEN: token,
    });

    expect(config.authToken).toBe(token);
  });

  it.each(["", "a".repeat(42), "a".repeat(129), "!".repeat(43), " ".repeat(43)])(
    "rejects invalid authentication tokens",
    (invalidToken) => {
      expect(() => loadConfig({ MCP_AUTH_TOKEN: invalidToken })).toThrow();
    },
  );

  it("defaults to unrestricted project access", () => {
    expect(loadConfig({}).allowedProjectIds).toBeNull();
  });

  it("supports denying access to all projects", () => {
    const config = loadConfig({
      MCP_ALLOWED_PROJECT_IDS: "",
    });

    expect(config.allowedProjectIds).toEqual([]);
  });

  it("parses and trims permitted project identifiers", () => {
    const config = loadConfig({
      MCP_ALLOWED_PROJECT_IDS: "payment-service, identity-service",
    });

    expect(config.allowedProjectIds).toEqual(["payment-service", "identity-service"]);
  });

  it.each([
    "INVALID",
    "payment-service,",
    ",payment-service",
    "payment_service",
    " ",
    "a".repeat(65),
    Array(101).fill("payment-service").join(","),
  ])("rejects invalid project permissions", (projectIds) => {
    expect(() => loadConfig({ MCP_ALLOWED_PROJECT_IDS: projectIds })).toThrow();
  });

  it("freezes the permitted project identifiers", () => {
    const config = loadConfig({
      MCP_ALLOWED_PROJECT_IDS: "payment-service",
    });

    expect(Object.isFrozen(config.allowedProjectIds)).toBe(true);
  });
});
