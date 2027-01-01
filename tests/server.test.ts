import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import type { McpServer } from "@modelcontextprotocol/server";
import { createServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { WorkspaceRepository } from "../src/data/repository.js";
import { workspaceFixture } from "../src/data/fixtures.js";

describe("createServer", () => {
  let server: McpServer;
  let client: Client;

  beforeEach(async () => {
    server = createServer(
      new WorkspaceRepository(workspaceFixture),
      loadConfig({
        MCP_MAX_SEARCH_RESULTS: "1",
      }),
    );

    client = new Client({
      name: "test-client",
      version: "1.0.0",
    });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await server.connect(serverTransport);
    await client.connect(clientTransport);
  });

  afterEach(async () => {
    await client.close();
    await server.close();
  });

  it("advertises the correct server identity", () => {
    expect(client.getServerVersion()).toMatchObject({
      name: "mcp-engineering-workspace",
      version: "1.0.0",
    });
  });

  it("advertises tool capabilities", () => {
    expect(client.getServerCapabilities()?.tools).toBeDefined();
  });

  it("advertises resource capabilities", () => {
    expect(client.getServerCapabilities()?.resources).toBeDefined();
  });

  it("advertises prompt capabilities", () => {
    expect(client.getServerCapabilities()?.prompts).toBeDefined();
  });

  it("registers all engineering resource templates", async () => {
    const result = await client.listResourceTemplates();

    expect(result.resourceTemplates).toHaveLength(3);
  });

  it("registers all engineering prompts", async () => {
    const result = await client.listPrompts();

    expect(result.prompts).toHaveLength(3);
  });

  it("registers all engineering tools", async () => {
    const result = await client.listTools();

    expect(result.tools).toHaveLength(5);
  });

  it("connects tools to the supplied repository", async () => {
    const result = await client.callTool({
      name: "list_projects",
      arguments: {},
    });

    expect(result.structuredContent).toEqual({
      projects: workspaceFixture.projects,
    });
  });

  it("enforces the supplied configuration", async () => {
    const result = await client.callTool({
      name: "search_documentation",
      arguments: {
        projectId: "payment-service",
        query: "payment",
        limit: 100,
      },
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toEqual({
      documents: [workspaceFixture.documents[0]],
      totalMatches: 2,
    });
  });
});

describe("server permission enforcement", () => {
  it("enforces permissions across tools, resources and prompts", async () => {
    const repository = new WorkspaceRepository(workspaceFixture);

    const config = loadConfig({
      MCP_ALLOWED_PROJECT_IDS: "payment-service",
    });

    const server = createServer(repository, config);

    const client = new Client({
      name: "permission-test-client",
      version: "1.0.0",
    });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      const projects = await client.callTool({
        name: "list_projects",
        arguments: {},
      });

      expect(projects.structuredContent).toEqual({
        projects: [workspaceFixture.projects[0]],
      });

      const restrictedProject = await client.callTool({
        name: "get_project_summary",
        arguments: {
          projectId: "identity-service",
        },
      });

      expect(restrictedProject.isError).toBe(true);

      await expect(
        client.readResource({
          uri: "workspace://projects/identity-service/documentation",
        }),
      ).rejects.toThrow("Project not found.");

      await expect(
        client.getPrompt({
          name: "review_architecture",
          arguments: {
            projectId: "identity-service",
          },
        }),
      ).rejects.toThrow("Project not found.");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
