from dotenv import load_dotenv
load_dotenv()  # Load .env so DATABASE_URL and others are set before engines/db use them

from fastapi import FastAPI, Depends, Body, status
from fastapi.responses import JSONResponse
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


@app.get("/")
def root():
    """Quick check that the server is running. Use /v1/health for Ollama status."""
    return {"status": "ok", "message": "Intent Engine (Unified). Health: GET /v1/health"}


# Email: SendGrid when SENDGRID_API_KEY is set; otherwise stub so UI does not break
from services.sendgrid_email import is_configured as sendgrid_configured, send_email as sendgrid_send, debug_info as sendgrid_debug_info

@app.post("/api/email/v1/send")
def email_send(payload: Optional[dict] = Body(None)):
    """Send email via SendGrid. Payload: to, subject, html, text, template, data, generateDocx."""
    if not payload:
        return {"ok": False, "message": "Missing payload"}
    to_addr = payload.get("to") or ""
    subject = payload.get("subject") or "Message from Real Estate Intent Platform"
    html = payload.get("html")
    text = payload.get("text")
    if not sendgrid_configured():
        return {"ok": True, "message": "Email service not configured (stub)"}
    ok, err = sendgrid_send(to_email=to_addr, subject=subject, html_content=html, text_content=text)
    if ok:
        return {"ok": True, "message": "Sent"}
    # Return 200 with ok: false so frontend does not see 500 (expected failure: bad key, rate limit, etc.)
    return {"ok": False, "message": err or "Send failed"}

@app.get("/api/email/v1/status")
def email_status():
    """Check if SendGrid is configured (key length and preview, no secret)."""
    return sendgrid_debug_info()

@app.post("/api/email/v1/test")
def email_test(payload: Optional[dict] = Body(None)):
    """Send a test email to the given address. Body: { \"to\": \"your@email.com\" }. Use this to verify SendGrid (e.g. from Postman or curl)."""
    to_addr = (payload or {}).get("to") or ""
    if not to_addr or "@" not in to_addr:
        return {"ok": False, "message": "Provide JSON body with 'to' email address"}
    if not sendgrid_configured():
        return {"ok": False, "message": "SENDGRID_API_KEY not set"}
    ok, err = sendgrid_send(
        to_email=to_addr,
        subject="Acentle Email Test",
        text_content="This is a test email from the Real Estate Intent AI Platform. SendGrid is working.",
        html_content="<p>This is a test email from the <b>Real Estate Intent AI Platform</b>. SendGrid is working.</p>",
    )
    if ok:
        return {"ok": True, "message": "Test email sent to " + to_addr}
    hint = ""
    if err and "401" in err:
        hint = " Create a new API key in SendGrid (Settings → API Keys) with 'Mail Send' permission and update .env."
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "ok": False,
            "message": err or "Send failed",
            "hint": hint,
            "sendgrid_status": sendgrid_debug_info(),
        },
    )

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
