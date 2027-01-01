import { workspaceSchema } from "./schemas.js";
import type { Project, Document, TestResult } from "./schemas.js";

export class WorkspaceRepository {
  private readonly projects = new Map<string, Readonly<Project>>();
  private readonly documents = new Map<string, Readonly<Document>>();
  private readonly testResults = new Map<string, Readonly<TestResult>>();

  private readonly documentsByProject = new Map<string, Readonly<Document>[]>();
  private readonly testResultsByProject = new Map<string, Readonly<TestResult>[]>();

  constructor(data: unknown) {
    const workspace = workspaceSchema.parse(data);

    for (const project of workspace.projects) {
      if (this.projects.has(project.id)) {
        throw new Error("Duplicate project identifier.");
      }

      this.projects.set(project.id, Object.freeze(project));
    }

    for (const document of workspace.documents) {
      if (this.documents.has(document.id)) {
        throw new Error("Duplicate document identifier.");
      }

      if (!this.projects.has(document.projectId)) {
        throw new Error("Document references an unknown project.");
      }

      const record = Object.freeze(document);

      this.documents.set(record.id, record);
      this.addToIndex(this.documentsByProject, record.projectId, record);
    }

    for (const result of workspace.testResults) {
      if (this.testResults.has(result.id)) {
        throw new Error("Duplicate test result identifier.");
      }

      if (!this.projects.has(result.projectId)) {
        throw new Error("Test result references an unknown project.");
      }

      if (result.status === "failed" && result.error === undefined) {
        throw new Error("Failed test result requires an error.");
      }

      if (result.status !== "failed" && result.error !== undefined) {
        throw new Error("Non-failed test result cannot contain an error.");
      }

      const record = Object.freeze(result);

      this.testResults.set(record.id, record);
      this.addToIndex(this.testResultsByProject, record.projectId, record);
    }
  }

  listProjects(): ReadonlyArray<Readonly<Project>> {
    return Array.from(this.projects.values());
  }

  getProject(id: string): Readonly<Project> | undefined {
    return this.projects.get(id);
  }

  getDocument(id: string): Readonly<Document> | undefined {
    return this.documents.get(id);
  }

  listDocuments(projectId: string): ReadonlyArray<Readonly<Document>> {
    return [...(this.documentsByProject.get(projectId) ?? [])];
  }

  listTestResults(projectId: string): ReadonlyArray<Readonly<TestResult>> {
    return [...(this.testResultsByProject.get(projectId) ?? [])];
  }

  private addToIndex<T>(index: Map<string, T[]>, key: string, record: T): void {
    const records = index.get(key);

    if (records === undefined) {
      index.set(key, [record]);
    } else {
      records.push(record);
    }
  }
}
