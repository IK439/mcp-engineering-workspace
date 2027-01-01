import { serveStdio } from "@modelcontextprotocol/server/stdio";
import type { AppConfig } from "../config.js";
import type { WorkspaceRepository } from "../data/repository.js";
import { createServer } from "../server.js";
import { ExecutionController } from "../resilience/execution.js";

export function startStdio(repository: WorkspaceRepository, config: AppConfig): void {
  const controller = new ExecutionController(config);

  serveStdio(() => createServer(repository, config, controller));
}
