import { ProjectPermissions } from "../security/permissions.js";
import type { z } from "zod";
import type { AppConfig } from "../config.js";
import type { WorkspaceRepository } from "../data/repository.js";
import type {
  listProjectsOutputSchema,
  searchDocumentationInputSchema,
  searchDocumentationOutputSchema,
  projectSummaryOutputSchema,
  testAnalysisOutputSchema,
  testFailuresInputSchema,
  testFailuresOutputSchema,
} from "./schemas.js";

export class ProjectNotFoundError extends Error {
  constructor() {
    super("Project not found.");
    this.name = "ProjectNotFoundError";
  }
}

export class EngineeringToolService {
  private readonly permissions: ProjectPermissions;

  constructor(
    private readonly repository: WorkspaceRepository,
    private readonly config: AppConfig,
  ) {
    this.permissions = new ProjectPermissions(config.allowedProjectIds);
  }

  listProjects(): z.infer<typeof listProjectsOutputSchema> {
    return {
      projects: this.repository
        .listProjects()
        .filter((project) => this.permissions.canAccessProject(project.id)),
    };
  }

  searchDocumentation(
    input: z.infer<typeof searchDocumentationInputSchema>,
  ): z.infer<typeof searchDocumentationOutputSchema> {
    this.requireProject(input.projectId);

    const query = input.query.toLowerCase();
    const limit = this.resolveLimit(input.limit);

    const matches = this.repository
      .listDocuments(input.projectId)
      .filter(
        (document) =>
          document.title.toLowerCase().includes(query) ||
          document.content.toLowerCase().includes(query),
      );

    return {
      documents: matches.slice(0, limit),
      totalMatches: matches.length,
    };
  }

  getProjectSummary(projectId: string): z.infer<typeof projectSummaryOutputSchema> {
    const project = this.requireProject(projectId);

    return {
      project,
      documentCount: this.repository.listDocuments(projectId).length,
      testCount: this.repository.listTestResults(projectId).length,
    };
  }

  analyseTestResults(projectId: string): z.infer<typeof testAnalysisOutputSchema> {
    this.requireProject(projectId);

    const results = this.repository.listTestResults(projectId);

    let passed = 0;
    let failed = 0;
    let skipped = 0;
    let totalDurationMs = 0;

    for (const result of results) {
      switch (result.status) {
        case "passed":
          passed++;
          break;
        case "failed":
          failed++;
          break;
        case "skipped":
          skipped++;
          break;
      }

      totalDurationMs += result.durationMs;
    }

    const executed = passed + failed;

    return {
      projectId,
      total: results.length,
      passed,
      failed,
      skipped,
      passRate: executed === 0 ? null : (passed / executed) * 100,
      totalDurationMs,
    };
  }

  getTestFailures(
    input: z.infer<typeof testFailuresInputSchema>,
  ): z.infer<typeof testFailuresOutputSchema> {
    this.requireProject(input.projectId);

    const failures = this.repository
      .listTestResults(input.projectId)
      .filter((result) => result.status === "failed");

    return {
      failures: failures.slice(0, this.resolveLimit(input.limit)),
      totalFailures: failures.length,
    };
  }

  private requireProject(projectId: string) {
    const project = this.repository.getProject(projectId);

    if (project === undefined || !this.permissions.canAccessProject(projectId)) {
      throw new ProjectNotFoundError();
    }

    return project;
  }

  private resolveLimit(limit: number | undefined): number {
    return Math.min(limit ?? this.config.maxSearchResults, this.config.maxSearchResults);
  }
}
