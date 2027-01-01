import { beforeEach, describe, expect, it } from "vitest";
import { WorkspaceRepository } from "../../src/data/repository.js";
import { workspaceFixture } from "../../src/data/fixtures.js";
import type { Workspace } from "../../src/data/schemas.js";

describe("WorkspaceRepository", () => {
  let data: Workspace;
  let repository: WorkspaceRepository;

  beforeEach(() => {
    data = structuredClone(workspaceFixture);
    repository = new WorkspaceRepository(data);
  });

  describe("dataset validation", () => {
    it("rejects invalid datasets", () => {
      expect(() => new WorkspaceRepository(null)).toThrow();
    });

    it("accepts an empty workspace", () => {
      const empty = new WorkspaceRepository({
        projects: [],
        documents: [],
        testResults: [],
      });

      expect(empty.listProjects()).toEqual([]);
    });

    it("rejects duplicate project identifiers", () => {
      data.projects.push({ ...data.projects[0]! });

      expect(() => new WorkspaceRepository(data)).toThrow("Duplicate project identifier.");
    });

    it("rejects duplicate document identifiers", () => {
      data.documents.push({ ...data.documents[0]! });

      expect(() => new WorkspaceRepository(data)).toThrow("Duplicate document identifier.");
    });

    it("rejects duplicate test result identifiers", () => {
      data.testResults.push({ ...data.testResults[0]! });

      expect(() => new WorkspaceRepository(data)).toThrow("Duplicate test result identifier.");
    });

    it("rejects documents referencing unknown projects", () => {
      data.documents[0]!.projectId = "unknown-project";

      expect(() => new WorkspaceRepository(data)).toThrow(
        "Document references an unknown project.",
      );
    });

    it("rejects test results referencing unknown projects", () => {
      data.testResults[0]!.projectId = "unknown-project";

      expect(() => new WorkspaceRepository(data)).toThrow(
        "Test result references an unknown project.",
      );
    });

    it("rejects failed tests without errors", () => {
      data.testResults[0]!.status = "failed";

      expect(() => new WorkspaceRepository(data)).toThrow("Failed test result requires an error.");
    });

    it.each(["passed", "skipped"] as const)("rejects %s tests containing errors", (status) => {
      data.testResults[0]!.status = status;
      data.testResults[0]!.error = "Unexpected error";

      expect(() => new WorkspaceRepository(data)).toThrow(
        "Non-failed test result cannot contain an error.",
      );
    });
  });

  describe("project retrieval", () => {
    it("lists all projects", () => {
      expect(repository.listProjects()).toEqual(data.projects);
    });

    it("retrieves a project by identifier", () => {
      expect(repository.getProject("payment-service")).toEqual(data.projects[0]);
    });

    it("returns undefined for an unknown project", () => {
      expect(repository.getProject("unknown")).toBeUndefined();
    });
  });

  describe("document retrieval", () => {
    it("retrieves a document by identifier", () => {
      expect(repository.getDocument("payment-overview")).toEqual(data.documents[0]);
    });

    it("returns undefined for an unknown document", () => {
      expect(repository.getDocument("unknown")).toBeUndefined();
    });

    it("lists only documents belonging to the requested project", () => {
      expect(repository.listDocuments("payment-service")).toEqual(
        data.documents.filter((document) => document.projectId === "payment-service"),
      );
    });

    it("returns no documents for an unknown project", () => {
      expect(repository.listDocuments("unknown")).toEqual([]);
    });
  });

  describe("test result retrieval", () => {
    it("lists only test results belonging to the requested project", () => {
      expect(repository.listTestResults("payment-service")).toEqual(
        data.testResults.filter((result) => result.projectId === "payment-service"),
      );
    });

    it("returns no test results for an unknown project", () => {
      expect(repository.listTestResults("unknown")).toEqual([]);
    });
  });

  describe("data protection", () => {
    it("freezes stored projects", () => {
      expect(Object.isFrozen(repository.getProject("payment-service"))).toBe(true);
    });

    it("freezes stored documents", () => {
      expect(Object.isFrozen(repository.getDocument("payment-overview"))).toBe(true);
    });

    it("freezes stored test results", () => {
      expect(Object.isFrozen(repository.listTestResults("payment-service")[0])).toBe(true);
    });

    it("prevents modification of stored records", () => {
      const project = repository.getProject("payment-service")!;

      expect(Reflect.set(project, "name", "Modified")).toBe(false);
      expect(project.name).toBe("Payment Service");
    });

    it("isolates stored records from the original dataset", () => {
      data.projects[0]!.name = "Modified";
      data.documents[0]!.content = "Modified";
      data.testResults[0]!.durationMs = 999;

      expect(repository.getProject("payment-service")?.name).toBe("Payment Service");

      expect(repository.getDocument("payment-overview")?.content).toBe(
        workspaceFixture.documents[0]!.content,
      );

      expect(repository.listTestResults("payment-service")[0]?.durationMs).toBe(120);
    });

    it("returns independent project collections", () => {
      expect(repository.listProjects()).not.toBe(repository.listProjects());
    });

    it("returns independent document collections", () => {
      expect(repository.listDocuments("payment-service")).not.toBe(
        repository.listDocuments("payment-service"),
      );
    });

    it("returns independent test result collections", () => {
      expect(repository.listTestResults("payment-service")).not.toBe(
        repository.listTestResults("payment-service"),
      );
    });
  });
});
