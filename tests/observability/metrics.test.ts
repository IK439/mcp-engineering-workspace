import { describe, expect, it } from "vitest";
import { RequestMetrics } from "../../src/observability/metrics.js";

describe("RequestMetrics", () => {
  it("initialises all metrics to zero", () => {
    const metrics = new RequestMetrics();

    expect(metrics.snapshot()).toEqual({
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      timedOutRequests: 0,
      rejectedRequests: 0,
      totalDurationMs: 0,
      averageDurationMs: 0,
    });
  });

  it("records all request outcomes", () => {
    const metrics = new RequestMetrics();

    metrics.record("success", 10);
    metrics.record("failure", 20);
    metrics.record("timeout", 30);
    metrics.record("rejected", 40);

    expect(metrics.snapshot()).toEqual({
      totalRequests: 4,
      successfulRequests: 1,
      failedRequests: 1,
      timedOutRequests: 1,
      rejectedRequests: 1,
      totalDurationMs: 100,
      averageDurationMs: 25,
    });
  });

  it("accumulates repeated outcomes", () => {
    const metrics = new RequestMetrics();

    metrics.record("success", 10);
    metrics.record("success", 20);

    expect(metrics.snapshot().successfulRequests).toBe(2);
    expect(metrics.snapshot().averageDurationMs).toBe(15);
  });

  it("accepts zero and fractional durations", () => {
    const metrics = new RequestMetrics();

    metrics.record("success", 0);
    metrics.record("success", 1.5);

    expect(metrics.snapshot().totalDurationMs).toBe(1.5);
    expect(metrics.snapshot().averageDurationMs).toBe(0.75);
  });

  it.each([-1, NaN, Infinity, -Infinity])("rejects invalid durations: %s", (duration) => {
    const metrics = new RequestMetrics();

    expect(() => metrics.record("success", duration)).toThrow(RangeError);
    expect(metrics.snapshot().totalRequests).toBe(0);
  });

  it("protects internal metrics from snapshot mutation", () => {
    const metrics = new RequestMetrics();

    metrics.record("success", 10);

    const snapshot = metrics.snapshot();

    snapshot.totalRequests = 999;

    expect(metrics.snapshot().totalRequests).toBe(1);
  });

  it("maintains independent metrics instances", () => {
    const first = new RequestMetrics();
    const second = new RequestMetrics();

    first.record("success", 10);

    expect(first.snapshot().totalRequests).toBe(1);
    expect(second.snapshot().totalRequests).toBe(0);
  });
});
