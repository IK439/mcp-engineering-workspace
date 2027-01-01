import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import type { FastifyInstance } from "fastify";
import { loadConfig } from "../../src/config.js";
import { workspaceFixture } from "../../src/data/fixtures.js";
import { WorkspaceRepository } from "../../src/data/repository.js";
import { createHttpApp, startHttp } from "../../src/transports/http.js";

describe("HTTP transport", () => {
  const token = "a".repeat(43);

  const config = loadConfig({
    MCP_TRANSPORT: "http",
    MCP_AUTH_TOKEN: token,
  });
  const repository = new WorkspaceRepository(workspaceFixture);

  let app: FastifyInstance;

  beforeEach(() => {
    app = createHttpApp(repository, config);
  });

  afterEach(async () => {
    await app.close();
  });

  it("creates a Fastify application", async () => {
    await app.ready();

    expect(app.hasRoute({ method: "POST", url: "/mcp" })).toBe(true);
    expect(app.hasRoute({ method: "GET", url: "/mcp" })).toBe(true);
    expect(app.hasRoute({ method: "DELETE", url: "/mcp" })).toBe(true);
  });

  it("rejects an untrusted host", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/mcp",
      headers: {
        host: "untrusted.example",
        authorization: `Bearer ${token}`,
      },
      payload: {},
    });

    expect(response.statusCode).toBe(403);
  });

  it("rejects an untrusted origin", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/mcp",
      headers: {
        host: config.host,
        authorization: `Bearer ${token}`,
        origin: "https://untrusted.example",
      },
      payload: {},
    });

    expect(response.statusCode).toBe(403);
  });

  it("rejects oversized request bodies", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/mcp",
      headers: {
        host: config.host,
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      payload: {
        data: "a".repeat(config.maxRequestBytes),
      },
    });

    expect(response.statusCode).toBe(413);
  });

  it("rejects unknown routes", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/unknown",
      headers: {
        host: config.host,
        authorization: `Bearer ${token}`,
      },
    });

    expect(response.statusCode).toBe(404);
  });

  it("starts an HTTP listener and serves MCP requests", async () => {
    const server = await startHttp(repository, {
      ...config,
      port: 0,
    });

    const client = new Client({
      name: "http-test-client",
      version: "1.0.0",
    });

    try {
      const address = server.server.address();

      if (address === null || typeof address === "string") {
        throw new Error("HTTP listener address unavailable.");
      }

      const transport = new StreamableHTTPClientTransport(
        new URL(`http://${config.host}:${address.port}/mcp`),
        {
          requestInit: {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        },
      );

      await client.connect(transport);

      expect(client.getServerVersion()).toEqual({
        name: "mcp-engineering-workspace",
        version: "1.0.0",
      });

      const tools = await client.listTools();
      expect(tools.tools).toHaveLength(5);

      const result = await client.callTool({
        name: "list_projects",
        arguments: {},
      });

      expect(result.structuredContent).toEqual({
        projects: workspaceFixture.projects,
      });

      const resources = await client.listResourceTemplates();
      expect(resources.resourceTemplates).toHaveLength(3);

      const prompts = await client.listPrompts();
      expect(prompts.prompts).toHaveLength(3);
    } finally {
      try {
        await client.close();
      } finally {
        await server.close();
      }
    }
  });

  it("rejects requests without authentication", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/mcp",
      headers: {
        host: config.host,
      },
      payload: {},
    });

    expect(response.statusCode).toBe(401);
    expect(response.headers["www-authenticate"]).toBe("Bearer");
    expect(response.json()).toEqual({ error: "Unauthorized" });
  });

  it.each(["Bearer invalid-token", "Basic credentials", "Bearer", "Bearer invalid token"])(
    "rejects invalid authorization: %s",
    async (authorization) => {
      const response = await app.inject({
        method: "POST",
        url: "/mcp",
        headers: {
          host: config.host,
          authorization,
        },
        payload: {},
      });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ error: "Unauthorized" });
    },
  );

  it("rejects authentication before parsing oversized bodies", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/mcp",
      headers: {
        host: config.host,
        "content-type": "application/json",
      },
      payload: {
        data: "a".repeat(config.maxRequestBytes),
      },
    });

    expect(response.statusCode).toBe(401);
  });

  it("fails closed when no authentication token is configured", async () => {
    const unsecuredApp = createHttpApp(repository, loadConfig({}));

    try {
      const response = await unsecuredApp.inject({
        method: "POST",
        url: "/mcp",
        headers: {
          host: config.host,
          authorization: `Bearer ${token}`,
        },
        payload: {},
      });

      expect(response.statusCode).toBe(401);
    } finally {
      await unsecuredApp.close();
    }
  });
});
