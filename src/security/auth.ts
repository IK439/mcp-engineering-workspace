import { createHash, timingSafeEqual } from "node:crypto";

function hashToken(token: string): Buffer {
  return createHash("sha256").update(token, "utf8").digest();
}

export function authenticateBearerToken(
  authorization: string | undefined,
  expectedToken: string,
): boolean {
  if (authorization === undefined || expectedToken.length === 0 || authorization.length > 1024) {
    return false;
  }

  const match = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(authorization);

  const suppliedToken = match?.[1];

  if (suppliedToken === undefined) {
    return false;
  }

  return timingSafeEqual(hashToken(suppliedToken), hashToken(expectedToken));
}
