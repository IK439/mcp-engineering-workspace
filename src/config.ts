import { z } from "zod";

const configSchema = z
  .object({
    transport: z.enum(["stdio", "http"]).default("stdio"),
    host: z.literal("127.0.0.1").default("127.0.0.1"),
    port: z.coerce.number().int().min(1024).max(65535).default(3000),
    requestTimeoutMs: z.coerce.number().int().min(100).max(60000).default(5000),
    maxConcurrentRequests: z.coerce.number().int().min(1).max(100).default(10),
    maxRequestBytes: z.coerce.number().int().min(1024).max(1048576).default(65536),
    maxResponseBytes: z.coerce.number().int().min(1024).max(10485760).default(1048576),
    maxSearchResults: z.coerce.number().int().min(1).max(100).default(20),
    authToken: z
      .string()
      .min(43)
      .max(128)
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
    allowedProjectIds: z
      .array(
        z
          .string()
          .min(1)
          .max(64)
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      )
      .max(100)
      .nullable(),
  })
  .refine((config) => config.transport !== "http" || config.authToken !== undefined, {
    message: "HTTP transport requires an authentication token.",
    path: ["authToken"],
  });

export type AppConfig = Readonly<z.infer<typeof configSchema>>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const allowedProjectIds = env.MCP_ALLOWED_PROJECT_IDS;

  const config = configSchema.parse({
    transport: env.MCP_TRANSPORT,
    host: env.MCP_HOST,
    port: env.MCP_PORT,
    requestTimeoutMs: env.MCP_REQUEST_TIMEOUT_MS,
    maxConcurrentRequests: env.MCP_MAX_CONCURRENT_REQUESTS,
    maxRequestBytes: env.MCP_MAX_REQUEST_BYTES,
    maxResponseBytes: env.MCP_MAX_RESPONSE_BYTES,
    maxSearchResults: env.MCP_MAX_SEARCH_RESULTS,
    authToken: env.MCP_AUTH_TOKEN,
    allowedProjectIds:
      allowedProjectIds === undefined
        ? null
        : allowedProjectIds === ""
          ? []
          : allowedProjectIds.split(",").map((id) => id.trim()),
  });

  if (config.allowedProjectIds !== null) {
    Object.freeze(config.allowedProjectIds);
  }

  return Object.freeze(config);
}
