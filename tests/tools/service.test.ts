import { beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";
import { WorkspaceRepository } from "../../src/data/repository.js";
import { workspaceFixture } from "../../src/data/fixtures.js";
import { EngineeringToolService, ProjectNotFoundError } from "../../src/tools/service.js";

describe("EngineeringToolService", () => {
  let service: EngineeringToolService;

  beforeEach(() => {
    service = new EngineeringToolService(new WorkspaceRepository(workspaceFixture), loadConfig({}));
  });

  describe("listProjects", () => {
    it("returns all available projects", () => {
      expect(service.listProjects()).toEqual({
        projects: workspaceFixture.projects,
      });
    });
  });

  describe("searchDocumentation", () => {
    it("matches document titles", () => {
      const result = service.searchDocumentation({
        projectId: "payment-service",
        query: "overview",
      });

      expect(result.totalMatches).toBe(1);
      expect(result.documents[0]?.id).toBe("payment-overview");
    });

    it("matches document content", () => {
      const result = service.searchDocumentation({
        projectId: "payment-service",
        query: "idempotency",
      });

      expect(result.totalMatches).toBe(1);
      expect(result.documents[0]?.id).toBe("payment-overview");
    });

    it("performs case-insensitive searches", () => {
      expect(
        service.searchDocumentation({
          projectId: "payment-service",
          query: "IDEMPOTENCY",
        }).totalMatches,
      ).toBe(1);
    });

    it("returns empty results when nothing matches", () => {
      expect(
        service.searchDocumentation({
          projectId: "payment-service",
          query: "nonexistent",
        }),
      ).toEqual({
        documents: [],
        totalMatches: 0,
      });
    });

    it("restricts searches to the requested project", () => {
      expect(
        service.searchDocumentation({
          projectId: "identity-service",
          query: "payment",
        }).totalMatches,
      ).toBe(0);
    });

    it("respects requested result limits", () => {
      const result = service.searchDocumentation({
        projectId: "payment-service",
        query: "payment",
        limit: 1,
      });

      expect(result.documents).toHaveLength(1);
      expect(result.totalMatches).toBe(2);
    });

    it("enforces configured result limits", () => {
      const restricted = new EngineeringToolService(
        new WorkspaceRepository(workspaceFixture),
        loadConfig({ MCP_MAX_SEARCH_RESULTS: "1" }),
      );

      const result = restricted.searchDocumentation({
        projectId: "payment-service",
        query: "payment",
        limit: 100,
      });

      expect(result.documents).toHaveLength(1);
      expect(result.totalMatches).toBe(2);
    });

    it("rejects unknown projects", () => {
      expect(() =>
        service.searchDocumentation({
          projectId: "unknown",
          query: "payment",
        }),
      ).toThrow(ProjectNotFoundError);
    });
  });

  describe("getProjectSummary", () => {
    it("returns project information and record counts", () => {
      expect(service.getProjectSummary("payment-service")).toEqual({
        project: workspaceFixture.projects[0],
        documentCount: 2,
        testCount: 3,
      });
    });

    it("rejects unknown projects", () => {
      expect(() => service.getProjectSummary("unknown")).toThrow(ProjectNotFoundError);
    });
  });

  describe("analyseTestResults", () => {
    it("calculates mixed test outcomes correctly", () => {
      expect(service.analyseTestResults("payment-service")).toEqual({
        projectId: "payment-service",
        total: 3,
        passed: 1,
        failed: 1,
        skipped: 1,
        passRate: 50,
        totalDurationMs: 205,
      });
    });

    it("calculates a complete pass rate", () => {
      expect(service.analyseTestResults("identity-service").passRate).toBe(100);
    });

    it("returns null when no tests exist", () => {
      const empty = new EngineeringToolService(
        new WorkspaceRepository({
          ...workspaceFixture,
          testResults: [],
        }),
        loadConfig({}),
      );

      expect(empty.analyseTestResults("payment-service")).toEqual({
        projectId: "payment-service",
        total: 0,
        passed: 0,
        failed: 0,
        skipped: 0,
        passRate: null,
        totalDurationMs: 0,
      });
    });

    it("returns null when every test is skipped", () => {
      const skipped = new EngineeringToolService(
        new WorkspaceRepository({
          ...workspaceFixture,
          testResults: workspaceFixture.testResults.filter((result) => result.status === "skipped"),
        }),
        loadConfig({}),
      );

      expect(skipped.analyseTestResults("payment-service").passRate).toBeNull();
    });

    it("returns zero when every executed test fails", () => {
      const failed = new EngineeringToolService(
        new WorkspaceRepository({
          ...workspaceFixture,
          testResults: workspaceFixture.testResults.filter((result) => result.status === "failed"),
        }),
        loadConfig({}),
      );

      expect(failed.analyseTestResults("payment-service").passRate).toBe(0);
    });

    it("rejects unknown projects", () => {
      expect(() => service.analyseTestResults("unknown")).toThrow(ProjectNotFoundError);
    });
  });

  describe("getTestFailures", () => {
    it("returns failed tests only", () => {
      expect(
        service.getTestFailures({
          projectId: "payment-service",
        }),
      ).toEqual({
        failures: [workspaceFixture.testResults[1]],
        totalFailures: 1,
      });
    });

    it("returns empty results when no tests failed", () => {
      expect(
        service.getTestFailures({
          projectId: "identity-service",
        }),
      ).toEqual({
        failures: [],
        totalFailures: 0,
      });
    });

    it("enforces configured failure result limits", () => {
      const failure = workspaceFixture.testResults[1]!;

      const restricted = new EngineeringToolService(
        new WorkspaceRepository({
          ...workspaceFixture,
          testResults: [failure, { ...failure, id: "additional-failure" }],
        }),
        loadConfig({ MCP_MAX_SEARCH_RESULTS: "1" }),
      );

      const result = restricted.getTestFailures({
        projectId: "payment-service",
        limit: 100,
      });

      expect(result.failures).toHaveLength(1);
      expect(result.totalFailures).toBe(2);
    });

    it("rejects unknown projects", () => {
      expect(() => service.getTestFailures({ projectId: "unknown" })).toThrow(ProjectNotFoundError);
    });
  });
});

describe("EngineeringToolService permissions", () => {
  const repository = new WorkspaceRepository(workspaceFixture);

  const service = new EngineeringToolService(
    repository,
    loadConfig({
      MCP_ALLOWED_PROJECT_IDS: "payment-service",
    }),
  );

  it("lists only permitted projects", () => {
    const result = service.listProjects();

    expect(result.projects.map((project) => project.id)).toEqual(["payment-service"]);
  });

  it("allows access to permitted project summaries", () => {
    expect(service.getProjectSummary("payment-service").project.id).toBe("payment-service");
  });

  it("denies access to restricted project summaries", () => {
    expect(() => service.getProjectSummary("identity-service")).toThrow("Project not found.");
  });

  it("denies documentation searches for restricted projects", () => {
    expect(() =>
      service.searchDocumentation({
        projectId: "identity-service",
        query: "authentication",
      }),
    ).toThrow("Project not found.");
  });

  it("denies test analysis for restricted projects", () => {
    expect(() => service.analyseTestResults("identity-service")).toThrow("Project not found.");
  });

  it("denies test failure retrieval for restricted projects", () => {
    expect(() =>
      service.getTestFailures({
        projectId: "identity-service",
      }),
    ).toThrow("Project not found.");
  });

  it("conceals whether a restricted project exists", () => {
    expect(() => service.getProjectSummary("unknown-service")).toThrow("Project not found.");

    expect(() => service.getProjectSummary("identity-service")).toThrow("Project not found.");
  });

  it("returns no projects under a deny-all policy", () => {
    const restrictedService = new EngineeringToolService(
      repository,
      loadConfig({
        MCP_ALLOWED_PROJECT_IDS: "",
      }),
    );

    expect(restrictedService.listProjects()).toEqual({
      projects: [],
    });
  });
});
