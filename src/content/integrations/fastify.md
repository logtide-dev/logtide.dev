---
title: "Fastify Logging Integration"
description: "Add structured logging to Fastify applications with plugin-based integration, lifecycle hooks, and trace propagation."
category: "framework"
difficulty: "easy"
sdk: "javascript"
brandIcon: "simple-icons:fastify"
highlights:
  - "Native Fastify plugin"
  - "Lifecycle hook integration"
  - "Request scoping"
  - "Auto error capture"
relatedIntegrations:
  - "nodejs"
  - "docker"
relatedUseCases:
  - "gdpr-compliance"
keywords:
  - "fastify logging"
  - "fastify structured logging"
  - "fastify plugin logging"
  - "fastify request tracing"
  - "fastify log management"
faqs:
  - question: "How do I integrate LogTide with a Fastify application?"
    answer: "Install @logtide/fastify and register the plugin with await fastify.register(logtide, { dsn, service, environment }). The plugin follows Fastify plugin conventions and hooks into the lifecycle automatically, so no extra configuration is required to start tracing requests."
  - question: "Which Fastify lifecycle hooks does LogTide use?"
    answer: "The plugin hooks into onRequest to create a scoped context and extract the traceparent header, onSend to optionally capture the response body, onResponse to finish the request span with duration and status code (5xx responses are also logged as errors), and onError to capture exceptions with full request context."
  - question: "Does LogTide replace Fastify built-in pino logging?"
    answer: "LogTide operates alongside Fastify's built-in pino logger rather than replacing it. You can keep pino for local development output while LogTide ships structured logs to your LogTide instance (self-hosted or LogTide Cloud) for centralised search and alerting."
  - question: "How does per-request scoping work in the Fastify plugin?"
    answer: "Each request receives an isolated scope accessible via request.logtideScope. You can call setTag() and setExtra() on it inside routes or hooks, and those values are attached to the events LogTide captures with that request's scope (such as 5xx error logs and errors from the onError hook), and they do not leak into other concurrent requests."
  - question: "How are Fastify requests named in the LogTide trace explorer?"
    answer: "Each request span is named after the method and the route template, for example GET /api/v1/users/:id, including the prefixes of the plugins the route is registered in. The raw path stays in http.target. When no route matched, the name is just the method. A 4xx response, including one from a validation error, is not an error span, while a 5xx response is."
---

LogTide's Fastify SDK provides a native plugin that hooks into Fastify's lifecycle for automatic request tracing, per-request scoping, and distributed tracing.

## Why use LogTide with Fastify?

- **Native plugin architecture**: Follows Fastify plugin conventions
- **Lifecycle hooks**: Automatic instrumentation via onRequest, onSend, onResponse, onError
- **Per-request scoping**: Isolated context per request through decorators
- **Non-blocking**: Asynchronous batching keeps request handling unaffected

## Prerequisites

- Node.js 18+
- Fastify 4.x or 5.x
- LogTide instance with a DSN

## Installation

```bash
npm install @logtide/fastify
```

## Quick Start

```typescript
import Fastify from 'fastify';
import { hub } from '@logtide/core';
import { logtide } from '@logtide/fastify';

const fastify = Fastify();

// Register the plugin (initializes LogTide automatically)
await fastify.register(logtide, {
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: process.env.NODE_ENV,
});

fastify.get('/users/:id', async (request) => {
  request.logtideScope?.setTag('userId', request.params.id);

  hub.captureLog('info', 'Fetching user', {
    userId: request.params.id,
  });

  return { id: request.params.id };
});

await fastify.listen({ port: 3000 });
```

## Plugin Options

```typescript
await fastify.register(logtide, {
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: process.env.NODE_ENV,
  release: '1.0.0',
  tracesSampleRate: 1.0,
});
```

## Request Scoping

Each request gets an isolated scope:

```typescript
fastify.addHook('onRequest', async (request) => {
  request.logtideScope?.setExtra('userId', request.user?.id);
  request.logtideScope?.setTag('tenant', String(request.headers['x-tenant-id']));
});
```

## Lifecycle Integration

The plugin hooks into Fastify's lifecycle automatically:

| Hook | Behavior |
|------|----------|
| `onRequest` | Creates scope, extracts traceparent, starts span |
| `onSend` | Optionally captures the response body |
| `onResponse` | Finishes the span with the final status and duration, logs 5xx responses as errors |
| `onError` | Captures errors with request context |

## Error Handling

```typescript
fastify.setErrorHandler((error, request, reply) => {
  // Error already captured by LogTide plugin
  reply.status(error.statusCode || 500).send({
    error: error.message,
    traceId: request.logtideTraceId,
  });
});
```

## Tracing

The plugin sends every request to LogTide as a span, so it shows up in the trace explorer next to the logs written during the same request. This section describes version 0.14.0 and later. The plugin works on its own. The OpenTelemetry preset is optional and adds spans from other instrumented libraries to the same trace.

### Preset

`configureTracing` from `@logtide/opentelemetry` sets up the OpenTelemetry Node SDK to export to LogTide. It is Node.js only and must run before `http` and `fastify` are imported, so put it in its own file and load that first. The preset is described in the [JavaScript SDK tracing section](/docs/sdks/nodejs/#tracing).

```bash
npm install @logtide/opentelemetry @opentelemetry/api @opentelemetry/instrumentation-http
```

```typescript
// tracing.ts, started first: node --import ./tracing.js server.js
import { configureTracing } from '@logtide/opentelemetry';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';

export const provider = configureTracing({
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: 'production',
  release: '1.4.0',
  tracesSampleRate: 0.25,
  instrumentations: [new HttpInstrumentation()],
});

// server.ts
import Fastify from 'fastify';
import { logtide } from '@logtide/fastify';
import { provider } from './tracing.js';

const fastify = Fastify();

await fastify.register(logtide, {
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: 'production',
});

fastify.get('/users/:id', async (request) => ({ id: request.params.id }));

fastify.addHook('onClose', async () => {
  await provider.shutdown(); // flushes the last batch of spans
});

await fastify.listen({ port: 3000 });
```

With the preset and the HTTP instrumentation, the instrumentation starts the server span and the plugin reuses it instead of starting a second one. It renames the span, sets `http.route` and the status, and records exceptions on it. Logs and the `traceparent` response header carry its ids. Without an active OpenTelemetry span the plugin traces the request itself.

### What the plugin does

- The `onRequest` hook starts a server span for every request. The name is `{METHOD} {route template}`, for example `GET /api/v1/users/:id`, with the prefixes of the plugins the route is registered in. The same template is set as `http.route`. When no route matched the name is just the method. The raw path stays in `http.target` and the query string in `http.query_string`, never in the name.
- A valid inbound `traceparent` (and `tracestate`) becomes the parent, so the trace continues across services. An invalid header or an all-zero id starts a new trace.
- The response gets a `traceparent` header with the id of the span and its real sampled flag. `request.logtideScope` and `request.logtideTraceId` are set for your handlers.
- The `onError` hook records the error as an `exception` event with type, message and stack trace, and captures it as an error log. The span itself ends in `onResponse`.
- The final response status decides whether the span is an error. 5xx is an error, with the error message as status message. 4xx is not, also when an error was raised, for example a validation error answered with 400. The event stays on the span.
- When the client goes away before the response completes, the span still ends. It carries `http.request.aborted`, is not an error, and reports the real status when headers were already sent and 499 when nothing was sent.

### Manual spans

`withSpan` from `@logtide/core` runs a function in a child span of the request. The span is made the active span of the request scope while the function runs, an error it throws or rejects with is recorded as an `exception` event and marks the span as an error, and the previous span is restored afterwards. Logs captured with the same scope inside the function carry the span id.

```typescript
import { withSpan } from '@logtide/core';

fastify.get('/users/:id', async (request) => {
  return withSpan(
    'load-user',
    request.logtideScope!,
    () => db.users.find(request.params.id),
    { attributes: { 'user.id': request.params.id } },
  );
});
```

`withSpan` also takes `kind` (`internal` by default) and `links` in its options. With the preset you can create spans with the OpenTelemetry API instead, for example `trace.getTracer("api").startActiveSpan(...)` from `@opentelemetry/api`.

### Sampling

`tracesSampleRate` on the plugin options is the share of new traces to keep, from 0 to 1. The default is 1, which keeps every trace.

- The decision is made once per trace, at the root, from the trace id (its last 14 hex digits). A kept trace is complete and a dropped one has no exported spans. Logs and trace ids still flow for a dropped trace.
- A request with a valid inbound `traceparent` follows the flag of its caller, and child spans follow their parent. A flag of `00` means no spans are exported and the response `traceparent` carries flag `00`. The rate is not applied a second time.
- Kept root spans carry `tracestate: ot=th:<threshold>` when the rate is between 0 and 1. LogTide uses it to weight counts, so counts and error rates stay estimates of what the service handled, not of what was stored.
- A rate of 1 keeps everything and 0 keeps nothing. Errors get no special treatment: an error trace is dropped like any other.
- When the preset is used, the `tracesSampleRate` of `configureTracing` decides for requests that the HTTP instrumentation started a span for. The `tracesSampleRate` you pass to the LogTide integration then only applies to requests that have no active OpenTelemetry span.

The SDK samples first, and a project can also have its own rate in LogTide. Both rates are thresholds on the same trace randomness, so the share of traces kept ends up close to the lower of the two rates, not their product. Only the project rate decides whether a span is stored, while the SDK threshold is used to weight counts. See [Trace Sampling](/docs/trace-sampling/) for the details and which numbers are estimated.

### Upgrading to 0.14.0

Span names changed. They used to contain the raw path and are now `{METHOD} {route template}`. A dashboard, saved search or alert rule that matched the old names needs the new ones.

- Sampling is applied once per trace, at the root, by trace id. It used to be a random draw per span, so a trace could be partly stored. Requests with an inbound `traceparent` follow the caller.
- Span kind is `server` for requests and `internal` for manual spans. Before, everything was `server`.
- Errors follow the final status: 5xx is an error, below 500 it is not, also when an error was thrown. Such 4xx errors no longer count in the error rate.
- The span ends when the client aborts the connection. Before, an aborted request never reached `onResponse` and its span did not end.
- The exported spans are strict OTLP/JSON, with the real SDK version in the scope and `intValue` or `doubleValue` attributes.
- The OpenTelemetry preset needs `@opentelemetry/api` installed. The integration package itself has no OpenTelemetry dependency.

### Known limits

- Only what runs after the plugin is registered is traced. Register it first, before routes and your own hooks.
- A request that fails before any route matched (a 404 from the router, for example) is named with the method only.
- Errors that reach `onError` are also captured as error logs, including 4xx errors, while their span stays not an error.
- The preset works on Node.js only.
- Spans are exported in batches. Flush on shutdown (`provider.shutdown()` with the preset, `hub.close()` otherwise) or the last spans are lost.

## Next Steps

- [JavaScript SDK](/docs/sdks/nodejs/) - Core SDK reference
- [Fastify SDK Reference](/docs/sdks/fastify/) - Full API documentation
- [Docker Integration](/integrations/docker/) - Container deployments
