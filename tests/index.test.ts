import { fileURLToPath } from "node:url";
import type { FastifyInstance } from "fastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { main, registerShutdownHandlers } from "../src/index.js";
import { startStdio } from "../src/transports/stdio.js";
import { startHttp } from "../src/transports/http.js";
import { WorkspaceRepository } from "../src/data/repository.js";

vi.mock("../src/transports/stdio.js", () => ({
  startStdio: vi.fn(),
}));

vi.mock("../src/transports/http.js", () => ({
  startHttp: vi.fn(),
}));

describe("main", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("starts the stdio transport", async () => {
    vi.stubEnv("MCP_TRANSPORT", "stdio");

    try {
      await main();

      expect(startStdio).toHaveBeenCalledExactlyOnceWith(
        expect.any(WorkspaceRepository),
        expect.objectContaining({ transport: "stdio" }),
      );

      expect(startHttp).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("starts the HTTP transport and registers shutdown handlers", async () => {
    vi.stubEnv("MCP_TRANSPORT", "http");
    vi.stubEnv("MCP_AUTH_TOKEN", "a".repeat(43));

    const app = {
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as FastifyInstance;

    vi.mocked(startHttp).mockResolvedValueOnce(app);

    const onSpy = vi.spyOn(process, "on").mockReturnValue(process);

    try {
      await main();

      expect(startHttp).toHaveBeenCalledExactlyOnceWith(
        expect.any(WorkspaceRepository),
        expect.objectContaining({ transport: "http" }),
      );

      expect(startStdio).not.toHaveBeenCalled();

      expect(onSpy).toHaveBeenCalledWith("SIGINT", expect.any(Function));

      expect(onSpy).toHaveBeenCalledWith("SIGTERM", expect.any(Function));
    } finally {
      onSpy.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it("rejects invalid transport configuration", async () => {
    vi.stubEnv("MCP_TRANSPORT", "invalid");

    try {
      await expect(main()).rejects.toThrow();

      expect(startStdio).not.toHaveBeenCalled();
      expect(startHttp).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("registerShutdownHandlers", () => {
  it.each(["SIGINT", "SIGTERM"] as const)("gracefully shuts down on %s", async (signal) => {
    const close = vi.fn().mockResolvedValue(undefined);
    const app = { close } as unknown as FastifyInstance;

    const onSpy = vi.spyOn(process, "on").mockReturnValue(process);

    const removeSpy = vi.spyOn(process, "removeListener").mockReturnValue(process);

    try {
      registerShutdownHandlers(app);

      const handler = onSpy.mock.calls.find(([event]) => event === signal)?.[1];

      if (handler === undefined) {
        throw new Error("Shutdown handler was not registered.");
      }

      await handler();

      expect(close).toHaveBeenCalledTimes(1);

      expect(removeSpy).toHaveBeenCalledWith("SIGINT", handler);

      expect(removeSpy).toHaveBeenCalledWith("SIGTERM", handler);
    } finally {
      onSpy.mockRestore();
      removeSpy.mockRestore();
    }
  });

  it("prevents duplicate shutdown execution", async () => {
    const pending = Promise.withResolvers<void>();
    const close = vi.fn().mockReturnValue(pending.promise);
    const app = { close } as unknown as FastifyInstance;

    const onSpy = vi.spyOn(process, "on").mockReturnValue(process);

    const removeSpy = vi.spyOn(process, "removeListener").mockReturnValue(process);

    try {
      registerShutdownHandlers(app);

      const handler = onSpy.mock.calls.find(([event]) => event === "SIGINT")?.[1];

      if (handler === undefined) {
        throw new Error("Shutdown handler was not registered.");
      }

      const first = handler();
      const second = handler();

      expect(close).toHaveBeenCalledTimes(1);

      pending.resolve();

      await Promise.all([first, second]);

      expect(close).toHaveBeenCalledTimes(1);
    } finally {
      pending.resolve();
      onSpy.mockRestore();
      removeSpy.mockRestore();
    }
  });

  it("handles shutdown failures and removes signal listeners", async () => {
    const originalExitCode = process.exitCode;

    const close = vi.fn().mockRejectedValue(new Error("Shutdown failed."));

    const app = { close } as unknown as FastifyInstance;

    const onSpy = vi.spyOn(process, "on").mockReturnValue(process);

    const removeSpy = vi.spyOn(process, "removeListener").mockReturnValue(process);

    const stderrSpy = vi.spyOn(process.stderr, "write").mockReturnValue(true);

    try {
      registerShutdownHandlers(app);

      const handler = onSpy.mock.calls.find(([event]) => event === "SIGTERM")?.[1];

      if (handler === undefined) {
        throw new Error("Shutdown handler was not registered.");
      }

      await handler();

      expect(process.exitCode).toBe(1);

      expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining("http_shutdown_failed"));

      expect(removeSpy).toHaveBeenCalledWith("SIGINT", handler);

      expect(removeSpy).toHaveBeenCalledWith("SIGTERM", handler);
    } finally {
      process.exitCode = originalExitCode;
      onSpy.mockRestore();
      removeSpy.mockRestore();
      stderrSpy.mockRestore();
    }
  });
});

describe("direct execution", () => {
  it("does not start when the script argument is missing", async () => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubGlobal("process", {
      ...process,
      argv: [],
    });

    try {
      await import("../src/index.js");

      expect(startStdio).not.toHaveBeenCalled();
      expect(startHttp).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("handles a direct execution startup failure", async () => {
    vi.resetModules();

    const scriptPath = fileURLToPath(new URL("../src/index.ts", import.meta.url));

    const originalArgv = process.argv;
    const originalExitCode = process.exitCode;
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    process.argv = [process.execPath, scriptPath];
    vi.stubEnv("MCP_TRANSPORT", "invalid");

    try {
      await import("../src/index.js");

      await vi.waitFor(() => {
        expect(consoleSpy).toHaveBeenCalledWith("Failed to start MCP server.");

        expect(process.exitCode).toBe(1);
      });
    } finally {
      process.argv = originalArgv;
      process.exitCode = originalExitCode;
      vi.unstubAllEnvs();
      consoleSpy.mockRestore();
    }
  });
});
