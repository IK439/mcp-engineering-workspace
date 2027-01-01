export type RequestOutcome = "success" | "failure" | "timeout" | "rejected";

export class RequestMetrics {
  private totalRequests = 0;
  private totalDurationMs = 0;

  private readonly outcomes: Record<RequestOutcome, number> = {
    success: 0,
    failure: 0,
    timeout: 0,
    rejected: 0,
  };

  record(outcome: RequestOutcome, durationMs: number): void {
    if (!Number.isFinite(durationMs) || durationMs < 0) {
      throw new RangeError("Invalid request duration.");
    }

    this.totalRequests += 1;
    this.totalDurationMs += durationMs;
    this.outcomes[outcome] += 1;
  }

  snapshot() {
    return {
      totalRequests: this.totalRequests,
      successfulRequests: this.outcomes.success,
      failedRequests: this.outcomes.failure,
      timedOutRequests: this.outcomes.timeout,
      rejectedRequests: this.outcomes.rejected,
      totalDurationMs: this.totalDurationMs,
      averageDurationMs: this.totalRequests === 0 ? 0 : this.totalDurationMs / this.totalRequests,
    };
  }
}
