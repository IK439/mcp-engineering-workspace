import { describe, expect, it } from "vitest";
import { authenticateBearerToken } from "../../src/security/auth.js";

describe("authenticateBearerToken", () => {
  const token = "a".repeat(43);

  it("accepts a valid bearer token", () => {
    expect(authenticateBearerToken(`Bearer ${token}`, token)).toBe(true);
  });

  it("accepts a case-insensitive authentication scheme", () => {
    expect(authenticateBearerToken(`bearer ${token}`, token)).toBe(true);
  });

  it("rejects missing authorization", () => {
    expect(authenticateBearerToken(undefined, token)).toBe(false);
  });

  it("rejects an empty expected token", () => {
    expect(authenticateBearerToken(`Bearer ${token}`, "")).toBe(false);
  });

  it("rejects oversized authorization headers", () => {
    expect(authenticateBearerToken(`Bearer ${"a".repeat(1024)}`, token)).toBe(false);
  });

  it("rejects an incorrect token of equal length", () => {
    expect(authenticateBearerToken(`Bearer ${"b".repeat(43)}`, token)).toBe(false);
  });

  it("rejects an incorrect token of different length", () => {
    expect(authenticateBearerToken("Bearer abc", token)).toBe(false);
  });

  it.each([
    "",
    "Bearer",
    "Bearer ",
    "Basic abc",
    "Bearer  abc",
    "Bearer abc ",
    "Bearer abc def",
    "Bearer abc!",
    "Bearer abc\n",
    "Bearer abc, Bearer def",
  ])("rejects malformed authorization: %j", (authorization) => {
    expect(authenticateBearerToken(authorization, token)).toBe(false);
  });

  it("accepts Base64URL token characters", () => {
    const validToken = "Abc123_-".repeat(6);

    expect(authenticateBearerToken(`Bearer ${validToken}`, validToken)).toBe(true);
  });
});
