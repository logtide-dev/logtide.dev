---
title: "Hono Framework Logging Integration"
description: "Add structured logging to Hono applications across Node.js, Bun, Deno, and Cloudflare Workers with trace propagation."
category: "framework"
difficulty: "easy"
sdk: "javascript"
brandIcon: "simple-icons:hono"
highlights:
  - "Multi-runtime support"
  - "Context-based scoping"
  - "Lightweight middleware"
  - "Trace propagation"
relatedIntegrations:
  - "nodejs"
  - "docker"
relatedUseCases: []
keywords:
  - "hono logging"
  - "hono structured logging"
  - "hono middleware logging"
  - "cloudflare workers logging"
  - "bun hono logging"
faqs:
  - question: "How do I add LogTide logging to a Hono application?"
    answer: "Install @logtide/hono (or use bun add @logtide/hono for Bun) and register the middleware with app.use('*', logtide({ dsn, service, environment })). Every request is traced automatically from that point, regardless of which runtime you deploy to."
  - question: "Does LogTide work with Hono on Cloudflare Workers?"
    answer: "Yes. The Hono SDK is designed for multi-runtime support and works on Node.js, Bun, Deno, and Cloudflare Workers. The same middleware code runs across all targets: just export the app and LogTide uses a fetch-based transport suitable for each environment."
  - question: "How do I access per-request scope and trace ID in Hono routes?"
    answer: "Use Hono's context API: c.get('logtideScope') returns the request scope where you can call setTag() and setExtra(), and c.get('logtideTraceId') returns the W3C trace ID you can forward in responses or downstream requests."
  - question: "Does the Hono integration support structured JSON logs?"
    answer: "Yes. Log events captured via hub.captureLog() or the automatic request middleware are shipped as structured JSON including service name, level, message, and any custom metadata you attach through the scope, so they are searchable in LogTide."
  - question: "How are Hono requests named in the LogTide trace explorer?"
    answer: "Each request span is named after the method and the route template Hono matched, for example GET /api/items/:id, including the base path of mounted apps. The raw path stays in http.target. A response with a 4xx status, such as an HTTPException(403), is not an error span, while a 5xx response is."
---

LogTide's Hono SDK provides lightweight middleware for automatic request tracing and distributed tracing across all Hono-supported runtimes: Node.js, Bun, Deno, and Cloudflare Workers.

## Why use LogTide with Hono?

- **Multi-runtime**: Same code on Node.js, Bun, Deno, and Workers
- **Fetch-based transport**: Runs on Node.js, Bun, Deno, and Cloudflare Workers
- **Context-based**: Uses Hono's `c.get()`/`c.set()` for scoping
- **Trace propagation**: W3C traceparent headers across services
- **Automatic**: Request tracing without manual instrumentation

## Prerequisites

- Hono 4.x
- Node.js 18+, Bun, Deno, or Cloudflare Workers
- LogTide instance with a DSN

## Installation

```bash
npm install @logtide/hono
# or
bun add @logtide/hono
```

## Quick Start

```typescript
import { Hono } from 'hono';
import { hub } from '@logtide/core';
import { logtide } from '@logtide/hono';

const app = new Hono();
app.use('*', logtide({
  dsn: process.env.LOGTIDE_DSN,
  service: 'hono-api',
  environment: process.env.NODE_ENV,
}));

app.get('/users/:id', (c) => {
  c.get('logtideScope').setTag('userId', c.req.param('id'));

  hub.captureLog('info', 'Fetching user', {
    userId: c.req.param('id'),
  });

  return c.json({ id: c.req.param('id') });
});

export default app;
```

## Middleware Options

```typescript
app.use('*', logtide({
  dsn: process.env.LOGTIDE_DSN,
  service: 'hono-api',
  environment: process.env.NODE_ENV,
  release: '1.0.0',
  tracesSampleRate: 1.0,
}));
```

## Context-Based Scoping

```typescript
app.get('/orders', (c) => {
  const scope = c.get('logtideScope');
  scope.setExtra('userId', 'user-123');
  scope.setTag('module', 'orders');

  const traceId = c.get('logtideTraceId');

  return c.json({ orders: [], traceId });
});
```

## Runtime Examples

### Node.js

```typescript
import { serve } from '@hono/node-server';
serve(app, { port: 3000 });
```

### Bun

```typescript
export default { port: 3000, fetch: app.fetch };
```

### Cloudflare Workers

```typescript
export default app;
```

### Deno

```typescript
Deno.serve(app.fetch);
```

## Error Handling

```typescript
app.onError((err, c) => {
  // Errors are captured automatically by the middleware
  return c.json({
    error: err.message,
    traceId: c.get('logtideTraceId'),
  }, 500);
});
```

## Tracing

The middleware sends every request to LogTide as a span, so it shows up in the trace explorer next to the logs written during the same request. This section describes version 0.14.0 and later. The middleware works on its own on every runtime. The OpenTelemetry preset is optional, Node.js only, and adds spans from other instrumented libraries to the same trace.

### Preset

`configureTracing` from `@logtide/opentelemetry` sets up the OpenTelemetry Node SDK to export to LogTide. It needs Node.js (for example with `@hono/node-server`) and must run before `http` is imported, so put it in its own file and load that first. On Bun, Deno and Cloudflare Workers use the middleware alone. The preset is described in the [JavaScript SDK tracing section](/docs/sdks/nodejs/#tracing).

```bash
npm install @logtide/opentelemetry @opentelemetry/api @opentelemetry/instrumentation-http @hono/node-server
```

```typescript
// tracing.ts, started first: node --import ./tracing.js server.js
import { configureTracing } from '@logtide/opentelemetry';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';

export const provider = configureTracing({
  dsn: process.env.LOGTIDE_DSN,
  service: 'hono-api',
  environment: 'production',
  release: '1.4.0',
  tracesSampleRate: 0.25,
  instrumentations: [new HttpInstrumentation()],
});

// server.ts
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { logtide } from '@logtide/hono';
import { provider } from './tracing.js';

const app = new Hono();

app.use('*', logtide({
  dsn: process.env.LOGTIDE_DSN,
  service: 'hono-api',
  environment: 'production',
}));

app.get('/users/:id', (c) => c.json({ id: c.req.param('id') }));

const server = serve({ fetch: app.fetch, port: 3000 });

process.on('SIGTERM', async () => {
  server.close();
  await provider.shutdown(); // flushes the last batch of spans
  process.exit(0);
});
```

With the preset and the HTTP instrumentation, the instrumentation starts the server span and the middleware reuses it instead of starting a second one. It renames the span, sets `http.route` and the status, and records exceptions on it. Logs and the `traceparent` response header carry its ids. Without an active OpenTelemetry span the middleware traces the request itself.

### What the middleware does

- It starts a server span for every request. The name is `{METHOD} {route template}`, for example `GET /api/items/:id`, with the base path of mounted apps (`app.route("/api", sub)`). The same template is set as `http.route`. When only catch-all middleware (`*` or `/*`) matched, the name is just the method. The raw path stays in `http.target` and the query string in `http.query_string`, never in the name.
- A valid inbound `traceparent` (and `tracestate`) becomes the parent, so the trace continues across services. An invalid header or an all-zero id starts a new trace.
- The response gets a `traceparent` header with the id of the span and its real sampled flag. A response with immutable headers, such as a proxied `Response`, is left alone. `c.get("logtideScope")` and `c.get("logtideTraceId")` are set for your handlers.
- An error that Hono caught for your `app.onError` handler (`c.error`) is recorded as an `exception` event with type, message and stack trace. An error that escapes the middleware chain is recorded and rethrown with status 500.
- The final response status decides whether the span is an error. 5xx is an error, with the error message as status message. 4xx is not, also when an error was thrown, for example an `HTTPException(403)`. The event stays on the span.

### Manual spans

`withSpan` from `@logtide/core` runs a function in a child span of the request. The span is made the active span of the request scope while the function runs, an error it throws or rejects with is recorded as an `exception` event and marks the span as an error, and the previous span is restored afterwards. Logs captured with the same scope inside the function carry the span id.

```typescript
import { withSpan } from '@logtide/core';

app.get('/users/:id', async (c) => {
  const user = await withSpan(
    'load-user',
    c.get('logtideScope'),
    () => db.users.find(c.req.param('id')),
    { attributes: { 'user.id': c.req.param('id') } },
  );
  return c.json(user);
});
```

`withSpan` also takes `kind` (`internal` by default) and `links` in its options. With the preset on Node.js you can create spans with the OpenTelemetry API instead, for example `trace.getTracer("api").startActiveSpan(...)` from `@opentelemetry/api`.

### Sampling

`tracesSampleRate` on `logtide()` is the share of new traces to keep, from 0 to 1. The default is 1, which keeps every trace.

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
- Hono errors are recorded from `c.error`: the `exception` event stays on the span, and a handler that answers with a 4xx keeps the span out of the error rate.
- The exported spans are strict OTLP/JSON, with the real SDK version in the scope and `intValue` or `doubleValue` attributes.
- The OpenTelemetry preset needs `@opentelemetry/api` installed. The integration package itself has no OpenTelemetry dependency.

### Known limits

- The middleware does not watch for client aborts. The span ends when the handler chain returns, with the status of the response.
- Register it with `app.use("*", logtide(...))` before your routes. Only what runs after it is traced.
- The route name comes from Hono. A request that only matched catch-all middleware is named with the method only.
- The preset works on Node.js only. On other runtimes the middleware exports its own spans.
- Spans are exported in batches. On Node.js flush on shutdown (`provider.shutdown()` with the preset, `hub.close()` otherwise) or the last spans are lost.

## Next Steps

- [JavaScript SDK](/docs/sdks/nodejs/) - Core SDK reference
- [Hono SDK Reference](/docs/sdks/hono/) - Full API documentation
- [Docker Integration](/integrations/docker/) - Container deployments
