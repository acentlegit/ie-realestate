from fastapi import FastAPI, Depends, Body
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from typing import Optional
from contextlib import asynccontextmanager
from security.oidc import get_current_user
from core.tenancy import require_tenant
from core.rate_limit import rate_limit
from security.opa import opa_authorize
from events.producer import publish
from engines import router as engines_router
from db.init_db import init_tables
import uuid

ALLOWED_ORIGINS = {
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:80",
    "http://127.0.0.1:80",
}


class EnsureCORSHeadersMiddleware(BaseHTTPMiddleware):
    """Ensure CORS headers are on every response so browser never blocks on missing header."""

    async def dispatch(self, request: Request, call_next) -> Response:
        origin = request.headers.get("origin", "")
        allow_origin = origin if origin in ALLOWED_ORIGINS else "http://localhost:3000"
        if request.method == "OPTIONS":
            return Response(
                status_code=204,
                headers={
                    "Access-Control-Allow-Origin": allow_origin,
                    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
                    "Access-Control-Allow-Headers": "*",
                    "Access-Control-Allow-Credentials": "true",
                    "Access-Control-Max-Age": "86400",
                },
            )
        response = await call_next(request)
        if "access-control-allow-origin" not in response.headers:
            response.headers["Access-Control-Allow-Origin"] = allow_origin
        if "access-control-allow-credentials" not in response.headers:
            response.headers["Access-Control-Allow-Credentials"] = "true"
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: init DB tables when DATABASE_URL is set."""
    init_tables()
    yield
    # shutdown: nothing to clean up


app = FastAPI(title="Intent Engine (Unified + Ollama)", lifespan=lifespan)

# Add first so it runs last (outer) and always adds CORS to every response
app.add_middleware(EnsureCORSHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(ALLOWED_ORIGINS),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# All engines (intent, compliance, decision, action, risk, explainability, evidence, RAG) - powered by Ollama
app.include_router(engines_router)


# Stub email endpoint so frontend does not get 405 when no email service is deployed
@app.post("/api/email/v1/send")
def email_send_stub(payload: Optional[dict] = Body(None)):
    """No-op when no email service; returns 200 so UI does not show failure."""
    return {"ok": True, "message": "Email service not configured (stub)"}

@app.post("/intent/make_offer")
def make_offer(payload: dict, user=Depends(get_current_user)):
    tenant = require_tenant(user)
    rate_limit(tenant)
    opa_authorize({
        "intent": "MAKE_OFFER",
        "user": user
    })

    event = {
        "event_id": str(uuid.uuid4()),
        "tenant": tenant,
        "intent": "MAKE_OFFER",
        "aggregate_id": payload["property_id"],
        "payload": payload
    }
    publish(event)
    return {"status": "ACCEPTED", "event": event}
