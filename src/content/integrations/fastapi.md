---
title: "FastAPI Application Logging Integration"
description: "Add structured logging to FastAPI apps with the LogTide Python SDK: async middleware, dependency injection, WebSocket support, and Uvicorn deployment."
category: "framework"
difficulty: "easy"
sdk: "python"
brandIcon: "simple-icons:fastapi"
highlights:
  - "Built-in async middleware"
  - "Dependency injection logging"
  - "WebSocket event tracing"
  - "Background task logging"
relatedIntegrations:
  - "python"
  - "docker"
  - "postgresql"
relatedUseCases:
  - "api-monitoring"
  - "security-monitoring"
keywords:
  - "fastapi logging"
  - "fastapi structured logging"
  - "fastapi middleware"
  - "fastapi request tracing"
  - "fastapi websocket logging"
  - "fastapi async logging"
faqs:
  - question: "How do I add structured logging to a FastAPI application?"
    answer: "Install logtide-sdk[fastapi], create a LogTideClient with your API URL and key, then call app.add_middleware(LogTideFastAPIMiddleware, client=client, service_name=...) after creating the FastAPI instance. Every request is automatically logged with method, path, status code, duration in milliseconds, and a trace ID."
  - question: "Does the LogTide FastAPI middleware support async and high-throughput workloads?"
    answer: "Yes. The middleware is built for async use and ships logs in the background through batching. The built-in middleware uses the synchronous LogTideClient, which only buffers entries in memory and ships them in the background. In your own async code you can install logtide-sdk[fastapi,async] and use AsyncLogTideClient (its log methods are awaited)."
  - question: "Can I inject a request-scoped logger into FastAPI route handlers?"
    answer: "Yes. A RequestLogger class is wired via FastAPI dependency injection using Depends(get_logger). The SDK reads the inbound W3C traceparent header in the middleware (or uses the OpenTelemetry server span when you call configure_tracing), and every log call made during the request picks up that trace ID by itself, so the injected logger does not need to pass it."
  - question: "Does LogTide support logging for FastAPI WebSocket connections?"
    answer: "Yes. You can call client.info and client.debug directly inside your WebSocket endpoint to log connection open, message received, and connection closed events with a unique connection ID. Use debug level for individual message events and info only for connection lifecycle events to avoid log flooding in high-traffic scenarios."
---

LogTide's Python SDK ships a built-in FastAPI/Starlette middleware for automatic structured logging with timing, trace IDs and optional OpenTelemetry spans. This guide covers middleware setup, dependency-based logging, WebSocket tracing, background tasks, and production deployment with Uvicorn.

## Why use LogTide with FastAPI?

- **Built-in async middleware**: `LogTideFastAPIMiddleware` handles request/response logging automatically
- **Non-blocking**: The middleware buffers entries and ships them in the background; `AsyncLogTideClient` is available for your own async code
- **Dependency injection**: Inject a request-scoped logger into any endpoint via `Depends()`
- **WebSocket support**: Log WebSocket connection lifecycle and message events
- **Background tasks**: Trace background task execution back to the originating request

## Prerequisites

- Python 3.10+ (3.11+ recommended for performance)
- FastAPI 0.100+
- LogTide instance with API key

## Installation

```bash
pip install logtide-sdk[fastapi]
```

For the async client:

```bash
pip install logtide-sdk[fastapi,async]
```

## Quick Start

```python
# main.py
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from logtide_sdk import LogTideClient, ClientOptions
from logtide_sdk.middleware import LogTideFastAPIMiddleware

# Create client at module level so it is available for add_middleware()
client = LogTideClient(
    ClientOptions(
        api_url=os.environ["LOGTIDE_API_URL"],
        api_key=os.environ["LOGTIDE_API_KEY"],
        global_metadata={
            "environment": os.environ.get("APP_ENV", "production"),
            "version": os.environ.get("APP_VERSION", "unknown"),
        },
    )
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.logtide = client
    yield
    client.close()


app = FastAPI(title="My API", lifespan=lifespan)
app.add_middleware(LogTideFastAPIMiddleware, client=client, service_name="fastapi-app")


@app.get("/")
async def root():
    return {"message": "Hello, World!"}
```

### Simpler Setup (Sync Client)

```python
import os
from fastapi import FastAPI
from logtide_sdk import LogTideClient, ClientOptions
from logtide_sdk.middleware import LogTideFastAPIMiddleware

app = FastAPI()
client = LogTideClient(ClientOptions(
    api_url=os.environ["LOGTIDE_API_URL"],
    api_key=os.environ["LOGTIDE_API_KEY"],
))

app.add_middleware(LogTideFastAPIMiddleware, client=client, service_name="fastapi-app")
```

### Environment Variables

```bash
export LOGTIDE_API_URL="http://your-logtide-instance:8080"
export LOGTIDE_API_KEY="lp_your_api_key_here"
uvicorn main:app --reload
```

## Tracing

The SDK handles W3C `traceparent` itself. The middleware reads the inbound `traceparent` header and tags every log of the request with its trace ID, so you do not parse or forward headers by hand. The legacy `X-Trace-ID` header is only a fallback and is ignored once tracing is configured.

To export spans to LogTide, add the `otel` extra and call `configure_tracing` before the app starts handling requests. The middleware then opens a server span per request, named from the route template (for example `GET /api/users/{user_id}`), continues the inbound `traceparent` as its parent, and records unhandled exceptions on the span. The final HTTP status decides whether the span is an error: 5xx is, 4xx is not, also when the 4xx comes from an exception. The `otel` extra needs OpenTelemetry 1.45.2 or newer. Request logs carry the span's trace ID and span ID.

```bash
pip install "logtide-sdk[fastapi,otel]"
```

```python
from logtide_sdk.otel import configure_tracing

provider = configure_tracing(
    dsn="https://lp_your_api_key_here@logs.example.com",
    service="fastapi-app",
    traces_sample_rate=0.25,
)
```

Call `provider.shutdown()` in the lifespan handler after `client.close()`. See the [Python SDK tracing section](/docs/sdks/python/#tracing) for the sampling rate, manual spans, outgoing calls and upgrade notes.

## Skipped Paths

When `skip_health_check=True` (the default), the middleware skips logging for `/health`, `/healthz`, `/docs`, `/redoc`, and `/openapi.json`. Use `skip_paths` for any additional paths:

```python
app.add_middleware(
    LogTideFastAPIMiddleware,
    client=client,
    service_name="fastapi-app",
    skip_paths=["/metrics", "/ready"],
)
```

## Request Logging Output

Each request generates a structured request log and a response log like this one:

```json
{
  "level": "info",
  "message": "GET /api/users/42 200 (12ms)",
  "service": "fastapi-app",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
  "metadata": {
    "method": "GET",
    "path": "/api/users/42",
    "status": 200,
    "duration_ms": 12.4
  }
}
```

## Dependency Injection for Logging

Use FastAPI's dependency injection to provide a request-scoped logger with automatic trace context:

```python
# dependencies.py
from fastapi import Request, Depends
from logtide_sdk import LogTideClient


class RequestLogger:
    """Request-scoped logger that automatically includes trace context."""

    def __init__(self, client: LogTideClient, service: str = "api"):
        self.client = client
        self._service = service

    # The trace ID is not passed here: the client takes it from the active
    # span, or from the request scope the middleware opened.
    def info(self, message: str, metadata: dict = None):
        self.client.info(self._service, message, metadata)

    def warn(self, message: str, metadata: dict = None):
        self.client.warn(self._service, message, metadata)

    def error(self, message: str, metadata: dict = None):
        self.client.error(self._service, message, metadata)

    def debug(self, message: str, metadata: dict = None):
        self.client.debug(self._service, message, metadata)


async def get_logger(request: Request) -> RequestLogger:
    return RequestLogger(client=request.app.state.logtide)
```

### Using the Dependency in Routes

```python
# routes/users.py
from fastapi import APIRouter, Depends, HTTPException
from dependencies import RequestLogger, get_logger

router = APIRouter(prefix="/api/users", tags=["users"])

@router.get("/{user_id}")
async def get_user(user_id: int, logger: RequestLogger = Depends(get_logger)):
    logger.info("Fetching user profile", {"user_id": user_id})

    user = await user_repository.get(user_id)
    if not user:
        logger.warn("User not found", {"user_id": user_id})
        raise HTTPException(status_code=404, detail="User not found")

    return user

@router.post("/")
async def create_user(data: CreateUserRequest, logger: RequestLogger = Depends(get_logger)):
    logger.info("Creating user", {"email": data.email})

    try:
        user = await user_repository.create(data)
        logger.info("User created", {"user_id": user.id})
        return user
    except DuplicateEmailError:
        logger.warn("Duplicate email", {"email": data.email})
        raise HTTPException(status_code=409, detail="Email already exists")
```

## Background Tasks Logging

Background tasks run after the response, when the request scope and its server span are gone. Trace them back to the originating request by passing the trace ID explicitly. `current_trace_id()` returns the trace ID of the request being handled, from the OpenTelemetry server span when `configure_tracing` is set up, otherwise from the inbound `traceparent` header (or a generated one):

```python
# routes/orders.py
from fastapi import APIRouter, BackgroundTasks, Depends, Request
from logtide_sdk import LogTideClient
from logtide_sdk.scope import get_current_scope
from logtide_sdk.tracecontext import active_trace_context

router = APIRouter(prefix="/api/orders", tags=["orders"])

def current_trace_id() -> str | None:
    return active_trace_context()[0] or get_current_scope().trace_id


async def process_order_background(order_id: int, trace_id: str, client: LogTideClient):
    with client.with_trace_id(trace_id):
        client.info("worker", "Processing order", {"order_id": order_id})
        try:
            await charge_payment(order_id)
            await send_confirmation_email(order_id)
            client.info("worker", "Order processed", {"order_id": order_id})
        except Exception as e:
            client.error("worker", "Order processing failed", e)


@router.post("/")
async def create_order(
    data: CreateOrderRequest,
    background_tasks: BackgroundTasks,
    request: Request,
):
    client = request.app.state.logtide
    trace_id = current_trace_id()

    order = await order_repository.create(data)
    client.info("api", "Order created, queuing processing", {"order_id": order.id})

    # Pass trace_id explicitly - background tasks run outside the request scope
    background_tasks.add_task(process_order_background, order.id, trace_id, client)

    return {"id": order.id, "status": "processing"}
```

## WebSocket Logging

Log WebSocket connection lifecycle and message events:

```python
# routes/websocket.py
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Request
import uuid

router = APIRouter()

@router.websocket("/ws/{channel}")
async def websocket_endpoint(websocket: WebSocket, channel: str):
    client = websocket.app.state.logtide
    connection_id = str(uuid.uuid4())

    await websocket.accept()
    client.info("websocket", "Connection opened", {"connection_id": connection_id, "channel": channel})

    try:
        while True:
            data = await websocket.receive_text()
            client.debug("websocket", "Message received", {
                "connection_id": connection_id,
                "channel": channel,
                "size": len(data),
            })
            await websocket.send_text(f"Echo: {data}")

    except WebSocketDisconnect as e:
        client.info("websocket", "Connection closed", {
            "connection_id": connection_id,
            "channel": channel,
            "close_code": e.code,
        })
    except Exception as e:
        client.error("websocket", "Connection error", e)
```

## Exception Handlers

Register global exception handlers with structured logging:

```python
# main.py
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from logtide_sdk import serialize_exception

def register_exception_handlers(app: FastAPI):
    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        app.state.logtide.error(
            "api",
            f"Unhandled exception: {type(exc).__name__}",
            {**serialize_exception(exc), "path": request.url.path},
        )
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error"},
        )
```

## Async Client

`LogTideFastAPIMiddleware` calls the client synchronously, so it must be given a `LogTideClient`. Use `AsyncLogTideClient` for your own logging in async code, and `await` its log methods:

```python
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from logtide_sdk import AsyncLogTideClient, LogTideClient, ClientOptions
from logtide_sdk.middleware import LogTideFastAPIMiddleware

options = ClientOptions(
    api_url=os.environ["LOGTIDE_API_URL"],
    api_key=os.environ["LOGTIDE_API_KEY"],
)
sync_client = LogTideClient(options)  # used by the middleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with AsyncLogTideClient(options) as client:
        app.state.logtide_async = client  # await client.info("api", "message")
        yield
    sync_client.close()


app = FastAPI(lifespan=lifespan)
app.add_middleware(LogTideFastAPIMiddleware, client=sync_client, service_name="fastapi-app")
```

## Uvicorn Deployment

### Run with Uvicorn

```bash
# Development
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Production
uvicorn main:app \
    --host 0.0.0.0 \
    --port 8000 \
    --workers 4 \
    --loop uvloop \
    --http httptools \
    --no-access-log
```

## Docker Deployment

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser
USER appuser

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
```

```yaml
# docker-compose.yml
services:
  api:
    build: .
    ports:
      - "8000:8000"
    environment:
      - APP_ENV=production
      - LOGTIDE_API_URL=${LOGTIDE_API_URL}
      - LOGTIDE_API_KEY=${LOGTIDE_API_KEY}
      - DATABASE_URL=postgresql+asyncpg://user:pass@db:5432/myapp
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:16-alpine
    environment:
      - POSTGRES_DB=myapp
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=pass
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U user -d myapp"]
      interval: 10s
      timeout: 5s
      retries: 5
```

## Performance

| Metric | Value |
|--------|-------|
| Network calls | 1 per batch (100 logs default) |
| Uvicorn worker compatibility | uvloop, asyncio |

## Troubleshooting

### Logs not appearing

1. Enable debug mode: `ClientOptions(..., debug=True)`
2. Verify the lifespan handler initializes the client before routes are called
3. Check circuit breaker state: `print(app.state.logtide.get_circuit_breaker_state())`

### Middleware not capturing requests

Add the middleware **after** creating the `FastAPI` instance but **before** including routers:

```python
app = FastAPI(lifespan=lifespan)
app.add_middleware(LogTideFastAPIMiddleware, client=client, service_name="fastapi-app")
app.include_router(users_router)
```

### Trace ID missing in background tasks

Background tasks run outside the request scope. Always pass `trace_id` explicitly, read from the request before queuing the task (see `current_trace_id()` above):

```python
background_tasks.add_task(my_task, trace_id=current_trace_id())
```

### WebSocket logs flooding

For high-traffic WebSocket connections, use `debug` level for individual messages and `info` only for connection events. Set `debug=False` in production `ClientOptions`.

## Next Steps

- [Python SDK Reference](/integrations/python/) - Full SDK documentation
- [Docker Integration](/integrations/docker/) - Container deployment patterns
- [PostgreSQL Integration](/integrations/postgresql/) - Database logging correlation
- [API Monitoring](/use-cases/api-monitoring/) - Endpoint performance tracking
- [Security Monitoring](/use-cases/security-monitoring/) - Threat detection and alerting
