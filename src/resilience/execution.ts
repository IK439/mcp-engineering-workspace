import { performance } from "node:perf_hooks";
import type { AppConfig } from "../config.js";
import { RequestMetrics } from "../observability/metrics.js";
import { ConcurrencyLimiter } from "./concurrency.js";
import { executeWithTimeout, RequestTimeoutError } from "./timeout.js";
import { enforceResponseSize } from "./response.js";

export class ServerBusyError extends Error {
  constructor() {
    super("Server is busy. Please try again.");
    this.name = "ServerBusyError";
  }
}

export class ExecutionController {
  private readonly limiter: ConcurrencyLimiter;
  private readonly metrics = new RequestMetrics();

  constructor(private readonly config: AppConfig) {
    this.limiter = new ConcurrencyLimiter(config.maxConcurrentRequests);
  }

  async execute<T>(operation: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const startedAt = performance.now();
    const release = this.limiter.tryAcquire();

    if (release === null) {
      this.metrics.record("rejected", performance.now() - startedAt);
      throw new ServerBusyError();
    }

    try {
      const result = await executeWithTimeout(async (signal) => {
        try {
          return enforceResponseSize(await operation(signal), this.config.maxResponseBytes);
        } finally {
          release();
        }
      }, this.config.requestTimeoutMs);

      this.metrics.record("success", performance.now() - startedAt);

      return result;
    } catch (error) {
      this.metrics.record(
        error instanceof RequestTimeoutError ? "timeout" : "failure",
        performance.now() - startedAt,
      );

      throw error;
    }
  }

  getMetrics() {
    return {
      ...this.metrics.snapshot(),
      activeRequests: this.limiter.getActiveRequests(),
    };
  }
}
