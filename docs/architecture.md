# System Architecture

## Design Objectives

- Standardised AI-to-application communication.
- Secure, read-only engineering data access.
- Separation of transport, business logic and data access.
- Predictable resource consumption.
- Testability and maintainability.
- Minimal infrastructure dependencies.

## Architectural Components

| Component     | Responsibility                                       |
| ------------- | ---------------------------------------------------- |
| Configuration | Validates environment variables and runtime settings |
| Transports    | Provides stdio and Streamable HTTP communication     |
| MCP Server    | Registers protocol capabilities                      |
| Tools         | Exposes structured engineering operations            |
| Resources     | Provides addressable engineering records             |
| Prompts       | Provides reusable engineering workflows              |
| Security      | Enforces authentication and project permissions      |
| Repository    | Validates, indexes and retrieves engineering data    |
| Resilience    | Controls concurrency, timeouts and response sizes    |
| Observability | Records execution metrics and operational events     |

## Request Lifecycle

```mermaid
sequenceDiagram
    participant C as MCP Client
    participant T as Transport
    participant S as MCP Server
    participant E as Execution Controller
    participant P as Project Permissions
    participant R as Repository

    C->>T: MCP request
    T->>T: Transport security checks
    T->>S: Forward request
    S->>E: Execute operation
    E->>E: Acquire concurrency slot
    E->>P: Verify project access
    P->>R: Retrieve permitted records
    R-->>E: Return data
    E->>E: Validate response size
    E->>E: Record outcome and release slot
    E-->>S: Return result
    S-->>T: MCP response
    T-->>C: Deliver response
```

## Architectural Decisions

### In-Memory Repository

Synthetic engineering records are validated and indexed during startup.

Maps provide efficient identifier-based retrieval, while project-specific indexes reduce unnecessary collection scanning.

Records are immutable, and repository collection methods return independent arrays.

### Transport Independence

The same engineering capabilities are exposed through stdio and HTTP without duplicating business logic.

Stdio supports local subprocess integrations. Streamable HTTP supports authenticated local network communication.

### Protocol Compatibility

The demonstration client supports automatic negotiation between modern and legacy MCP protocol revisions.

The server has been validated using protocol revisions 2025-11-25 and 2026-07-28.

### Execution Management

A shared execution controller provides:

- Bounded concurrent operations.
- Cooperative execution timeouts.
- Serialized application response limits.
- Execution outcome and duration tracking.

Timed-out operations retain their concurrency slot until the underlying operation settles, preventing premature capacity release.

### Observability

Operational events are emitted as structured JSON through standard error.

Application execution metrics include:

- Total requests.
- Successful requests.
- Failed requests.
- Timed-out requests.
- Rejected requests.
- Active requests.
- Total and average execution duration.

HTTP shutdown emits an aggregated execution summary.

## Testing Strategy

The automated test suite covers configuration, data validation, repository behaviour, protocol registration, authorisation, transport security, resilience and observability.

Live validation complements automated testing through independent client communication, protocol negotiation, authenticated HTTP requests and performance benchmarking.

## Architectural Trade-offs

The implementation deliberately avoids databases, external AI services and distributed infrastructure.

This reduces operational complexity and makes protocol behaviour easier to isolate and evaluate.

Production deployment would require additional infrastructure, identity management, distributed controls and operational validation.
