---
title: "SvelteKit Application Logging Integration"
description: "Add structured logging to SvelteKit applications with server hooks, error handling, fetch instrumentation, and client init."
category: "framework"
difficulty: "medium"
sdk: "javascript"
brandIcon: "simple-icons:svelte"
highlights:
  - "Server hook integration"
  - "Fetch instrumentation"
  - "Form action logging"
  - "Client + server support"
relatedIntegrations:
  - "nodejs"
  - "docker"
relatedUseCases: []
keywords:
  - "sveltekit logging"
  - "svelte structured logging"
  - "sveltekit error tracking"
  - "sveltekit hooks logging"
  - "svelte server logging"
faqs:
  - question: "How do I add LogTide to a SvelteKit application?"
    answer: "Install @logtide/sveltekit, then export logtideHandle and logtideHandleError from src/hooks.server.ts, passing your DSN, service name, and environment. For client-side error capture, call initLogtide from @logtide/sveltekit/client in src/hooks.client.ts and export logtideHandleError there as well."
  - question: "Can I use LogTide alongside my existing SvelteKit hooks?"
    answer: "Yes. Use SvelteKit's built-in sequence helper from @sveltejs/kit/hooks to compose logtideHandle with your other handle functions. The LogTide handle can be placed first in the sequence so it captures request context before your custom logic runs."
  - question: "Does LogTide capture errors from SvelteKit form actions?"
    answer: "Yes. Inside form action handlers you can call hub.captureError to capture exceptions and hub.addBreadcrumb to record form submission events. These are sent to LogTide with the action context so you can trace which form and route triggered the error."
  - question: "Does LogTide instrument outgoing fetch calls in SvelteKit load functions?"
    answer: "Yes. Export logtideHandleFetch from src/hooks.server.ts to automatically add traceparent headers to outgoing fetch requests made inside server load functions, enabling distributed trace propagation to downstream services."
  - question: "Does LogTide create request traces in SvelteKit?"
    answer: "Yes. logtideHandle starts one server span per request, named after the SvelteKit route id (for example GET /blog/[slug]), and exports it. Set tracesSampleRate in its options to sample traces. A 5xx response marks the span as an error, a 4xx does not."
---

LogTide's SvelteKit SDK integrates through SvelteKit's hooks system: `handle`, `handleError`, and `handleFetch`, with support for both server-side and client-side error capture.

## Why use LogTide with SvelteKit?

- **Hook-based**: Integrates through SvelteKit's native hooks
- **Fetch instrumentation**: Trace propagation on server-side fetches
- **Form actions**: Capture errors in form action handlers
- **Client + server**: Error capture on both sides
- **Load functions**: Context available in server load functions

## Prerequisites

- SvelteKit 2.x
- Node.js 18+
- LogTide instance with a DSN

## Installation

```bash
npm install @logtide/sveltekit
```

## Quick Start

### Server Hooks

```typescript
// src/hooks.server.ts
import { env } from '$env/dynamic/private';
import { logtideHandle, logtideHandleError } from '@logtide/sveltekit/server';

export const handle = logtideHandle({
  dsn: env.LOGTIDE_DSN,
  service: 'sveltekit-app',
  environment: import.meta.env.MODE,
});
export const handleError = logtideHandleError();
```

### Client Hooks

The browser needs its own initialization, otherwise `handleError` has no client to report to. Use a `VITE_`-prefixed variable (or `$env/static/public`), since only those are exposed to client code:

```typescript
// src/hooks.client.ts
import { initLogtide } from '@logtide/sveltekit/client';
import { logtideHandleError } from '@logtide/sveltekit/server';

initLogtide({
  dsn: import.meta.env.VITE_LOGTIDE_DSN,
  service: 'sveltekit-app',
});

export const handleError = logtideHandleError();
```

## Tracing

`logtideHandle` starts one server span per request and exports it, so no extra package is needed (`@logtide/sveltekit` 0.14.0 or later). The span is named after the route id, for example `GET /blog/[slug]`, and a valid inbound `traceparent` becomes its parent. The response carries a `traceparent` header with the real sampled flag.

The final HTTP status decides whether the span is an error: 5xx is, 4xx (including the response of `error(404, ...)`) is not. An unexpected error that reaches `logtideHandleError` is recorded on the span as an `exception` event.

```typescript
// src/hooks.server.ts
import { env } from '$env/dynamic/private';
import { logtideHandle, logtideHandleError, logtideHandleFetch } from '@logtide/sveltekit/server';

export const handle = logtideHandle({
  dsn: env.LOGTIDE_DSN,
  service: 'sveltekit-app',
  tracesSampleRate: 0.25, // omit to keep every trace
});
export const handleError = logtideHandleError();
export const handleFetch = logtideHandleFetch();
```

`tracesSampleRate` is the share of new traces to keep. The decision is made once per trace, from the trace id, so a kept trace is complete. The SDK samples first, and a project can also have its own rate on the server. Both rates are thresholds on the same randomness, the last 14 hex digits of the trace id, so the share of traces kept ends up close to the lower of the two rates, not their product. Counts and error rates in LogTide stay estimates of what the app handled. See [Trace Sampling](/docs/trace-sampling/).

See the [SvelteKit SDK Reference](/docs/sdks/sveltekit/#tracing) for manual spans, upgrading and known limits.

## Composing with Other Hooks

```typescript
import { sequence } from '@sveltejs/kit/hooks';
import { env } from '$env/dynamic/private';
import { logtideHandle } from '@logtide/sveltekit/server';

export const handle = sequence(
  logtideHandle({
    dsn: env.LOGTIDE_DSN,
    service: 'sveltekit-app',
    environment: import.meta.env.MODE,
  }),
  ({ event, resolve }) => {
    // Your custom logic
    return resolve(event);
  }
);
```

## Fetch Instrumentation

```typescript
// src/hooks.server.ts
import { logtideHandleFetch } from '@logtide/sveltekit/server';

export const handleFetch = logtideHandleFetch();
// Outgoing fetches from load functions include traceparent headers
```

## Load Functions

```typescript
// src/routes/users/[id]/+page.server.ts
import { error } from '@sveltejs/kit';
import { hub } from '@logtide/core';

export async function load({ params, fetch }) {
  hub.captureLog('info', 'Loading user', { userId: params.id });

  const res = await fetch(`/api/users/${params.id}`);
  if (!res.ok) {
    hub.captureLog('warn', 'User not found', { userId: params.id });
    throw error(404, 'Not found');
  }

  return { user: await res.json() };
}
```

## Form Actions

```typescript
// src/routes/settings/+page.server.ts
import { fail } from '@sveltejs/kit';
import { hub } from '@logtide/core';

export const actions = {
  update: async ({ request }) => {
    const data = await request.formData();

    hub.addBreadcrumb({
      type: 'ui',
      category: 'form',
      message: 'Settings form submitted',
      timestamp: Date.now(),
    });

    try {
      await updateSettings(Object.fromEntries(data));
      hub.captureLog('info', 'Settings updated');
      return { success: true };
    } catch (error) {
      hub.captureError(error);
      return fail(500, { message: 'Update failed' });
    }
  },
};
```

## Next Steps

- [JavaScript SDK](/docs/sdks/nodejs/) - Core SDK reference
- [SvelteKit SDK Reference](/docs/sdks/sveltekit/) - Full API documentation
- [Docker Integration](/integrations/docker/) - Container deployments
