export class ConcurrencyLimiter {
  private activeRequests = 0;

  constructor(private readonly maxConcurrentRequests: number) {
    if (!Number.isSafeInteger(maxConcurrentRequests) || maxConcurrentRequests < 1) {
      throw new RangeError("Invalid concurrency limit.");
    }
  }

  tryAcquire(): (() => void) | null {
    if (this.activeRequests >= this.maxConcurrentRequests) {
      return null;
    }

    this.activeRequests += 1;

    let released = false;

    return () => {
      if (!released) {
        released = true;
        this.activeRequests -= 1;
      }
    };
  }

  getActiveRequests(): number {
    return this.activeRequests;
  }
}
