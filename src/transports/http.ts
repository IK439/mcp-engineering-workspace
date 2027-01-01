import { createMcpFastifyApp } from "@modelcontextprotocol/fastify";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { toNodeHandler } from "@modelcontextprotocol/node";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config.js";
import type { WorkspaceRepository } from "../data/repository.js";
import { createServer } from "../server.js";
import { authenticateBearerToken } from "../security/auth.js";
import { ExecutionController } from "../resilience/execution.js";
import { logEvent } from "../observability/logger.js";

export function createHttpApp(repository: WorkspaceRepository, config: AppConfig): FastifyInstance {
  const app = createMcpFastifyApp({
    host: config.host,
    allowedHosts: [config.host],
    allowedOrigins: [config.host],
  });

  const authToken = config.authToken;

  app.addHook("onRequest", async (request, reply) => {
    if (
      authToken === undefined ||
      !authenticateBearerToken(request.headers.authorization, authToken)
    ) {
      return reply.header("WWW-Authenticate", "Bearer").code(401).send({ error: "Unauthorized" });
    }
  });

  const controller = new ExecutionController(config);

  const handler = createMcpHandler(() => createServer(repository, config, controller), {
    legacy: "stateless",
    responseMode: "auto",
    maxRequestBodySize: config.maxRequestBytes,
  });

  const nodeHandler = toNodeHandler(handler, {
    maxRequestBodySize: config.maxRequestBytes,
  });

  app.route({
    method: ["GET", "POST", "DELETE"],
    url: "/mcp",
    bodyLimit: config.maxRequestBytes,
    handler: async (request, reply) => {
      reply.hijack();

      await nodeHandler(
        {
          method: request.method,
          url: request.url,
          headers: request.headers,
          [Symbol.asyncIterator]: request.raw[Symbol.asyncIterator].bind(request.raw),
        },
        reply.raw,
        request.body,
      );
    },
  });

  app.addHook("preClose", async () => {
    await handler.close();
  });

  app.addHook("onClose", async () => {
    logEvent("http_server_stopped", controller.getMetrics());
  });

  return app;
}

export async function startHttp(
  repository: WorkspaceRepository,
  config: AppConfig,
): Promise<FastifyInstance> {
  const app = createHttpApp(repository, config);

  await app.listen({
    host: config.host,
    port: config.port,
  });

  logEvent("http_server_started", {
    host: config.host,
    port: config.port,
  });

  return app;
}
