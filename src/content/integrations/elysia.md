---
title: "Elysia Framework Logging Integration"
description: "Add structured logging to Elysia applications running on Bun with lifecycle hooks, scoped context, and trace propagation."
category: "framework"
difficulty: "easy"
sdk: "javascript"
brandIcon: "simple-icons:bun"
highlights:
  - "Bun-optimized"
  - "Lifecycle hook integration"
  - "Globally scoped plugin"
  - "Trace propagation"
relatedIntegrations:
  - "nodejs"
  - "docker"
relatedUseCases: []
keywords:
  - "elysia logging"
  - "elysia structured logging"
  - "bun logging"
  - "elysia plugin logging"
  - "elysia error tracking"
faqs:
  - question: "How do I add LogTide logging to an Elysia application?"
    answer: "Install @logtide/elysia with bun add @logtide/elysia, then call app.use(logtide({ dsn, service, environment })) in your Elysia setup. The plugin is already registered as global internally, so it covers all routes in the app."
  - question: "Does the LogTide Elysia plugin automatically log every request?"
    answer: "Yes. The plugin hooks into Elysia's onRequest lifecycle to start a span and extract any incoming traceparent header, and into onAfterHandle to finish the span with the response status and duration, with no per-route code required."
  - question: "How does LogTide handle Elysia errors and exceptions?"
    answer: "The plugin registers an onError lifecycle hook that captures errors with full request context automatically. You can still add your own onError handler to return a custom response; the error is already recorded by LogTide before your handler runs."
  - question: "Does LogTide flush pending logs when the Elysia server stops?"
    answer: "Buffered events are flushed automatically on the batching interval. For graceful shutdown, call hub.flush() (or hub.close()) before the process exits to ensure no logs are lost. The plugin does not register a shutdown hook itself."
  - question: "How are Elysia requests named in the LogTide trace explorer?"
    answer: "Each request span is named after the method and the route template, for example GET /api/users/:id, including group prefixes. The raw path stays in http.target. A 4xx response is not an error span, while a 5xx response is. For Elysia 2.x import the plugin from @logtide/elysia/next."
---

LogTide's Elysia SDK provides a Bun-optimized plugin for automatic request logging, scoped context, lifecycle hooks, and W3C trace propagation. This page shows how it maps onto Elysia's request lifecycle, how to add your own hooks next to it, and how to shut down cleanly.

## Why use LogTide with Elysia?

- **Bun-optimized**: Takes advantage of Bun's performance
- **Plugin architecture**: Registered globally, so it covers the whole app
- **Lifecycle hooks**: onRequest, onAfterHandle, onError
- **Per-request scope**: Each request gets its own scope and trace

## Prerequisites

- Bun 1.x
- Elysia 1.x
- LogTide instance with a DSN

## Installation

```bash
bun add @logtide/elysia
```

## Quick Start

```typescript
import { Elysia } from 'elysia';
import { hub } from '@logtide/core';
import { logtide } from '@logtide/elysia';

const app = new Elysia()
  .use(logtide({
    dsn: process.env.LOGTIDE_DSN,
    service: 'elysia-api',
    environment: process.env.NODE_ENV,
  }))
  .get('/users/:id', ({ params }) => {
    hub.captureLog('info', 'Fetching user', { userId: params.id });
    return { id: params.id };
  })
  .listen(3000);
```

The plugin is already registered with `.as('global')` internally, so it applies to all routes.

## Plugin Options

The plugin accepts the `ClientOptions` of `@logtide/core` (see the [JavaScript SDK configuration](/docs/sdks/nodejs/#configuration)):

```typescript
app.use(logtide({
  dsn: process.env.LOGTIDE_DSN,
  service: 'elysia-api',
  environment: process.env.NODE_ENV,
  release: '1.0.0',
  tracesSampleRate: 1.0,
}));
```

## How the plugin maps onto the Elysia lifecycle

Elysia runs each request through a fixed sequence of events: `onRequest`, `onParse`, `onTransform` (and `derive`), validation, `onBeforeHandle` (and `resolve`), the handler, `onAfterHandle`, `mapResponse`, and finally `onAfterResponse`. If something throws at any stage, `onError` runs. LogTide uses three of these:

| Hook | Behavior |
|------|----------|
| `onRequest` | Reads traceparent, starts the server span |
| `onAfterHandle` | Finishes the span with the final status and duration, sets the traceparent response header |
| `onError` | Captures errors with request context |

Everything else in the sequence is yours. Elysia applies hooks only to routes registered after them, so register `logtide()` first and your routes after it. Elysia's plugin scope is `local` by default, and the LogTide plugin applies `.as('global')`, so its hooks reach every instance that uses it, including parents and descendants.

## Adding your own hooks

Your own hooks sit next to the plugin's. Two useful ones are `derive`, to add a request ID to every request context, and `onAfterResponse`, which runs after the response has been sent and is a good place for an access log that does not slow the response down.

```typescript
import { Elysia } from 'elysia';
import { hub } from '@logtide/core';
import { logtide } from '@logtide/elysia';

const app = new Elysia()
  .use(logtide({ dsn: process.env.LOGTIDE_DSN, service: 'elysia-api' }))
  .derive(({ request }) => ({
    requestId: request.headers.get('x-request-id') ?? crypto.randomUUID(),
  }))
  .onBeforeHandle(({ requestId, request }) => {
    hub.addBreadcrumb({
      type: 'custom',
      category: 'http',
      message: `${request.method} ${new URL(request.url).pathname}`,
      timestamp: Date.now(),
      data: { requestId },
    });
  })
  .onAfterResponse(({ request, set, requestId }) => {
    hub.captureLog('info', 'request completed', {
      requestId,
      method: request.method,
      path: new URL(request.url).pathname,
      status: set.status,
    });
  })
  .get('/orders', () => ({ orders: [] }));
```

In `onAfterResponse` the value you get is the handler's return value, not a `Response`, so read the status and headers from `set`.

## Scoped hooks with guard

`guard` lets you attach hooks to a group of routes, for example to log only the admin API at a higher detail level:

```typescript
app.guard(
  {
    beforeHandle: ({ request }) => {
      hub.captureLog('info', 'admin access', { path: new URL(request.url).pathname });
    },
  },
  (admin) => admin.get('/admin/users', () => []),
);
```

## Error Handling

The plugin captures the error first, so your own `onError` only has to shape the response. Register it before the routes it should cover. `code` is one of Elysia's error codes such as `NOT_FOUND`, `VALIDATION`, `PARSE`, `INTERNAL_SERVER_ERROR` or `UNKNOWN`:

```typescript
app
  .use(logtide({
    dsn: process.env.LOGTIDE_DSN,
    service: 'elysia-api',
  }))
  .onError(({ code, error }) => {
    // Already captured by the plugin
    const status = code === 'NOT_FOUND' ? 404 : code === 'VALIDATION' ? 422 : 500;
    return new Response(JSON.stringify({ error: String(error) }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
```

If your handler returns nothing, Elysia sends the error by its own rules.

## Graceful Shutdown

The plugin does not register a shutdown hook, so flush explicitly when the process gets a termination signal:

```typescript
const app = new Elysia()
  .use(logtide({ dsn: process.env.LOGTIDE_DSN, service: 'elysia-api' }))
  .listen(3000);

async function shutdown() {
  await app.stop();   // stop accepting requests
  await hub.close();  // flush buffered events and disable further capture
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
```

In containers, `SIGTERM` is what the orchestrator sends first, so this is the path that matters for [Docker](/integrations/docker/) deployments.

## Tracing

The plugin sends every request to LogTide as a span, so it shows up in the trace explorer next to the logs written during the same request. This section describes version 0.14.0 and later. The plugin works on its own, also on Bun. The OpenTelemetry preset is optional, Node.js only, and adds spans from other instrumented libraries to the same trace.

### Preset

`configureTracing` from `@logtide/opentelemetry` sets up the OpenTelemetry Node SDK to export to LogTide. Its HTTP instrumentation hooks `node:http`, so it only sees an Elysia server that runs on Node.js (with the `@elysiajs/node` adapter). On Bun there is no `node:http` server to instrument: use the plugin alone, which exports its own spans. The preset is described in the [JavaScript SDK tracing section](/docs/sdks/nodejs/#tracing).

```bash
npm install @logtide/opentelemetry @opentelemetry/api @opentelemetry/instrumentation-http @elysiajs/node
```

```typescript
// tracing.ts, started first: node --import ./tracing.js server.js
import { configureTracing } from '@logtide/opentelemetry';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';

export const provider = configureTracing({
  dsn: process.env.LOGTIDE_DSN,
  service: 'elysia-api',
  environment: 'production',
  release: '1.4.0',
  tracesSampleRate: 0.25,
  instrumentations: [new HttpInstrumentation()],
});

// server.ts
import { Elysia } from 'elysia';
import { node } from '@elysiajs/node';
import { logtide } from '@logtide/elysia';
import { provider } from './tracing.js';

const app = new Elysia({ adapter: node() })
  .use(logtide({
    dsn: process.env.LOGTIDE_DSN,
    service: 'elysia-api',
    environment: 'production',
  }))
  .get('/users/:id', ({ params }) => ({ id: params.id }))
  .listen(3000);

process.on('SIGTERM', async () => {
  await app.stop();
  await provider.shutdown(); // flushes the last batch of spans
  process.exit(0);
});
```

With the preset and the HTTP instrumentation, the instrumentation starts the server span and the plugin reuses it instead of starting a second one. It renames the span, sets `http.route` and the status, and records exceptions on it. Logs and the `traceparent` response header carry its ids. Without an active OpenTelemetry span the plugin traces the request itself.

### What the plugin does

- It starts a server span for every request. The name is `{METHOD} {route template}`, for example `GET /api/users/:id`, with the prefixes of groups. The same template is set as `http.route`. When no route matched the name is just the method. The raw path stays in `http.target` and the query string in `http.query_string`, never in the name.
- A valid inbound `traceparent` (and `tracestate`) becomes the parent, so the trace continues across services. An invalid header or an all-zero id starts a new trace.
- The response gets a `traceparent` header with the id of the span and its real sampled flag.
- An error that Elysia reports to `onError` is recorded as an `exception` event with type, message and stack trace.
- The final response status decides whether the span is an error. 5xx is an error, with the error message as status message. 4xx is not: a 404, a validation error or a status set by your `onError` hook does not count in the error rate.
- When the client goes away before the response completes, the span still ends with status 499 and `http.request.aborted`. It is not an error.

The root export `@logtide/elysia` targets Elysia 1.0 to 1.4. For Elysia 2.x import the plugin from `@logtide/elysia/next` instead, and do not mix the two. The 2.x plugin wraps the fetch handler, which keeps spans correct on client aborts, on responses returned early by other plugins and on WebSocket upgrades. It also treats responses Elysia produced on purpose with a 4xx status (`status()`, `NotFound`, validation failures, tagged `HTTPError`s, a raw `Response`) as normal traffic: there is no exception event and no error log for them. The 1.4 plugin records every error that reaches `onError`, 4xx included, as an exception event and an error log, while the span status still follows the final status.

### Manual spans

The Elysia plugins do not put the request scope on the Elysia context, so `withSpan` from `@logtide/core` has no request span to attach to. When you run on Node.js with the preset, create child spans with the OpenTelemetry API. They are children of the server span and exported to LogTide with it.

```typescript
import { trace, SpanStatusCode } from '@opentelemetry/api';

const tracer = trace.getTracer('orders');

app.get('/orders/:id', ({ params }) =>
  tracer.startActiveSpan('load-order', async (span) => {
    try {
      span.setAttribute('order.id', params.id);
      return await loadOrder(params.id);
    } catch (error) {
      span.recordException(error as Error);
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  }),
);
```

### Sampling

`tracesSampleRate` on the plugin is the share of new traces to keep, from 0 to 1. The default is 1, which keeps every trace.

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
- A client abort ends the span (status 499, `http.request.aborted`) and is not an error. On `/next` that used to be an error span. Elysia 1.4 also reported the status of an error span as 200 and now reports the real one.
- On `/next`, a 4xx that your error hook maps is no longer an error span.
- The exported spans are strict OTLP/JSON, with the real SDK version in the scope and `intValue` or `doubleValue` attributes.
- The OpenTelemetry preset needs `@opentelemetry/api` installed. The integration package itself has no OpenTelemetry dependency.

### Known limits

- No request scope is exposed, so manual spans through `@logtide/core` cannot be attached to the request span. Use the OpenTelemetry API with the preset on Node.js.
- The preset needs a server on `node:http`. On Bun the plugin exports its own spans, and spans you create with the OpenTelemetry API are not connected to them.
- Register the plugin first. Elysia applies hooks only to routes registered after them.
- Spans are exported in batches. Flush on shutdown (`hub.close()`, plus `provider.shutdown()` with the preset) or the last spans are lost.

## Next Steps

- [JavaScript SDK](/docs/sdks/nodejs/) - Core SDK reference
- [Elysia SDK Reference](/docs/sdks/elysia/) - Full API documentation
- [Docker Integration](/integrations/docker/) - Container deployments
