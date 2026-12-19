---
title: "Node.js SDK Integration"
description: "Send structured logs from Node.js applications to LogTide with automatic batching, retries, and console interception."
category: "language"
difficulty: "easy"
sdk: "javascript"
brandIcon: "simple-icons:nodedotjs"
highlights:
  - "DSN-based configuration"
  - "Distributed tracing"
  - "Breadcrumbs & scopes"
  - "TypeScript support"
relatedIntegrations:
  - "docker"
  - "express"
  - "fastify"
relatedUseCases:
  - "gdpr-compliance"
keywords:
  - "nodejs logging"
  - "node.js logs"
  - "javascript logging"
  - "typescript logging"
  - "node structured logging"
faqs:
  - question: "How do I send Node.js application logs to LogTide?"
    answer: "Install @logtide/core, call hub.init with your DSN and service name, then use hub.captureLog to emit structured logs at levels like debug, info, warn, error, and critical. Logs are automatically batched and flushed every 5 seconds or after 100 entries by default."
  - question: "Does the LogTide Node.js SDK support TypeScript?"
    answer: "Yes. @logtide/core ships with full TypeScript type definitions and works with Node.js 18 or later. Framework-specific packages such as @logtide/express, @logtide/fastify, and @logtide/nextjs are also available and equally typed."
  - question: "What is the performance overhead of using the LogTide JavaScript SDK?"
    answer: "The SDK batches logs in memory and sends them in the background, so a log call does not wait on the network. A single network call is made per batch of up to 100 logs."
  - question: "Can I automatically capture console.log calls without changing all my existing code?"
    answer: "Partly. Pass new ConsoleIntegration() in the integrations array when calling hub.init, and the SDK will intercept console.log, info, warn, error, and debug calls and record them as breadcrumbs that are attached to the logs you send with hub.captureLog and hub.captureError. They are not sent to LogTide as standalone log entries."
---

The LogTide JavaScript SDK (`@logtide/core`) provides structured logging with DSN-based configuration, automatic batching, distributed tracing (W3C Trace Context), breadcrumbs, and scopes.

## Why use the LogTide JavaScript SDK?

- **DSN-based config**: Single connection string for all settings
- **Distributed tracing**: W3C Trace Context propagation across services, with OpenTelemetry export through `@logtide/opentelemetry`
- **Breadcrumbs**: Trail of events leading up to errors
- **Scopes**: Per-request context isolation
- **Console interception**: Record `console.*` calls as breadcrumbs attached to later logs
- **TypeScript**: Full type definitions included

## Prerequisites

- Node.js 18+ (LTS recommended)
- npm, yarn, or pnpm
- LogTide instance with a DSN

## Installation

```bash
npm install @logtide/core
```

This guide covers release 0.14.0. For framework-specific integration, install the corresponding package instead:

```bash
npm install @logtide/express    # Express.js
npm install @logtide/fastify    # Fastify
npm install @logtide/nextjs     # Next.js
npm install @logtide/nuxt       # Nuxt
npm install @logtide/sveltekit  # SvelteKit
npm install @logtide/hono       # Hono
npm install @logtide/angular    # Angular
npm install @logtide/elysia     # Elysia
```

## Quick Start (5 minutes)

### Basic Setup

```typescript
import { hub } from '@logtide/core';

hub.init({
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: process.env.NODE_ENV,
  release: '1.0.0',
});

// Capture logs
hub.captureLog('info', 'Application started', {
  version: '1.0.0',
  environment: process.env.NODE_ENV,
});

// Different log levels
hub.captureLog('debug', 'Debug information');
hub.captureLog('info', 'User logged in', { userId: '123' });
hub.captureLog('warn', 'Rate limit approaching', { current: 90, max: 100 });
hub.captureLog('error', 'Failed to process payment', { orderId: '456' });
hub.captureLog('critical', 'Database connection lost');

// Graceful shutdown - flush remaining logs
process.on('SIGTERM', async () => {
  await hub.close();
  process.exit(0);
});
```

### Environment Variables

Store your DSN in an environment variable:

```bash
# .env
LOGTIDE_DSN=https://lp_abc123@api.logtide.dev
```

## Configuration Options

```typescript
import { hub, ConsoleIntegration, GlobalErrorIntegration } from '@logtide/core';

hub.init({
  // Required
  dsn: process.env.LOGTIDE_DSN,

  // Recommended
  service: 'api-server',
  environment: process.env.NODE_ENV,
  release: process.env.npm_package_version,

  // Batching (optional)
  batchSize: 100,        // Flush after N logs (default: 100)
  flushInterval: 5000,   // Flush every N ms (default: 5000)

  // Reliability (optional)
  maxRetries: 3,
  circuitBreakerThreshold: 5,
  circuitBreakerResetMs: 30000,

  // Tracing (optional)
  tracesSampleRate: 1.0,

  // Integrations (optional)
  integrations: [
    new ConsoleIntegration(),
    new GlobalErrorIntegration(),
  ],
});
```

## Express.js Integration

For Express apps, use the dedicated `@logtide/express` package:

```typescript
import express from 'express';
import { hub } from '@logtide/core';
import { logtide } from '@logtide/express';

const app = express();
app.use(logtide({
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
}));

app.get('/users/:id', (req, res) => {
  req.logtideScope.setTag('userId', req.params.id);
  res.json({ id: req.params.id });
});
```

See the [Express integration guide](/integrations/express/) for full details.

## Fastify Integration

For Fastify apps, use the dedicated `@logtide/fastify` package:

```typescript
import Fastify from 'fastify';
import { logtide } from '@logtide/fastify';

const fastify = Fastify();
await fastify.register(logtide, {
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
});

fastify.get('/users/:id', async (request) => {
  request.logtideScope.setTag('userId', request.params.id);
  return { id: request.params.id };
});
```

See the [Fastify integration guide](/integrations/fastify/) for full details.

## Tracing

Install the preset next to the OpenTelemetry API and call `configureTracing` before the instrumented modules are imported:

```bash
npm install @logtide/opentelemetry @opentelemetry/api @opentelemetry/instrumentation-http @opentelemetry/instrumentation-express
```

```typescript
import { configureTracing } from '@logtide/opentelemetry';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';

const provider = configureTracing({
  dsn: process.env.LOGTIDE_DSN,
  service: 'api-server',
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.25, // omit to keep every trace
  instrumentations: [new HttpInstrumentation(), new ExpressInstrumentation()],
});

// on shutdown
await provider.shutdown();
```

The framework middleware names server spans `{METHOD} {route template}` (for example `GET /api/users/:id`) and continues an inbound `traceparent`. The final HTTP status decides whether a span is an error: 5xx is, 4xx (including thrown errors) and client aborts are not. The sample rate is applied once per trace by trace id. If the project in LogTide also has a rate, the share kept is roughly the lower of the two, not their product. See the [JavaScript SDK reference](/docs/sdks/nodejs/#tracing) for manual spans, sampling and the upgrade notes for 0.14.0.

## Error Capture

```typescript
try {
  await processPayment(orderId);
} catch (error) {
  hub.captureError(error, {
    extra: { orderId },
    tags: { module: 'payments' },
  });
}
```

## Scopes & Breadcrumbs

```typescript
// Add breadcrumbs for debugging context
hub.addBreadcrumb({
  type: 'custom',
  category: 'auth',
  message: 'User authenticated',
  level: 'info',
  timestamp: Date.now(),
});

// Framework SDKs create per-request scopes automatically.
// For manual scopes:
const client = hub.getClient();
const scope = client.createScope();
scope.setTag('handler', 'payment');
scope.setExtra('userId', 'user-123');
client.captureError(new Error('Payment failed'), {}, scope);
```

## Console Interception

```typescript
import { hub, ConsoleIntegration } from '@logtide/core';

hub.init({
  dsn: process.env.LOGTIDE_DSN,
  integrations: [
    new ConsoleIntegration(),
  ],
});

// Recorded as breadcrumbs (attached to subsequent captured logs and errors):
console.warn('Disk space low');
console.error('Connection timeout');
```

## Production Best Practices

### 1. Always Close on Shutdown

```typescript
const shutdown = async () => {
  await hub.close();
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
```

### 2. Set Environment and Release

```typescript
hub.init({
  dsn: process.env.LOGTIDE_DSN,
  environment: process.env.NODE_ENV,
  release: process.env.npm_package_version,
});
```

### 3. Don't Log Sensitive Data

```typescript
// Avoid logging sensitive data in metadata
hub.captureLog('info', 'User action', {
  userId: user.id,
  // Don't include: passwords, tokens, credit cards
});
```

### 4. Use Appropriate Log Levels

| Level | Use Case |
|-------|----------|
| `debug` | Detailed debugging info (disabled in production) |
| `info` | Normal operations: requests, user actions |
| `warn` | Recoverable issues: rate limits, retries |
| `error` | Failures that need attention |
| `critical` | System failures requiring immediate action |

## Performance

| Metric | Value |
|--------|-------|
| Network calls | 1 per batch (100 logs default) |

## Framework Packages

| Package | Framework |
|---------|-----------|
| [`@logtide/express`](/integrations/express/) | Express.js |
| [`@logtide/fastify`](/integrations/fastify/) | Fastify |
| [`@logtide/nextjs`](/integrations/nextjs/) | Next.js |
| [`@logtide/nuxt`](/integrations/nuxt/) | Nuxt |
| [`@logtide/sveltekit`](/integrations/sveltekit/) | SvelteKit |
| [`@logtide/hono`](/integrations/hono/) | Hono |
| [`@logtide/angular`](/integrations/angular/) | Angular |
| [`@logtide/elysia`](/integrations/elysia/) | Elysia |

## Next Steps

- [JavaScript SDK Reference](/docs/sdks/nodejs/) - Full API documentation
- [Docker Integration](/integrations/docker/) - Containerized deployments
- [GDPR Compliance](/use-cases/gdpr-compliance/) - Privacy-compliant logging
