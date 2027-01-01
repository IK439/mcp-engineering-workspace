import { performance } from "node:perf_hooks";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { loadConfig } from "../src/config.js";

const config = loadConfig();

const client = new Client({
  name: "engineering-workspace-benchmark",
  version: "1.0.0",
});

const transport = new StreamableHTTPClientTransport(
  new URL(`http://${config.host}:${config.port}/mcp`),
  {
    requestInit: {
      headers: {
        Authorization: `Bearer ${config.authToken}`,
      },
    },
  },
);

const totalRequests = 1000;
const concurrency = 10;
const durations: number[] = [];

let successful = 0;
let failed = 0;

try {
  await client.connect(transport);

  const startedAt = performance.now();

  for (let offset = 0; offset < totalRequests; offset += concurrency) {
    // oxlint-disable-next-line no-await-in-loop -- Maintain bounded benchmark concurrency.
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        const requestStartedAt = performance.now();

        try {
          const result = await client.callTool({
            name: "get_project_summary",
            arguments: {
              projectId: "payment-service",
            },
          });

          if (result.isError) {
            failed += 1;
          } else {
            successful += 1;
          }
        } catch {
          failed += 1;
        } finally {
          durations.push(performance.now() - requestStartedAt);
        }
      }),
    );
  }

  const elapsedMs = performance.now() - startedAt;
  const sorted = durations.toSorted((a, b) => a - b);

  function percentile(value: number): number {
    return sorted[Math.ceil((value / 100) * sorted.length) - 1] ?? 0;
  }

  console.table({
    totalRequests,
    concurrency,
    successful,
    failed,
    totalDurationMs: elapsedMs.toFixed(2),
    requestsPerSecond: (totalRequests / (elapsedMs / 1000)).toFixed(2),
    averageLatencyMs: (
      durations.reduce((sum, duration) => sum + duration, 0) / durations.length
    ).toFixed(2),
    p50LatencyMs: percentile(50).toFixed(2),
    p95LatencyMs: percentile(95).toFixed(2),
    p99LatencyMs: percentile(99).toFixed(2),
  });

  if (failed > 0) {
    process.exitCode = 1;
  }
} finally {
  await client.close();
}
