import type { McpServer } from "@modelcontextprotocol/server";
import { EngineeringToolService, ProjectNotFoundError } from "./service.js";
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
} from "./schemas.js";
import { ExecutionController, ServerBusyError } from "../resilience/execution.js";
import { RequestTimeoutError } from "../resilience/timeout.js";
import { ResponseSizeError } from "../resilience/response.js";

const readOnlyAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

async function executeTool<T extends Record<string, unknown>>(
  controller: ExecutionController,
  operation: () => T,
) {
  try {
    return await controller.execute(async (signal) => {
      signal.throwIfAborted();

      const output = operation();

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(output),
          },
        ],
        structuredContent: output,
      };
    });
  } catch (error) {
    const message =
      error instanceof ProjectNotFoundError ||
      error instanceof ServerBusyError ||
      error instanceof RequestTimeoutError ||
      error instanceof ResponseSizeError
        ? error.message
        : "Tool execution failed.";

    return {
      content: [{ type: "text" as const, text: message }],
      isError: true as const,
    };
  }
}

export function registerEngineeringTools(
  server: McpServer,
  service: EngineeringToolService,
  controller: ExecutionController,
): void {
  server.registerTool(
    "list_projects",
    {
      title: "List Projects",
      description: "List available engineering projects.",
      inputSchema: listProjectsInputSchema,
      outputSchema: listProjectsOutputSchema,
      annotations: readOnlyAnnotations,
    },
    () => executeTool(controller, () => service.listProjects()),
  );

  server.registerTool(
    "search_documentation",
    {
      title: "Search Documentation",
      description: "Search engineering documentation within a project.",
      inputSchema: searchDocumentationInputSchema,
      outputSchema: searchDocumentationOutputSchema,
      annotations: readOnlyAnnotations,
    },
    (input) => executeTool(controller, () => service.searchDocumentation(input)),
  );

  server.registerTool(
    "get_project_summary",
    {
      title: "Get Project Summary",
      description: "Retrieve project information and engineering record counts.",
      inputSchema: projectInputSchema,
      outputSchema: projectSummaryOutputSchema,
      annotations: readOnlyAnnotations,
    },
    ({ projectId }) => executeTool(controller, () => service.getProjectSummary(projectId)),
  );

  server.registerTool(
    "analyse_test_results",
    {
      title: "Analyse Test Results",
      description: "Calculate test outcomes, pass rate and execution duration.",
      inputSchema: projectInputSchema,
      outputSchema: testAnalysisOutputSchema,
      annotations: readOnlyAnnotations,
    },
    ({ projectId }) => executeTool(controller, () => service.analyseTestResults(projectId)),
  );

  server.registerTool(
    "get_test_failures",
    {
      title: "Get Test Failures",
      description: "Retrieve failed tests and their associated error messages.",
      inputSchema: testFailuresInputSchema,
      outputSchema: testFailuresOutputSchema,
      annotations: readOnlyAnnotations,
    },
    (input) => executeTool(controller, () => service.getTestFailures(input)),
  );
}
