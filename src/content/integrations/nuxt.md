---
title: "Nuxt Application Logging Integration"
description: "Add structured logging to Nuxt applications with a zero-config module, runtime config injection, and server/client support."
category: "framework"
difficulty: "easy"
sdk: "javascript"
brandIcon: "simple-icons:nuxtdotjs"
highlights:
  - "Zero-config module"
  - "Runtime config injection"
  - "Server + client capture"
  - "Composable API"
relatedIntegrations:
  - "nodejs"
  - "docker"
relatedUseCases: []
keywords:
  - "nuxt logging"
  - "nuxt structured logging"
  - "nuxt error tracking"
  - "nuxt module logging"
  - "vue ssr logging"
faqs:
  - question: "How do I add LogTide logging to my Nuxt application?"
    answer: "Install @logtide/nuxt, add it to the modules array in nuxt.config.ts, and set the dsn option pointing to your LogTide DSN. The module handles initialization on both the server and client automatically with no additional setup required."
  - question: "Does @logtide/nuxt support separate logging for server-side and client-side code?"
    answer: "Yes. The module auto-initializes on both the Nitro server and the Vue client. Your dsn is injected through Nuxt runtime config: server code reads the private runtimeConfig.logtide and the browser reads runtimeConfig.public.logtide, both populated from the same dsn (or apiUrl/apiKey) set in nuxt.config.ts."
  - question: "How do I log events from Vue components in a Nuxt application?"
    answer: "Import useLogtide from #imports inside your Vue component, then call methods like captureLog, captureError, and addBreadcrumb on the returned composable. This works in both client-side and universal rendering contexts."
  - question: "Can I override the LogTide DSN at deploy time without rebuilding my Nuxt app?"
    answer: "Yes. The module injects configuration through Nuxt runtime config, so you can override the DSN at deploy time with the NUXT_LOGTIDE_DSN (server) and NUXT_PUBLIC_LOGTIDE_DSN (client) environment variables without triggering a new build. A dsn (or apiUrl) must be set in nuxt.config.ts at build time, otherwise the module skips initialization."
  - question: "Why did @logtide/nuxt not work in older versions?"
    answer: "Versions 0.8.0 to 0.13.0 were published without their runtime files, so the module could not load its server and client plugins. Version 0.14.0 is the first one that works. Update to 0.14.0 or later and rebuild."
  - question: "Does the Nuxt module create request traces?"
    answer: "Yes. Since 0.14.0 the Nitro plugin starts one server span per request, named like GET /api/users/:id after the matched route, and exports it to LogTide. Set tracesSampleRate in the logtide config to sample traces."
---

LogTide's Nuxt module provides zero-config structured logging for Nuxt applications with automatic server and client initialization, runtime config injection, and Vue composables.

## Why use LogTide with Nuxt?

- **Zero-config**: Add module to nuxt.config.ts and it works
- **Runtime config**: DSN injected via Nuxt runtime config, overridable at deploy time
- **Server + client**: Auto-initializes on both sides
- **Composable API**: `useLogtide()` composable for Vue components
- **Error capture**: Automatic on server and client

> Use `@logtide/nuxt` 0.14.0 or later. Versions 0.8.0 to 0.13.0 were published without their runtime files, so the module did not work.

## Prerequisites

- Nuxt 3.x
- Node.js 18+
- LogTide instance with a DSN

## Installation

```bash
npm install @logtide/nuxt@^0.14.0
```

Peer dependencies: `nuxt` and `@nuxt/kit` (`>=3.0.0`), `h3` (`^1.8.0`) and `nitropack` (`^2.0.0`). A Nuxt 3 project already has them.

## Quick Start

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@logtide/nuxt'],

  logtide: {
    dsn: process.env.LOGTIDE_DSN,
    service: 'nuxt-app',
    environment: process.env.NODE_ENV,
  },
});
```

That's all you need. The module handles initialization, error capture, and provides composables.

## Configuration

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@logtide/nuxt'],

  logtide: {
    dsn: process.env.LOGTIDE_DSN,
    // Or, instead of a dsn:
    // apiUrl: process.env.LOGTIDE_API_URL,
    // apiKey: process.env.LOGTIDE_API_KEY,

    service: 'nuxt-app',
    environment: process.env.NODE_ENV,
    release: '1.0.0',

    // Tracing
    tracesSampleRate: 1.0,
  },
});
```

The same configuration is applied to both the server (Nitro) and the client (Vue). There is no separate client/server toggle.

## Tracing

The Nitro plugin of the module starts one server span per request and exports it, so no extra package is needed. The span is named `{METHOD} {route template}`, for example `GET /api/users/:id`, and a valid inbound `traceparent` becomes its parent. Page renders and other catch-all routes have no route template, so their spans are named after the method only.

The final HTTP status decides whether the span is an error: 5xx is, 4xx (including a `createError({ statusCode: 404 })` you throw on purpose) is not, and a client that goes away before the response ends is not either. Errors are recorded on the span as an `exception` event.

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@logtide/nuxt'],
  logtide: {
    dsn: process.env.LOGTIDE_DSN,
    service: 'nuxt-app',
    tracesSampleRate: 0.25, // omit to keep every trace
  },
});
```

`tracesSampleRate` is the share of new traces to keep. The decision is made once per trace, from the trace id, so a kept trace is complete. The SDK samples first, and a project can also have its own rate on the server. Both rates are thresholds on the same randomness, the last 14 hex digits of the trace id, so the share of traces kept ends up close to the lower of the two rates, not their product. Counts and error rates in LogTide stay estimates of what the app handled. See [Trace Sampling](/docs/trace-sampling/).

See the [Nuxt SDK Reference](/docs/sdks/nuxt-sdk/#tracing) for manual spans, upgrading and known limits.

## Server-Side Usage

```typescript
// server/api/users/[id].get.ts
import { hub } from '@logtide/core';

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id');

  hub.captureLog('info', 'Fetching user', { userId: id });

  const user = await getUserById(id);
  return user;
});
```

## Client-Side Usage

```vue
<script setup>
import { useLogtide } from '#imports';

const logtide = useLogtide();

async function handleSubmit() {
  logtide.addBreadcrumb({
    type: 'ui',
    category: 'ui',
    message: 'Form submitted',
    timestamp: Date.now(),
  });

  try {
    await $fetch('/api/submit', { method: 'POST', body: formData });
    logtide.captureLog('info', 'Form submitted');
  } catch (error) {
    logtide.captureError(error);
  }
}
</script>
```

## Environment Variables

Nuxt maps `NUXT_`-prefixed environment variables onto runtime config, so you can override the DSN at deploy time without rebuilding. A `dsn` (or `apiUrl`) must still be set in `nuxt.config.ts` at build time, otherwise the module skips initialization:

```bash
NUXT_LOGTIDE_DSN=https://lp_abc123@api.logtide.dev
NUXT_PUBLIC_LOGTIDE_DSN=https://lp_client456@api.logtide.dev
```

## Next Steps

- [JavaScript SDK](/docs/sdks/nodejs/) - Core SDK reference
- [Nuxt SDK Reference](/docs/sdks/nuxt-sdk/) - Full API documentation
- [Docker Integration](/integrations/docker/) - Container deployments
