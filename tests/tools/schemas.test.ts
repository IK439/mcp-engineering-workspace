import { describe, expect, it } from "vitest";
import {
  listProjectsInputSchema,
  listProjectsOutputSchema,
  projectInputSchema,
  searchDocumentationInputSchema,
  searchDocumentationOutputSchema,
  projectSummaryOutputSchema,
  testAnalysisOutputSchema,
  testFailuresInputSchema,
  testFailuresOutputSchema,
} from "../../src/tools/schemas.js";
import { workspaceFixture } from "../../src/data/fixtures.js";

describe("tool input schemas", () => {
  it("accepts empty list projects input", () => {
    expect(listProjectsInputSchema.safeParse({}).success).toBe(true);
  });

  it("rejects unexpected list projects arguments", () => {
    expect(listProjectsInputSchema.safeParse({ unexpected: true }).success).toBe(false);
  });

  it("accepts a valid project identifier", () => {
    expect(projectInputSchema.safeParse({ projectId: "payment-service" }).success).toBe(true);
  });

  it.each(["", "../project", "INVALID", "a".repeat(65)])(
    "rejects invalid project identifier %s",
    (projectId) => {
      expect(projectInputSchema.safeParse({ projectId }).success).toBe(false);
    },
  );

  it("accepts search input without a limit", () => {
    expect(
      searchDocumentationInputSchema.safeParse({
        projectId: "payment-service",
        query: "payment",
      }).success,
    ).toBe(true);
  });

  it("trims search queries", () => {
    expect(
      searchDocumentationInputSchema.parse({
        projectId: "payment-service",
        query: " payment ",
      }).query,
    ).toBe("payment");
  });

  it.each(["", " ", "a".repeat(201)])("rejects invalid queries", (query) => {
    expect(
      searchDocumentationInputSchema.safeParse({
        projectId: "payment-service",
        query,
      }).success,
    ).toBe(false);
  });

  it.each([0, -1, 101, 1.5, "10", Infinity])("rejects invalid limits %s", (limit) => {
    expect(
      searchDocumentationInputSchema.safeParse({
        projectId: "payment-service",
        query: "payment",
        limit,
      }).success,
    ).toBe(false);

    expect(
      testFailuresInputSchema.safeParse({
        projectId: "payment-service",
        limit,
      }).success,
    ).toBe(false);
  });

  it.each([1, 100])("accepts limit boundary %s", (limit) => {
    expect(
      searchDocumentationInputSchema.safeParse({
        projectId: "payment-service",
        query: "payment",
        limit,
      }).success,
    ).toBe(true);

    expect(
      testFailuresInputSchema.safeParse({
        projectId: "payment-service",
        limit,
      }).success,
    ).toBe(true);
  });

  it("accepts failure input without a limit", () => {
    expect(
      testFailuresInputSchema.safeParse({
        projectId: "payment-service",
      }).success,
    ).toBe(true);
  });
});

describe("tool output schemas", () => {
  it("accepts valid project listings", () => {
    expect(
      listProjectsOutputSchema.safeParse({
        projects: workspaceFixture.projects,
      }).success,
    ).toBe(true);
  });

  it("rejects malformed project listings", () => {
    expect(
      listProjectsOutputSchema.safeParse({
        projects: [{ id: "invalid" }],
      }).success,
    ).toBe(false);
  });

  it("accepts documentation search results", () => {
    expect(
      searchDocumentationOutputSchema.safeParse({
        documents: workspaceFixture.documents,
        totalMatches: 3,
      }).success,
    ).toBe(true);
  });

  it("rejects negative match counts", () => {
    expect(
      searchDocumentationOutputSchema.safeParse({
        documents: [],
        totalMatches: -1,
      }).success,
    ).toBe(false);
  });

  it("accepts project summaries", () => {
    expect(
      projectSummaryOutputSchema.safeParse({
        project: workspaceFixture.projects[0],
        documentCount: 2,
        testCount: 3,
      }).success,
    ).toBe(true);
  });

  it("rejects negative project counts", () => {
    expect(
      projectSummaryOutputSchema.safeParse({
        project: workspaceFixture.projects[0],
        documentCount: -1,
        testCount: 3,
      }).success,
    ).toBe(false);
  });

  const analysis = {
    projectId: "payment-service",
    total: 3,
    passed: 1,
    failed: 1,
    skipped: 1,
    passRate: 50,
    totalDurationMs: 205,
  };

  it("accepts valid test analysis", () => {
    expect(testAnalysisOutputSchema.safeParse(analysis).success).toBe(true);
  });

  it("accepts a null pass rate", () => {
    expect(
      testAnalysisOutputSchema.safeParse({
        ...analysis,
        passRate: null,
      }).success,
    ).toBe(true);
  });

  it.each([-1, 101, NaN, Infinity])("rejects invalid pass rate %s", (passRate) => {
    expect(
      testAnalysisOutputSchema.safeParse({
        ...analysis,
        passRate,
      }).success,
    ).toBe(false);
  });

  it("accepts valid failure results", () => {
    expect(
      testFailuresOutputSchema.safeParse({
        failures: workspaceFixture.testResults.filter((result) => result.status === "failed"),
        totalFailures: 1,
      }).success,
    ).toBe(true);
  });

  it("rejects negative failure counts", () => {
    expect(
      testFailuresOutputSchema.safeParse({
        failures: [],
        totalFailures: -1,
      }).success,
    ).toBe(false);
  });
});
