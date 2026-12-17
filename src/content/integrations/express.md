---
title: "Express.js Logging Integration"
description: "Add structured logging to Express.js applications with automatic request tracing, scoped context, and error capture."
category: "framework"
difficulty: "easy"
sdk: "javascript"
brandIcon: "simple-icons:express"
highlights:
  - "Automatic request logging"
  - "Per-request scoping"
  - "W3C trace propagation"
  - "Error handler middleware"
relatedIntegrations:
  - "nodejs"
  - "docker"
relatedUseCases:
  - "gdpr-compliance"
keywords:
  - "express logging"
  - "express.js structured logging"
  - "express middleware logging"
  - "express request tracing"
  - "node express logs"
faqs:
  - question: "How do I add LogTide logging to an Express.js application?"
    answer: "Install the @logtide/express package with npm and add the logtide() middleware to your Express app using app.use(). Pass your DSN, service name, and environment in the options object and LogTide initialises automatically and every HTTP request is traced as a span without any further code changes."
  - question: "Does the Express integration log every request automatically?"
    answer: "Yes. Once the logtide() middleware is registered, every HTTP request is recorded as a trace span with method, path, status code, duration, client IP, and user agent attributes, and 5xx responses are also logged as error entries, with no manual instrumentation required."
  - question: "Can I attach per-request context like user ID or tenant to Express logs?"
    answer: "Yes. Inside any route or middleware you can call req.logtideScope.setTag() or req.logtideScope.setExtra() to attach custom fields. Those fields are attached to the log entries and errors LogTide captures with that request's scope (such as 5xx error logs and errors passed through logtideErrorHandler())."
  - question: "Will adding LogTide middleware slow down my Express server?"
    answer: "No. Logging is non-blocking: log events are buffered and shipped asynchronously so request handling is never delayed. The middleware also propagates W3C traceparent headers at no extra cost."
  - question: "How are Express requests named in the LogTide trace explorer?"
    answer: "Each request span is named after the method and the route template, for example GET /api/users/:id, including the prefixes of mounted routers. The raw path stays in http.target. If a router is mounted on a path with params, id-like segments are masked to :id, and you can set the exact route from a handler with getServerSpan(req.logtideScope)?.setRoute()."
---

LogTide's Express SDK provides drop-in middleware for automatic request logging, per-request context scoping, and distributed tracing with W3C Trace Context.

## Why use LogTide with Express?

- **Zero-config request tracing**: Every HTTP request recorded as a span automatically, 5xx responses logged as errors
- **Per-request scoping**: Attach user, tenant, and custom tags to all logs in a request
- **Distributed tracing**: W3C traceparent headers propagated automatically
- **Error capture**: Errors captured with request context via `logtideErrorHandler()`
- **Non-blocking**: Logging never slows down your request handling

## Prerequisites

- Node.js 18+
- Express 4.x or 5.x
- LogTide instance with a DSN

## Installation

```bash
npm install @logtide/express
```

This includes `@logtide/core` as a dependency.

## Quick Start

```typescript
import express from 'express';
import { hub } from '@logtide/core';
import { logtide, logtideErrorHandler } from '@logtide/express';

const app = express();

// Add LogTide middleware (initializes LogTide automatically)
app.use(logtide({
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: process.env.NODE_ENV,
}));

app.get('/users/:id', (req, res) => {
  req.logtideScope?.setTag('userId', req.params.id);
  res.json({ id: req.params.id });
});

app.listen(3000);
```

## Middleware Configuration

```typescript
app.use(logtide({
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: process.env.NODE_ENV,
  release: '1.0.0',
  tracesSampleRate: 1.0,
}));
```

## Per-Request Context

Attach context to all logs within a request:

```typescript
app.use((req, res, next) => {
  if (req.user) {
    req.logtideScope?.setExtra('userId', req.user.id);
    req.logtideScope?.setExtra('email', req.user.email);
  }
  req.logtideScope?.setTag('tenant', String(req.headers['x-tenant-id']));
  next();
});
```

## Trace Propagation

The middleware reads incoming `traceparent` and `tracestate` headers, continues the trace and makes the trace ID available. It also sets a `traceparent` header on every response:

```typescript
app.get('/api/data', async (req, res) => {
  // X-Trace-Id is a header of your own choosing, for debugging
  res.set('X-Trace-Id', req.logtideTraceId);
  res.json({ data: [] });
});
```

## Error Handling

```typescript
// The middleware records 5xx responses as error logs. To capture the
// thrown error itself, register logtideErrorHandler() after your routes:
app.use(logtideErrorHandler());

// Then your own error response handler:
app.use((err, req, res, next) => {
  res.status(err.status || 500).json({
    error: err.message,
    traceId: req.logtideTraceId,
  });
});
```

## Request Tracing Output

Each request produces a span (sent as a trace) named after the method and the route template, for example `GET /users/:id`, with attributes such as:

```json
{
  "http.method": "GET",
  "http.target": "/users/123",
  "http.route": "/users/:id",
  "http.status_code": 200,
  "duration_ms": 45,
  "net.peer.ip": "192.168.1.1",
  "http.user_agent": "Mozilla/5.0..."
}
```

Responses with a 5xx status additionally produce an error log entry (`HTTP 500 GET /users/123`).

## Tracing

The middleware sends every request to LogTide as a span, so it shows up in the trace explorer next to the logs written during the same request. This section describes version 0.14.0 and later. The middleware works on its own. The OpenTelemetry preset is optional and adds spans from other instrumented libraries to the same trace.

### Preset

`configureTracing` from `@logtide/opentelemetry` sets up the OpenTelemetry Node SDK to export to LogTide. It is Node.js only and must run before `http` and `express` are imported, so put it in its own file and load that first. The preset is described in the [JavaScript SDK tracing section](/docs/sdks/nodejs/#tracing).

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
import express from 'express';
import { logtide, logtideErrorHandler } from '@logtide/express';
import { provider } from './tracing.js';

const app = express();

app.use(logtide({
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: 'production',
}));

app.get('/users/:id', (req, res) => {
  res.json({ id: req.params.id });
});

app.use(logtideErrorHandler());

const server = app.listen(3000);

process.on('SIGTERM', async () => {
  server.close();
  await provider.shutdown(); // flushes the last batch of spans
  process.exit(0);
});
```

With the preset and the HTTP instrumentation, the instrumentation starts the server span and the middleware reuses it instead of starting a second one. It renames the span, sets `http.route` and the status, and records exceptions on it. Logs and the `traceparent` response header carry its ids. Without an active OpenTelemetry span the middleware traces the request itself.

### What the middleware does

- It starts a server span for every request. The name is `{METHOD} {route template}`, for example `GET /api/users/:id`, and the same template is set as `http.route`. When no route matched the name is just the method. The raw path stays in `http.target` and the query string in `http.query_string`, never in the name.
- A valid inbound `traceparent` (and `tracestate`) becomes the parent, so the trace continues across services. An invalid header or an all-zero id starts a new trace.
- The response gets a `traceparent` header with the id of the span and its real sampled flag. `req.logtideScope` and `req.logtideTraceId` are set for your handlers.
- The final response status decides whether the span is an error. 5xx is an error, with the error message as status message. 4xx is not, also when an error was thrown, for example an Express 404 from `http-errors`.
- An error passed to `logtideErrorHandler()` is recorded as an `exception` event with type, message and stack trace. Register it after your routes and before your own error handler. The event stays on the span even when the response ends up as a 4xx. It also captures the error as an error log, and 5xx responses are logged as errors too.
- The span ends on `finish` and on `close`, so a request whose client went away does not leak. An aborted request carries `http.request.aborted`. It is not an error: the real status is reported when headers were already sent (200 for an event stream), and 499 only when no response had started.

### Routers mounted on a path

The route template includes the mount prefix of every router, so `app.use("/api/v1", router)` with `router.get("/users/:id")` is named `GET /api/v1/users/:id`. It is kept even when an error handler outside the router writes the response.

Express only exposes the matched value of a mount path with params, such as `app.use("/orgs/:orgId", router)`, not its template. Segments of the mount prefix that clearly are an id (all digits, UUID, ULID, ObjectId, 16 or more hex digits) are masked to `:id`, so `/orgs/42/items/7` becomes `GET /orgs/:id/items/:id`. Other values, a slug for example, are kept as they are, which makes the name high cardinality. For those, use a static mount path or set the route from the handler with `getServerSpan(...).setRoute`. A route set this way wins over the one Express reports.

```typescript
import { getServerSpan } from '@logtide/core';

app.use('/orgs/:orgId', router);

router.get('/items/:id', (req, res) => {
  getServerSpan(req.logtideScope)?.setRoute('/orgs/:orgId/items/:id');
  res.send('ok');
});
```

`getServerSpan` comes from `@logtide/core`, which `@logtide/express` depends on. With a strict package manager such as pnpm, add `@logtide/core` to your own dependencies to import it.

### Manual spans

`withSpan` from `@logtide/core` runs a function in a child span of the request. The span is made the active span of the request scope while the function runs, an error it throws or rejects with is recorded as an `exception` event and marks the span as an error, and the previous span is restored afterwards. Logs captured with the same scope inside the function carry the span id.

```typescript
import { withSpan } from '@logtide/core';

app.get('/users/:id', async (req, res) => {
  const user = await withSpan(
    'load-user',
    req.logtideScope!,
    () => db.users.find(req.params.id),
    { attributes: { 'user.id': req.params.id } },
  );
  res.json(user);
});
```

`withSpan` also takes `kind` (`internal` by default) and `links` in its options. With the preset you can create spans with the OpenTelemetry API instead, for example `trace.getTracer("api").startActiveSpan(...)` from `@opentelemetry/api`.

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
- A client abort used to leave the span open. It is now ended on `close` and is not an error.
- Routers mounted on a path with params show the matched value with id-like segments masked to `:id`. Use `setRoute` for anything else.
- The exported spans are strict OTLP/JSON, with the real SDK version in the scope and `intValue` or `doubleValue` attributes.
- The OpenTelemetry preset needs `@opentelemetry/api` installed. `@logtide/express` itself has no OpenTelemetry dependency.

### Known limits

- Mount paths with params only get a template for id-like values. Other values need `setRoute` or a static mount path.
- Without `logtideErrorHandler()` or another way to record the error, a thrown error shows only as the status of the span (`HTTP 500`), with no `exception` event.
- The middleware only sees what runs after it, so register it before your routes. Requests answered by earlier middleware are not traced.
- The preset works on Node.js only. Express itself is not instrumented by the preset in this setup, only the HTTP layer; the middleware names the span.
- Spans are exported in batches. Flush on shutdown (`provider.shutdown()` with the preset, `hub.close()` otherwise) or the last spans are lost.

## Next Steps

- [JavaScript SDK](/docs/sdks/nodejs/) - Core SDK reference
- [Express SDK Reference](/docs/sdks/express/) - Full API documentation
- [Docker Integration](/integrations/docker/) - Container deployments
