import { Buffer } from "node:buffer";

export class ResponseSizeError extends Error {
  constructor() {
    super("Response exceeds the permitted size.");
    this.name = "ResponseSizeError";
  }
}

export function enforceResponseSize<T>(response: T, maxBytes: number): T {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError("Invalid response size limit.");
  }

  const serialized = JSON.stringify(response);

  if (serialized === undefined) {
    throw new TypeError("Response is not JSON serializable.");
  }

  if (Buffer.byteLength(serialized, "utf8") > maxBytes) {
    throw new ResponseSizeError();
  }

  return response;
}
