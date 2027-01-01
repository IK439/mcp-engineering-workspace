import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.js";
import { workspaceFixture } from "./data/fixtures.js";
import { WorkspaceRepository } from "./data/repository.js";
import { startStdio } from "./transports/stdio.js";
import { startHttp } from "./transports/http.js";
import type { FastifyInstance } from "fastify";
import { logEvent } from "./observability/logger.js";

export function registerShutdownHandlers(app: FastifyInstance): void {
  let shuttingDown = false;

  const shutdown = async (): Promise<void> => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;

    try {
      await app.close();
    } catch {
      logEvent("http_shutdown_failed");
      process.exitCode = 1;
    } finally {
      process.removeListener("SIGINT", shutdown);
      process.removeListener("SIGTERM", shutdown);
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

export async function main(): Promise<void> {
  const config = loadConfig();
  const repository = new WorkspaceRepository(workspaceFixture);

  if (config.transport === "stdio") {
    startStdio(repository, config);
    return;
  }

  const app = await startHttp(repository, config);

  registerShutdownHandlers(app);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    console.error("Failed to start MCP server.");
    process.exitCode = 1;
  });
}
