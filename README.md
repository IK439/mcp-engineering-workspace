# MCP Engineering Workspace

A secure, read-only Model Context Protocol (MCP) server that enables AI assistants to discover, retrieve and analyse engineering workspace information through standardised interfaces.

## Overview

The project demonstrates how AI systems can interact with engineering data through controlled, validated and observable interfaces without granting unrestricted access to underlying infrastructure.

It uses synthetic engineering data and requires no external AI provider, database or paid service.

## Engineering Highlights

- MCP tools, resources and reusable prompts
- Stdio and Streamable HTTP transports
- Modern and legacy MCP protocol compatibility
- Bearer-token authentication and project-level authorisation
- Strict input and output schema validation
- Indexed in-memory data repository
- Bounded concurrency and cooperative execution timeouts
- Request and response size controls
- Structured operational logging and execution metrics
- Graceful HTTP shutdown
- Independent MCP demonstration client
- Automated performance benchmarking

## Technology Stack

| Technology | Purpose                             |
| ---------- | ----------------------------------- |
| TypeScript | Strictly typed implementation       |
| Node.js 24 | Application runtime                 |
| MCP SDK    | Protocol implementation             |
| Fastify    | HTTP server                         |
| Zod        | Schema and configuration validation |
| Vitest     | Automated testing                   |
| V8         | Code coverage                       |
| Oxlint     | Static code analysis                |
| Prettier   | Code formatting                     |

## Architecture

```mermaid
flowchart TD
    A[MCP Client] --> B[Stdio Transport]
    A --> C[HTTP Transport]
    C --> D[Authentication]
    B --> E[MCP Server]
    D --> E
    E --> F[Tools]
    E --> G[Resources]
    E --> H[Prompts]
    F --> I[Execution Controller]
    G --> I
    H --> I
    I --> J[Project Authorisation]
    J --> K[Indexed Repository]
    I --> L[Operational Metrics]
    K --> M[Synthetic Engineering Data]
```

## MCP Capabilities

### Tools

| Tool                   | Responsibility                                   |
| ---------------------- | ------------------------------------------------ |
| `list_projects`        | Discover accessible engineering projects         |
| `search_documentation` | Search project documentation                     |
| `get_project_summary`  | Retrieve project information and record counts   |
| `analyse_test_results` | Calculate test outcomes and execution statistics |
| `get_test_failures`    | Retrieve failed tests and error details          |

### Resources

| URI template                                     | Responsibility             |
| ------------------------------------------------ | -------------------------- |
| `workspace://projects/{projectId}/documentation` | Documentation and runbooks |
| `workspace://projects/{projectId}/architecture`  | Architecture records       |
| `workspace://projects/{projectId}/test-report`   | Test execution records     |

### Prompts

| Prompt                     | Responsibility                    |
| -------------------------- | --------------------------------- |
| `review_architecture`      | Structured architecture review    |
| `investigate_failures`     | Engineering failure investigation |
| `assess_release_readiness` | Evidence-based release assessment |

## Getting Started

### Prerequisites

- Node.js 24
- npm

### Installation

```bash
npm ci
npm run build
```

### Stdio Demonstration

```bash
npm run client
```

The demonstration client launches the MCP server as a subprocess and discovers its available capabilities.

### HTTP Demonstration

Run the following commands together in one terminal:

```bash
export MCP_AUTH_TOKEN="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64url'))")"

MCP_TRANSPORT=http node dist/src/index.js &
SERVER_PID=$!

sleep 1

npm run client:http

kill -TERM "$SERVER_PID"
wait "$SERVER_PID"
unset MCP_AUTH_TOKEN
```

The HTTP server binds exclusively to the loopback interface.

## Configuration

| Environment variable          | Default                   |
| ----------------------------- | ------------------------- |
| `MCP_TRANSPORT`               | `stdio`                   |
| `MCP_HOST`                    | `127.0.0.1`               |
| `MCP_PORT`                    | `3000`                    |
| `MCP_REQUEST_TIMEOUT_MS`      | `5000`                    |
| `MCP_MAX_CONCURRENT_REQUESTS` | `10`                      |
| `MCP_MAX_REQUEST_BYTES`       | `65536`                   |
| `MCP_MAX_RESPONSE_BYTES`      | `1048576`                 |
| `MCP_MAX_SEARCH_RESULTS`      | `20`                      |
| `MCP_AUTH_TOKEN`              | Required for HTTP         |
| `MCP_ALLOWED_PROJECT_IDS`     | Unrestricted when omitted |

Project permissions accept comma-separated project identifiers. An explicitly empty value denies access to all projects.

## Quality Assurance

```bash
npm run check
```

The verification pipeline includes formatting, static analysis, strict TypeScript checking, compilation, automated tests, coverage enforcement and dependency auditing.

### Verified Results

| Metric                                           |     Result |
| ------------------------------------------------ | ---------: |
| Automated tests                                  | 374 passed |
| Test files                                       |         20 |
| Statement coverage                               |       100% |
| Branch coverage                                  |       100% |
| Function coverage                                |       100% |
| Line coverage                                    |       100% |
| Lint warnings and errors                         |          0 |
| Known dependency vulnerabilities at verification |          0 |

## Performance Benchmark

Measured locally using 1,000 HTTP tool calls in batches of 10 concurrent client requests.

| Metric               |                Result |
| -------------------- | --------------------: |
| Successful requests  |                 1,000 |
| Failed requests      |                     0 |
| Throughput           | 2,202 requests/second |
| Average latency      |               3.09 ms |
| P50 latency          |               2.75 ms |
| P95 latency          |               5.65 ms |
| P99 latency          |               8.23 ms |
| Total execution time |             454.13 ms |

The benchmark uses the legacy MCP protocol and synthetic in-memory data. Results represent a local development baseline rather than production capacity guarantees.

### Reproduce the Benchmark

```bash
npm run build

export MCP_AUTH_TOKEN="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64url'))")"

MCP_TRANSPORT=http node dist/src/index.js &
SERVER_PID=$!

sleep 1

MCP_TRANSPORT=http node dist/scripts/benchmark.js

kill -TERM "$SERVER_PID"
wait "$SERVER_PID"
unset MCP_AUTH_TOKEN
```

## Protocol Compatibility

Both stdio and HTTP transports have been validated using:

- MCP 2025-11-25
- MCP 2026-07-28

The demonstration client enables automatic protocol negotiation.

## Security and Limitations

This project is designed as a local engineering portfolio implementation rather than an internet-facing production service.

- All exposed engineering operations are read-only.
- HTTP access requires a bearer token.
- Project-level permissions restrict access to engineering records.
- No arbitrary filesystem, shell or external network tools are exposed.
- Execution timeouts are cooperative and cannot interrupt synchronous JavaScript.
- Response limits apply to serialized application payloads rather than complete protocol envelopes.
- Operational metrics cover application execution rather than every incoming network request.
- Production OAuth, distributed rate limiting and persistent storage are outside the current scope.

## Documentation

- [Architecture](docs/architecture.md)
- [Security](docs/security.md)

## Project Purpose

This project demonstrates practical AI infrastructure engineering, including protocol integration, secure tool exposure, resilience, observability, automated quality assurance and performance measurement.
