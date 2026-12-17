---
title: "Angular Application Logging Integration"
description: "Add structured logging to Angular applications with ErrorHandler, HttpInterceptor, and standalone or NgModule providers."
category: "framework"
difficulty: "medium"
sdk: "javascript"
brandIcon: "simple-icons:angular"
highlights:
  - "Angular ErrorHandler"
  - "HttpInterceptor tracing"
  - "Standalone + NgModule"
  - "Component context capture"
relatedIntegrations:
  - "nodejs"
  - "docker"
relatedUseCases: []
keywords:
  - "angular logging"
  - "angular error tracking"
  - "angular structured logging"
  - "angular http interceptor logging"
  - "angular error handler"
faqs:
  - question: "How do I add LogTide logging to an Angular application?"
    answer: "Install the @logtide/angular package and call provideLogtide() in your bootstrapApplication providers (standalone, together with provideHttpClient(withInterceptorsFromDi())) or spread getLogtideProviders() inside your NgModule providers array. Both approaches require only your DSN, service name, and environment."
  - question: "Do I need to manually wrap every component to capture errors?"
    answer: "No. provideLogtide() registers a custom Angular ErrorHandler that automatically captures all uncaught errors across components, services, and templates, tagging each one with whether it happened inside or outside the Angular zone."
  - question: "Does LogTide trace outgoing HTTP requests made with Angular HttpClient?"
    answer: "Yes. The included HttpInterceptor creates a client span for every outgoing HttpClient request, adds a W3C traceparent header so your backend joins the same trace, and captures failed requests as errors, with no changes needed to your service code. If the API is on another origin, it must allow the traceparent and tracestate headers in its CORS configuration."
  - question: "Can I send manual log events alongside the automatic error capture?"
    answer: "Yes. Import hub from @logtide/core anywhere in your application to call hub.captureLog(), hub.captureError(), or hub.addBreadcrumb() for custom events alongside the automatic error and HTTP tracking."
---

LogTide's Angular SDK provides a custom ErrorHandler for automatic error capture, an HttpInterceptor for distributed tracing, and providers for both standalone and NgModule-based applications.

## Why use LogTide with Angular?

- **Automatic error capture**: Custom ErrorHandler catches all uncaught errors
- **HTTP tracing**: HttpInterceptor adds traceparent headers to outgoing requests
- **Zone context**: Errors are tagged with whether they happened inside or outside NgZone
- **Single setup**: `provideLogtide()` registers everything in one call
- **Both styles**: Supports standalone and NgModule-based apps

## Prerequisites

- Angular 17+ (standalone or NgModule)
- LogTide instance with a DSN

## Installation

```bash
npm install @logtide/angular
```

## Standalone Setup (Angular 17+)

```typescript
// main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { provideLogtide } from '@logtide/angular';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [
    // required so the class-based LogtideHttpInterceptor is picked up
    provideHttpClient(withInterceptorsFromDi()),
    provideLogtide({
      dsn: 'https://lp_abc123@api.logtide.dev',
      service: 'angular-app',
      environment: 'production',
      release: '1.0.0',
    }),
  ],
});
```

## NgModule Setup

```typescript
// app.module.ts
import { NgModule } from '@angular/core';
import { getLogtideProviders } from '@logtide/angular';

@NgModule({
  providers: [
    ...getLogtideProviders({
      dsn: 'https://lp_abc123@api.logtide.dev',
      service: 'angular-app',
      environment: 'production',
    }),
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
```

## Automatic Error Capture

Uncaught errors in components, services, and templates are captured automatically:

```typescript
@Component({ selector: 'app-dashboard', template: '...' })
export class DashboardComponent implements OnInit {
  ngOnInit() {
    // If this throws, LogTide captures it via the custom ErrorHandler,
    // tagged with the mechanism and whether it ran inside NgZone
    this.loadData();
  }
}
```

## HTTP Interceptor

Every request made through `HttpClient` gets a client span, a `traceparent` header and breadcrumbs:

```typescript
@Injectable()
export class UserService {
  constructor(private http: HttpClient) {}

  getUser(id: string) {
    // traceparent header added automatically, span named "GET <host>"
    // Failed requests captured as errors
    return this.http.get<User>(`/api/users/${id}`);
  }
}
```

A few things to know:

- Each request starts its own trace, and the span is named `{METHOD} {host}`. The path and query are in the `http.url` span attribute.
- Set `tracesSampleRate` (0 to 1) in the `provideLogtide` options to keep only a share of traces. The decision is made once per trace.
- The header goes to every origin the app calls through `HttpClient`. A cross-origin API must allow `traceparent` and `tracestate` in `Access-Control-Allow-Headers`, or the preflight fails.
- Any non-2xx response, 4xx included, ends the span with an error status, because `HttpClient` raises an error for it.

See [Angular SDK Reference](/docs/sdks/angular/#tracing) for sampling, manual spans and upgrade notes.

## Manual Logging in Components

```typescript
import { hub } from '@logtide/core';

@Component({ selector: 'app-checkout', template: '...' })
export class CheckoutComponent {
  purchase() {
    hub.addBreadcrumb({
      type: 'ui',
      category: 'ui',
      message: 'Purchase button clicked',
      timestamp: Date.now(),
    });

    try {
      // process purchase...
      hub.captureLog('info', 'Purchase completed', { orderId: '123' });
    } catch (error) {
      hub.captureError(error, {
        tags: { module: 'checkout' },
      });
    }
  }
}
```

## Next Steps

- [JavaScript SDK](/docs/sdks/nodejs/) - Core SDK reference
- [Angular SDK Reference](/docs/sdks/angular/) - Full API documentation
- [Docker Integration](/integrations/docker/) - Container deployments
