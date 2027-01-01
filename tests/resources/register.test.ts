import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { McpServer } from "@modelcontextprotocol/server";
import { WorkspaceRepository } from "../../src/data/repository.js";
import { workspaceFixture } from "../../src/data/fixtures.js";
import { registerEngineeringResources } from "../../src/resources/register.js";
import { ProjectPermissions } from "../../src/security/permissions.js";
import { ExecutionController } from "../../src/resilience/execution.js";
import { loadConfig } from "../../src/config.js";

describe("registerEngineeringResources", () => {
  let server: McpServer;
  let client: Client;

  beforeEach(async () => {
    server = new McpServer({
      name: "test-server",
      version: "1.0.0",
    });

    const repository = new WorkspaceRepository(workspaceFixture);

    registerEngineeringResources(
      server,
      repository,
      new ProjectPermissions(null),
      new ExecutionController(loadConfig({})),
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

  it("advertises all three resource templates", async () => {
    const result = await client.listResourceTemplates();

    expect(result.resourceTemplates.map((template) => template.uriTemplate).toSorted()).toEqual([
      "workspace://projects/{projectId}/architecture",
      "workspace://projects/{projectId}/documentation",
      "workspace://projects/{projectId}/test-report",
    ]);
  });

  it("advertises JSON resource content", async () => {
    const result = await client.listResourceTemplates();

    for (const template of result.resourceTemplates) {
      expect(template.mimeType).toBe("application/json");
    }
  });

  it("returns no individually enumerated resources", async () => {
    const result = await client.listResources();

    expect(result.resources).toEqual([]);
  });

  it("retrieves project documentation without architecture records", async () => {
    const uri = "workspace://projects/payment-service/documentation";

    const result = await client.readResource({ uri });

    expect(result.contents).toEqual([
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify([workspaceFixture.documents[0]]),
      },
    ]);
  });

  it("includes project runbooks in documentation", async () => {
    const uri = "workspace://projects/identity-service/documentation";

    const result = await client.readResource({ uri });

    expect(result.contents).toEqual([
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify([workspaceFixture.documents[2]]),
      },
    ]);
  });

  it("retrieves architecture records only", async () => {
    const uri = "workspace://projects/payment-service/architecture";

    const result = await client.readResource({ uri });

    expect(result.contents).toEqual([
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify([workspaceFixture.documents[1]]),
      },
    ]);
  });

  it("returns empty architecture records when none exist", async () => {
    const uri = "workspace://projects/identity-service/architecture";

    const result = await client.readResource({ uri });

    expect(result.contents).toEqual([
      {
        uri,
        mimeType: "application/json",
        text: "[]",
      },
    ]);
  });

  it("retrieves test reports for the requested project only", async () => {
    const uri = "workspace://projects/payment-service/test-report";

    const result = await client.readResource({ uri });

    expect(result.contents).toEqual([
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify(
          workspaceFixture.testResults.filter((test) => test.projectId === "payment-service"),
        ),
      },
    ]);
  });

  it.each(["documentation", "architecture", "test-report"])(
    "rejects unknown projects for %s",
    async (resource) => {
      await expect(
        client.readResource({
          uri: `workspace://projects/unknown/${resource}`,
        }),
      ).rejects.toThrow("Project not found.");
    },
  );

  it("rejects unregistered resource addresses", async () => {
    await expect(
      client.readResource({
        uri: "workspace://projects/payment-service/secrets",
      }),
    ).rejects.toThrow();
  });

  it("rejects filesystem resource addresses", async () => {
    await expect(
      client.readResource({
        uri: "file:///etc/passwd",
      }),
    ).rejects.toThrow();
  });
});

describe("resource permissions", () => {
  it.each(["documentation", "architecture", "test-report"])(
    "enforces project permissions for %s",
    async (resource) => {
      const repository = new WorkspaceRepository(workspaceFixture);

      const server = new McpServer({
        name: "permission-test-server",
        version: "1.0.0",
      });

      registerEngineeringResources(
        server,
        repository,
        new ProjectPermissions(["payment-service"]),
        new ExecutionController(loadConfig({})),
      );

      const client = new Client({
        name: "permission-test-client",
        version: "1.0.0",
      });

      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

      try {
        await server.connect(serverTransport);
        await client.connect(clientTransport);

        const result = await client.readResource({
          uri: `workspace://projects/payment-service/${resource}`,
        });

        expect(result.contents).toHaveLength(1);

        await expect(
          client.readResource({
            uri: `workspace://projects/identity-service/${resource}`,
          }),
        ).rejects.toThrow("Project not found.");

        await expect(
          client.readResource({
            uri: `workspace://projects/unknown-service/${resource}`,
          }),
        ).rejects.toThrow("Project not found.");
      } finally {
        await client.close();
        await server.close();
      }
    },
  );
});
