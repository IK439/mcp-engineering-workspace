import { afterEach, describe, expect, it, vi } from "vitest";
import { logEvent } from "../../src/observability/logger.js";

describe("logEvent", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("writes structured JSON to standard error", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T12:00:00.000Z"));

    const stderr = vi.spyOn(process.stderr, "write").mockReturnValue(true);

    logEvent("server_started", {
      port: 3000,
      transport: "http",
      ready: true,
    });

    expect(stderr).toHaveBeenCalledExactlyOnceWith(
      `${JSON.stringify({
        timestamp: "2027-01-01T12:00:00.000Z",
        event: "server_started",
        details: {
          port: 3000,
          transport: "http",
          ready: true,
        },
      })}\n`,
    );
  });

  it("supports events without additional details", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T12:00:00.000Z"));

    const stderr = vi.spyOn(process.stderr, "write").mockReturnValue(true);

    logEvent("server_stopped");

    expect(stderr).toHaveBeenCalledExactlyOnceWith(
      `${JSON.stringify({
        timestamp: "2027-01-01T12:00:00.000Z",
        event: "server_stopped",
        details: {},
      })}\n`,
    );
  });

  it("does not interfere with standard output", () => {
    vi.spyOn(process.stderr, "write").mockReturnValue(true);

    const stdout = vi.spyOn(process.stdout, "write").mockReturnValue(true);

    logEvent("server_started");

    expect(stdout).not.toHaveBeenCalled();
  });
});
