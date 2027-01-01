import { afterEach, describe, expect, it, vi } from "vitest";
import { executeWithTimeout, RequestTimeoutError } from "../../src/resilience/timeout.js";

describe("executeWithTimeout", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid timeouts: %s",
    async (timeout) => {
      await expect(executeWithTimeout(async () => "result", timeout)).rejects.toThrow(RangeError);
    },
  );

  it("returns successful operation results", async () => {
    const result = await executeWithTimeout(async () => "success", 100);

    expect(result).toBe("success");
  });

  it("propagates operation failures", async () => {
    await expect(
      executeWithTimeout(async () => {
        throw new Error("Operation failed.");
      }, 100),
    ).rejects.toThrow("Operation failed.");
  });

  it("rejects operations exceeding the timeout", async () => {
    vi.useFakeTimers();

    const result = executeWithTimeout(() => new Promise<void>(() => {}), 100);

    const assertion = expect(result).rejects.toThrow(RequestTimeoutError);

    await vi.advanceTimersByTimeAsync(100);
    await assertion;
  });

  it("signals cancellation when the timeout expires", async () => {
    vi.useFakeTimers();

    const onAbort = vi.fn();

    const result = executeWithTimeout(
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
      100,
    );

    const assertion = expect(result).rejects.toThrow(RequestTimeoutError);

    await vi.advanceTimersByTimeAsync(100);
    await assertion;

    expect(onAbort).toHaveBeenCalledTimes(1);
  });

  it("clears the timeout after successful execution", async () => {
    vi.useFakeTimers();

    await executeWithTimeout(async () => "success", 100);

    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timeout after failed execution", async () => {
    vi.useFakeTimers();

    await expect(
      executeWithTimeout(async () => {
        throw new Error("Operation failed.");
      }, 100),
    ).rejects.toThrow("Operation failed.");

    expect(vi.getTimerCount()).toBe(0);
  });
});
