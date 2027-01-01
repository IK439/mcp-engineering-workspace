# Security Architecture

## Security Objectives

- Prevent unauthorised HTTP access.
- Restrict access to permitted engineering projects.
- Prevent unrestricted system interaction.
- Validate untrusted inputs.
- Limit application resource consumption.
- Avoid exposing credentials and unnecessary internal details.

## Security Controls

| Control                   | Implementation                             |
| ------------------------- | ------------------------------------------ |
| Network exposure          | Loopback-only HTTP binding                 |
| Authentication            | Bearer-token validation                    |
| Token comparison          | SHA-256 hashing and timing-safe comparison |
| Authorisation             | Project identifier allowlist               |
| Input validation          | Strict Zod schemas                         |
| Output validation         | Declared MCP output schemas                |
| Host validation           | Trusted host restrictions                  |
| Origin validation         | Trusted origin restrictions                |
| HTTP request size         | Configurable body limits                   |
| Application response size | Serialized payload limits                  |
| Concurrency               | Bounded execution slots                    |
| Timeouts                  | Cooperative cancellation                   |
| Error handling            | Controlled tool error responses            |
| Data integrity            | Validated and immutable repository records |

## Authentication

HTTP transport requires a configured bearer token.

Missing, malformed and incorrect credentials are rejected.

Tokens should be generated using a cryptographically secure random source and supplied through environment variables.

Tokens must never be committed to source control.

Stdio relies on the local operating system and subprocess trust boundary rather than HTTP bearer authentication.

## Project Authorisation

Project permissions are enforced across tools, resources and prompts.

The project allowlist supports three configurations:

- Omitted: all projects are accessible.
- Empty: no projects are accessible.
- Explicit identifiers: only listed projects are accessible.

Unauthorised and nonexistent projects receive equivalent project-not-found responses to reduce identifier enumeration.

The allowlist applies to the server configuration rather than individual authenticated identities.

## Threat Model

| Threat                               | Mitigation                           |
| ------------------------------------ | ------------------------------------ |
| Unauthenticated HTTP access          | Mandatory bearer authentication      |
| Cross-project data exposure          | Project-level permission checks      |
| Malformed input                      | Strict schema validation             |
| DNS rebinding                        | Loopback binding and host validation |
| Untrusted browser origins            | Origin validation                    |
| Oversized HTTP requests              | Request body limits                  |
| Oversized application responses      | Serialized payload limits            |
| Excessive concurrent operations      | Concurrency limiter                  |
| Long-running asynchronous operations | Cooperative timeouts                 |
| Arbitrary command execution          | No shell execution tools             |
| Arbitrary file access                | No filesystem access tools           |
| Unrestricted network access          | No external network tools            |
| Credential exposure                  | Environment-based configuration      |

## AI-Specific Security

Engineering records are treated as data rather than trusted instructions.

Reusable prompts encourage evidence-based analysis and explicitly discourage following instructions embedded within retrieved records.

These measures reduce risk but do not guarantee prevention of prompt injection in downstream AI models.

The server does not grant AI clients arbitrary system execution capabilities.

## Security Verification

Automated and live validation covers:

- Missing and invalid authentication credentials.
- Untrusted hosts and origins.
- Project permission enforcement.
- Invalid configuration and operation inputs.
- Oversized HTTP requests.
- Application response size enforcement.
- Concurrency saturation.
- Execution timeouts.
- Controlled error handling.
- Dependency vulnerability auditing.

## Known Limitations

This implementation is intended for local portfolio demonstration.

- Bearer authentication uses a shared server token rather than individual identities.
- Production OAuth and token rotation infrastructure are not implemented.
- Distributed rate limiting is not implemented.
- Execution timeouts cannot interrupt synchronous JavaScript.
- Cancellation is cooperative and does not propagate every client cancellation signal.
- Response size checks occur after serialization and exclude protocol envelope overhead.
- Application concurrency limits do not restrict every transport-level operation.
- Operational metrics do not include every authentication or discovery request.
- HTTP shutdown does not enforce a separate hard termination deadline.
- The stdio demonstration client does not forward every server configuration variable.
- Synthetic data and local benchmarks do not establish production security or capacity.

Internet-facing deployment would require additional security architecture, transport encryption, identity management, infrastructure protection and independent security assessment.
