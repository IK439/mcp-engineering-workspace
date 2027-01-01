import { describe, expect, it } from "vitest";
import {
  projectSchema,
  documentSchema,
  testResultSchema,
  workspaceSchema,
} from "../../src/data/schemas.js";
import { workspaceFixture } from "../../src/data/fixtures.js";

const project = workspaceFixture.projects[0]!;
const document = workspaceFixture.documents[0]!;
const result = workspaceFixture.testResults[0]!;

describe("projectSchema", () => {
  it("accepts a valid project", () => {
    expect(projectSchema.parse(project)).toEqual(project);
  });

  it.each(["", "Invalid", "../project", "a--b", "a/b", "a".repeat(65)])(
    "rejects invalid identifier %s",
    (id) => {
      expect(projectSchema.safeParse({ ...project, id }).success).toBe(false);
    },
  );

  it.each([
    { name: "" },
    { name: " " },
    { name: "a".repeat(101) },
    { description: "" },
    { description: "a".repeat(2001) },
    { language: "" },
    { language: "a".repeat(51) },
    { status: "unknown" },
    { unexpected: true },
  ])("rejects invalid properties %j", (override) => {
    expect(projectSchema.safeParse({ ...project, ...override }).success).toBe(false);
  });

  it("trims surrounding whitespace", () => {
    expect(projectSchema.parse({ ...project, name: " Payment " }).name).toBe("Payment");
  });
});

describe("documentSchema", () => {
  it("accepts a valid document", () => {
    expect(documentSchema.parse(document)).toEqual(document);
  });

  it.each([
    { id: "../document" },
    { projectId: "" },
    { title: "" },
    { title: "a".repeat(201) },
    { category: "unknown" },
    { content: "" },
    { content: "a".repeat(20001) },
    { unexpected: true },
  ])("rejects invalid properties %j", (override) => {
    expect(documentSchema.safeParse({ ...document, ...override }).success).toBe(false);
  });
});

describe("testResultSchema", () => {
  it("accepts a valid test result", () => {
    expect(testResultSchema.parse(result)).toEqual(result);
  });

  it.each([
    { id: "" },
    { projectId: "../project" },
    { suite: "" },
    { suite: "a".repeat(201) },
    { name: "" },
    { name: "a".repeat(201) },
    { status: "unknown" },
    { durationMs: -1 },
    { durationMs: 3600001 },
    { durationMs: 1.5 },
    { durationMs: "120" },
    { durationMs: Infinity },
    { durationMs: NaN },
    { error: "" },
    { error: "a".repeat(2001) },
    { unexpected: true },
  ])("rejects invalid properties %j", (override) => {
    expect(testResultSchema.safeParse({ ...result, ...override }).success).toBe(false);
  });

  it.each([0, 3600000])("accepts duration boundary %s", (durationMs) => {
    expect(testResultSchema.safeParse({ ...result, durationMs }).success).toBe(true);
  });
});

describe("workspaceSchema", () => {
  it("accepts the complete fixture", () => {
    expect(workspaceSchema.parse(workspaceFixture)).toEqual(workspaceFixture);
  });

  it("accepts an empty workspace", () => {
    expect(
      workspaceSchema.safeParse({
        projects: [],
        documents: [],
        testResults: [],
      }).success,
    ).toBe(true);
  });

  it.each([null, undefined, {}, [], "invalid"])("rejects invalid workspace %j", (data) => {
    expect(workspaceSchema.safeParse(data).success).toBe(false);
  });

  it("rejects unexpected properties", () => {
    expect(workspaceSchema.safeParse({ ...workspaceFixture, unexpected: true }).success).toBe(
      false,
    );
  });

  it("rejects excessive projects", () => {
    expect(
      workspaceSchema.safeParse({
        ...workspaceFixture,
        projects: Array.from({ length: 101 }, () => project),
      }).success,
    ).toBe(false);
  });

  it("rejects excessive documents", () => {
    expect(
      workspaceSchema.safeParse({
        ...workspaceFixture,
        documents: Array.from({ length: 1001 }, () => document),
      }).success,
    ).toBe(false);
  });

  it("rejects excessive test results", () => {
    expect(
      workspaceSchema.safeParse({
        ...workspaceFixture,
        testResults: Array.from({ length: 10001 }, () => result),
      }).success,
    ).toBe(false);
  });
});
