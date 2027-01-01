import { describe, expect, it } from "vitest";
import { ConcurrencyLimiter } from "../../src/resilience/concurrency.js";

describe("ConcurrencyLimiter", () => {
  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid concurrency limits: %s",
    (limit) => {
      expect(() => new ConcurrencyLimiter(limit)).toThrow(RangeError);
    },
  );

  it("starts with no active requests", () => {
    const limiter = new ConcurrencyLimiter(2);

    expect(limiter.getActiveRequests()).toBe(0);
  });

  it("acquires available capacity", () => {
    const limiter = new ConcurrencyLimiter(2);

    expect(limiter.tryAcquire()).toBeTypeOf("function");
    expect(limiter.getActiveRequests()).toBe(1);
  });

  it("rejects requests when capacity is exhausted", () => {
    const limiter = new ConcurrencyLimiter(2);

    limiter.tryAcquire();
    limiter.tryAcquire();

    expect(limiter.tryAcquire()).toBeNull();
    expect(limiter.getActiveRequests()).toBe(2);
  });

  it("restores capacity after releasing a request", () => {
    const limiter = new ConcurrencyLimiter(1);

    const release = limiter.tryAcquire();

    expect(release).not.toBeNull();
    expect(limiter.tryAcquire()).toBeNull();

    release?.();

    expect(limiter.getActiveRequests()).toBe(0);
    expect(limiter.tryAcquire()).toBeTypeOf("function");
  });

  it("prevents duplicate releases from corrupting the request count", () => {
    const limiter = new ConcurrencyLimiter(2);

    const first = limiter.tryAcquire();
    const second = limiter.tryAcquire();

    first?.();
    first?.();

    expect(limiter.getActiveRequests()).toBe(1);

    second?.();
    second?.();

    expect(limiter.getActiveRequests()).toBe(0);
  });

  it("maintains independent limiter instances", () => {
    const first = new ConcurrencyLimiter(1);
    const second = new ConcurrencyLimiter(1);

    first.tryAcquire();

    expect(first.tryAcquire()).toBeNull();
    expect(second.tryAcquire()).toBeTypeOf("function");
  });
});
