import { ResourceTemplate } from "@modelcontextprotocol/server";
import type { McpServer } from "@modelcontextprotocol/server";
import type { WorkspaceRepository } from "../data/repository.js";
import { ProjectPermissions } from "../security/permissions.js";
import type { ExecutionController } from "../resilience/execution.js";

export function registerEngineeringResources(
  server: McpServer,
  repository: WorkspaceRepository,
  permissions: ProjectPermissions,
  controller: ExecutionController,
): void {
  server.registerResource(
    "project-documentation",
    new ResourceTemplate("workspace://projects/{projectId}/documentation", { list: undefined }),
    {
      title: "Project Documentation",
      description: "Documentation and runbooks for an engineering project.",
      mimeType: "application/json",
    },
    (uri, { projectId }) =>
      controller.execute(async (signal) => {
        signal.throwIfAborted();
        const project = repository.getProject(String(projectId));

        if (project === undefined || !permissions.canAccessProject(project.id)) {
          throw new Error("Project not found.");
        }

        const documents = repository
          .listDocuments(project.id)
          .filter((document) => document.category !== "architecture");

        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(documents),
            },
          ],
        };
      }),
  );

  server.registerResource(
    "project-architecture",
    new ResourceTemplate("workspace://projects/{projectId}/architecture", { list: undefined }),
    {
      title: "Project Architecture",
      description: "Architecture records for an engineering project.",
      mimeType: "application/json",
    },
    (uri, { projectId }) =>
      controller.execute(async (signal) => {
        signal.throwIfAborted();
        const project = repository.getProject(String(projectId));

        if (project === undefined || !permissions.canAccessProject(project.id)) {
          throw new Error("Project not found.");
        }

        const documents = repository
          .listDocuments(project.id)
          .filter((document) => document.category === "architecture");

        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(documents),
            },
          ],
        };
      }),
  );

  server.registerResource(
    "project-test-report",
    new ResourceTemplate("workspace://projects/{projectId}/test-report", { list: undefined }),
    {
      title: "Project Test Report",
      description: "Test execution records for an engineering project.",
      mimeType: "application/json",
    },
    (uri, { projectId }) =>
      controller.execute(async (signal) => {
        signal.throwIfAborted();
        const project = repository.getProject(String(projectId));

        if (project === undefined || !permissions.canAccessProject(project.id)) {
          throw new Error("Project not found.");
        }

        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(repository.listTestResults(project.id)),
            },
          ],
        };
      }),
  );
}
