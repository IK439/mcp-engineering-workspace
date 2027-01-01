import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { McpServer } from "@modelcontextprotocol/server";
import { loadConfig } from "../../src/config.js";
import { WorkspaceRepository } from "../../src/data/repository.js";
import { workspaceFixture } from "../../src/data/fixtures.js";
import { EngineeringToolService } from "../../src/tools/service.js";
import { registerEngineeringTools } from "../../src/tools/register.js";
import { ExecutionController } from "../../src/resilience/execution.js";

describe("registerEngineeringTools", () => {
  let server: McpServer;
  let client: Client;
  let service: EngineeringToolService;

  beforeEach(async () => {
    service = new EngineeringToolService(new WorkspaceRepository(workspaceFixture), loadConfig({}));

    server = new McpServer({
      name: "test-server",
      version: "1.0.0",
    });

    registerEngineeringTools(server, service, new ExecutionController(loadConfig({})));

    client = new Client({
      name: "test-client",
      version: "1.0.0",
    });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await server.connect(serverTransport);
    await client.connect(clientTransport);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await client.close();
    await server.close();
  });

  describe("tool discovery", () => {
    it("advertises all five engineering tools", async () => {
      const result = await client.listTools();

      expect(result.tools.map((tool) => tool.name).toSorted()).toEqual([
        "analyse_test_results",
        "get_project_summary",
        "get_test_failures",
        "list_projects",
        "search_documentation",
      ]);
    });

    it("advertises input and output schemas", async () => {
      const result = await client.listTools();

      for (const tool of result.tools) {
        expect(tool.inputSchema.type).toBe("object");
        expect(tool.outputSchema?.type).toBe("object");
      }
    });

    it("advertises read-only annotations", async () => {
      const result = await client.listTools();

      for (const tool of result.tools) {
        expect(tool.annotations).toMatchObject({
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        });
      }
    });
  });

  describe("tool invocation", () => {
    it("lists projects", async () => {
      const result = await client.callTool({
        name: "list_projects",
        arguments: {},
      });

      expect(result.isError).not.toBe(true);

      expect(result.structuredContent).toEqual({
        projects: workspaceFixture.projects,
      });

      expect(result.content).toEqual([
        {
          type: "text",
          text: JSON.stringify({
            projects: workspaceFixture.projects,
          }),
        },
      ]);
    });

    it("searches project documentation", async () => {
      const result = await client.callTool({
        name: "search_documentation",
        arguments: {
          projectId: "payment-service",
          query: "idempotency",
        },
      });

      expect(result.isError).not.toBe(true);

      expect(result.structuredContent).toEqual({
        documents: [workspaceFixture.documents[0]],
        totalMatches: 1,
      });
    });

    it("retrieves project summaries", async () => {
      const result = await client.callTool({
        name: "get_project_summary",
        arguments: {
          projectId: "payment-service",
        },
      });

      expect(result.isError).not.toBe(true);

      expect(result.structuredContent).toEqual({
        project: workspaceFixture.projects[0],
        documentCount: 2,
        testCount: 3,
      });
    });

    it("analyses test results", async () => {
      const result = await client.callTool({
        name: "analyse_test_results",
        arguments: {
          projectId: "payment-service",
        },
      });

      expect(result.isError).not.toBe(true);

      expect(result.structuredContent).toEqual({
        projectId: "payment-service",
        total: 3,
        passed: 1,
        failed: 1,
        skipped: 1,
        passRate: 50,
        totalDurationMs: 205,
      });
    });

    it("retrieves failed tests", async () => {
      const result = await client.callTool({
        name: "get_test_failures",
        arguments: {
          projectId: "payment-service",
        },
      });

      expect(result.isError).not.toBe(true);

      expect(result.structuredContent).toEqual({
        failures: [workspaceFixture.testResults[1]],
        totalFailures: 1,
      });
    });
  });

  describe("failure handling", () => {
    it.each([
      ["search_documentation", { projectId: "unknown", query: "payment" }],
      ["get_project_summary", { projectId: "unknown" }],
      ["analyse_test_results", { projectId: "unknown" }],
      ["get_test_failures", { projectId: "unknown" }],
    ] as const)("handles unknown projects in %s", async (name, args) => {
      const result = await client.callTool({
        name,
        arguments: args,
      });

      expect(result.isError).toBe(true);

      expect(result.content).toEqual([
        {
          type: "text",
          text: "Project not found.",
        },
      ]);

      expect(result.structuredContent).toBeUndefined();
    });

    it("conceals unexpected internal errors", async () => {
      vi.spyOn(service, "listProjects").mockImplementation(() => {
        throw new Error("Sensitive internal information");
      });

      const result = await client.callTool({
        name: "list_projects",
        arguments: {},
      });

      expect(result.isError).toBe(true);

      expect(result.content).toEqual([
        {
          type: "text",
          text: "Tool execution failed.",
        },
      ]);

      expect(JSON.stringify(result)).not.toContain("Sensitive internal information");
    });

    it("rejects invalid tool arguments", async () => {
      const spy = vi.spyOn(service, "searchDocumentation");

      const result = await client.callTool({
        name: "search_documentation",
        arguments: {
          projectId: "payment-service",
          query: "",
        },
      });

      expect(result.isError).toBe(true);
      expect(spy).not.toHaveBeenCalled();
    });

    it("continues operating after a tool failure", async () => {
      const failure = await client.callTool({
        name: "get_project_summary",
        arguments: {
          projectId: "unknown",
        },
      });

      expect(failure.isError).toBe(true);

      const success = await client.callTool({
        name: "list_projects",
        arguments: {},
      });

      expect(success.isError).not.toBe(true);

      expect(success.structuredContent).toEqual({
        projects: workspaceFixture.projects,
      });
    });
  });
});
