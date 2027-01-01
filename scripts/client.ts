import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { loadConfig } from "../src/config.js";

const config = loadConfig();

const client = new Client(
  {
    name: "engineering-workspace-client",
    version: "1.0.0",
  },
  {
    versionNegotiation: {
      mode: "auto",
    },
  },
);

const transport =
  config.transport === "stdio"
    ? new StdioClientTransport({
        command: process.execPath,
        args: ["dist/src/index.js"],
        env: { MCP_TRANSPORT: "stdio" },
      })
    : new StreamableHTTPClientTransport(new URL(`http://${config.host}:${config.port}/mcp`), {
        requestInit: {
          headers: {
            Authorization: `Bearer ${config.authToken}`,
          },
        },
      });

try {
  await client.connect(transport);

  console.log("Protocol version:", client.getNegotiatedProtocolVersion());

  console.log("Server:", client.getServerVersion());

  console.log("Tools:", await client.listTools());

  console.log(
    "Projects:",
    await client.callTool({
      name: "list_projects",
      arguments: {},
    }),
  );

  console.log("Resources:", await client.listResourceTemplates());

  console.log(
    "Documentation:",
    await client.readResource({
      uri: "workspace://projects/payment-service/documentation",
    }),
  );

  console.log("Prompts:", await client.listPrompts());

  console.log(
    "Architecture review:",
    await client.getPrompt({
      name: "review_architecture",
      arguments: {
        projectId: "payment-service",
      },
    }),
  );
} finally {
  await client.close();
}
