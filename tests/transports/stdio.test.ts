import { describe, expect, it, vi } from "vitest";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { McpServer } from "@modelcontextprotocol/server";
import { loadConfig } from "../../src/config.js";
import { workspaceFixture } from "../../src/data/fixtures.js";
import { WorkspaceRepository } from "../../src/data/repository.js";
import { startStdio } from "../../src/transports/stdio.js";

vi.mock("@modelcontextprotocol/server/stdio", () => ({
  serveStdio: vi.fn(),
}));

describe("startStdio", () => {
  it("starts the stdio transport with a server factory", () => {
    const repository = new WorkspaceRepository(workspaceFixture);
    const config = loadConfig({});

    startStdio(repository, config);

    expect(serveStdio).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
  });

  it("creates independent MCP server instances", async () => {
    const repository = new WorkspaceRepository(workspaceFixture);
    const config = loadConfig({});

    vi.mocked(serveStdio).mockClear();

    startStdio(repository, config);

    const factory = vi.mocked(serveStdio).mock.calls[0]?.[0];

    if (factory === undefined) {
      throw new Error("Server factory was not registered.");
    }

    const first = await factory({ era: "modern" });
    const second = await factory({ era: "modern" });

    try {
      expect(first).toBeInstanceOf(McpServer);
      expect(second).toBeInstanceOf(McpServer);
      expect(first).not.toBe(second);
    } finally {
      await first.close();
      await second.close();
    }
  });
});
