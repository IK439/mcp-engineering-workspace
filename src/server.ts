import { McpServer } from "@modelcontextprotocol/server";
import type { AppConfig } from "./config.js";
import type { WorkspaceRepository } from "./data/repository.js";
import { EngineeringToolService } from "./tools/service.js";
import { registerEngineeringTools } from "./tools/register.js";
import { registerEngineeringResources } from "./resources/register.js";
import { registerEngineeringPrompts } from "./prompts/register.js";
import { ProjectPermissions } from "./security/permissions.js";
import { ExecutionController } from "./resilience/execution.js";

export function createServer(
  repository: WorkspaceRepository,
  config: AppConfig,
  controller: ExecutionController = new ExecutionController(config),
): McpServer {
  const server = new McpServer(
    {
      name: "mcp-engineering-workspace",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
        prompts: { listChanged: false },
      },
    },
  );

  const permissions = new ProjectPermissions(config.allowedProjectIds);
  const service = new EngineeringToolService(repository, config);

  registerEngineeringTools(server, service, controller);
  registerEngineeringResources(server, repository, permissions, controller);
  registerEngineeringPrompts(server, repository, permissions, controller);

  return server;
}
