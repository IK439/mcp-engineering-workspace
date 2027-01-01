import { describe, expect, it } from "vitest";
import { ProjectPermissions } from "../../src/security/permissions.js";

describe("ProjectPermissions", () => {
  it("allows unrestricted access when configured with null", () => {
    const permissions = new ProjectPermissions(null);

    expect(permissions.canAccessProject("payment-service")).toBe(true);
    expect(permissions.canAccessProject("identity-service")).toBe(true);
  });

  it("denies all access when configured with an empty array", () => {
    const permissions = new ProjectPermissions([]);

    expect(permissions.canAccessProject("payment-service")).toBe(false);
    expect(permissions.canAccessProject("identity-service")).toBe(false);
  });

  it("allows explicitly permitted projects", () => {
    const permissions = new ProjectPermissions(["payment-service"]);

    expect(permissions.canAccessProject("payment-service")).toBe(true);
  });

  it("denies projects outside the permission policy", () => {
    const permissions = new ProjectPermissions(["payment-service"]);

    expect(permissions.canAccessProject("identity-service")).toBe(false);
  });

  it("supports multiple permitted projects", () => {
    const permissions = new ProjectPermissions(["payment-service", "identity-service"]);

    expect(permissions.canAccessProject("payment-service")).toBe(true);
    expect(permissions.canAccessProject("identity-service")).toBe(true);
    expect(permissions.canAccessProject("unknown-service")).toBe(false);
  });

  it("enforces case-sensitive project identifiers", () => {
    const permissions = new ProjectPermissions(["payment-service"]);

    expect(permissions.canAccessProject("PAYMENT-SERVICE")).toBe(false);
  });

  it("prevents external mutation of the permission policy", () => {
    const allowedProjects = ["payment-service"];
    const permissions = new ProjectPermissions(allowedProjects);

    allowedProjects.push("identity-service");

    expect(permissions.canAccessProject("identity-service")).toBe(false);
  });

  it("handles duplicate project identifiers", () => {
    const permissions = new ProjectPermissions(["payment-service", "payment-service"]);

    expect(permissions.canAccessProject("payment-service")).toBe(true);
    expect(permissions.canAccessProject("identity-service")).toBe(false);
  });
});
