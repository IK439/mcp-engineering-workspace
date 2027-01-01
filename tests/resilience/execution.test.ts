import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../../src/config.js";
import { ExecutionController, ServerBusyError } from "../../src/resilience/execution.js";
import { RequestTimeoutError } from "../../src/resilience/timeout.js";
import { ResponseSizeError } from "../../src/resilience/response.js";

describe("ExecutionController", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("executes successful operations and records metrics", async () => {
    const controller = new ExecutionController(loadConfig({}));

    const result = await controller.execute(async () => "success");

    expect(result).toBe("success");
    expect(controller.getMetrics()).toMatchObject({
      totalRequests: 1,
      successfulRequests: 1,
      activeRequests: 0,
    });
  });

  it("records failures and releases capacity", async () => {
    const controller = new ExecutionController(loadConfig({}));

    await expect(
      controller.execute(async () => {
        throw new Error("Operation failed.");
      }),
    ).rejects.toThrow("Operation failed.");

    expect(controller.getMetrics()).toMatchObject({
      totalRequests: 1,
      failedRequests: 1,
      activeRequests: 0,
    });
  });

  it("rejects operations when concurrency is exhausted", async () => {
    const controller = new ExecutionController(loadConfig({ MCP_MAX_CONCURRENT_REQUESTS: "1" }));

    const first = controller.execute(
      () =>
        new Promise<string>((resolve) => {
          queueMicrotask(() => resolve("success"));
        }),
    );

    await expect(controller.execute(async () => "rejected")).rejects.toThrow(ServerBusyError);

    await expect(first).resolves.toBe("success");

    expect(controller.getMetrics()).toMatchObject({
      totalRequests: 2,
      successfulRequests: 1,
      rejectedRequests: 1,
      activeRequests: 0,
    });
  });

  it("rejects oversized responses and releases capacity", async () => {
    const controller = new ExecutionController(loadConfig({ MCP_MAX_RESPONSE_BYTES: "1024" }));

    await expect(controller.execute(async () => "a".repeat(1024))).rejects.toThrow(
      ResponseSizeError,
    );

    expect(controller.getMetrics()).toMatchObject({
      totalRequests: 1,
      failedRequests: 1,
      activeRequests: 0,
    });
  });

  it("records timeouts and signals cancellation", async () => {
    vi.useFakeTimers();

    const controller = new ExecutionController(loadConfig({ MCP_REQUEST_TIMEOUT_MS: "100" }));

    const onAbort = vi.fn();

    const result = controller.execute(
      (signal) =>
        new Promise<void>((resolve) => {
          signal.addEventListener(
            "abort",
            () => {
              onAbort();
              resolve();
            },
            { once: true },
          );
        }),
    );

    const assertion = expect(result).rejects.toThrow(RequestTimeoutError);

    await vi.advanceTimersByTimeAsync(100);
    await assertion;

    expect(onAbort).toHaveBeenCalledTimes(1);

    expect(controller.getMetrics()).toMatchObject({
      totalRequests: 1,
      timedOutRequests: 1,
      activeRequests: 0,
    });
  });

  it("retains capacity until a timed-out operation actually finishes", async () => {
    vi.useFakeTimers();

    const controller = new ExecutionController(
      loadConfig({
        MCP_REQUEST_TIMEOUT_MS: "100",
        MCP_MAX_CONCURRENT_REQUESTS: "1",
      }),
    );

    const operation = Promise.withResolvers<string>();

    const result = controller.execute(() => operation.promise);

    const assertion = expect(result).rejects.toThrow(RequestTimeoutError);

    await vi.advanceTimersByTimeAsync(100);
    await assertion;

    expect(controller.getMetrics().activeRequests).toBe(1);

    await expect(controller.execute(async () => "rejected")).rejects.toThrow(ServerBusyError);

    operation.resolve("finished");

    await vi.advanceTimersByTimeAsync(0);

    expect(controller.getMetrics().activeRequests).toBe(0);

    await expect(controller.execute(async () => "success")).resolves.toBe("success");
  });
});
