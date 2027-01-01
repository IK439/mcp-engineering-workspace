import type { Workspace } from "./schemas.js";

export const workspaceFixture: Workspace = {
  projects: [
    {
      id: "payment-service",
      name: "Payment Service",
      description: "Processes customer payments and refunds.",
      language: "TypeScript",
      status: "active",
    },
    {
      id: "identity-service",
      name: "Identity Service",
      description: "Manages authentication and authorisation.",
      language: "Python",
      status: "maintenance",
    },
  ],
  documents: [
    {
      id: "payment-overview",
      projectId: "payment-service",
      title: "Payment Service Overview",
      category: "documentation",
      content: "The payment service processes payments using idempotency keys.",
    },
    {
      id: "payment-architecture",
      projectId: "payment-service",
      title: "Payment Architecture",
      category: "architecture",
      content: "Payment requests are validated before reaching the payment provider.",
    },
    {
      id: "identity-runbook",
      projectId: "identity-service",
      title: "Authentication Failure Runbook",
      category: "runbook",
      content: "Investigate token expiry and authentication service availability.",
    },
  ],
  testResults: [
    {
      id: "payment-test-1",
      projectId: "payment-service",
      suite: "Payment Processing",
      name: "Processes valid payment",
      status: "passed",
      durationMs: 120,
    },
    {
      id: "payment-test-2",
      projectId: "payment-service",
      suite: "Payment Processing",
      name: "Rejects duplicate payment",
      status: "failed",
      durationMs: 85,
      error: "Expected duplicate payment rejection.",
    },
    {
      id: "payment-test-3",
      projectId: "payment-service",
      suite: "Refund Processing",
      name: "Processes valid refund",
      status: "skipped",
      durationMs: 0,
    },
    {
      id: "identity-test-1",
      projectId: "identity-service",
      suite: "Authentication",
      name: "Rejects expired token",
      status: "passed",
      durationMs: 45,
    },
  ],
};
