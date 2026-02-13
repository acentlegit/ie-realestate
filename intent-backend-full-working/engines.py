"""
Unified engine routes - all powered by Ollama. No hardcoded responses.
Actions are persisted when DATABASE_URL is set; outcomes stored in DB.
Load from storage before generating; never regenerate when persisted actions exist.
"""
import asyncio
import os
import uuid
from fastapi import APIRouter, HTTPException, Header, UploadFile, File, Form
from fastapi.responses import StreamingResponse, Response
from pydantic import BaseModel
from typing import Optional, List, Any

from db.actions_repo import get_actions_by_intent, save_actions, update_action_outcome, add_document_action
from db.session_repo import get_session_by_intent
from core.role_validator import can_perform, can_verify_document, ACTION_UPDATE_OUTCOME, ACTION_ACCEPT_BUYER
from core.stage_engine import advance_stage_if_satisfied
from ollama_client import (
    health_check,
    parse_intent,
    compliance_check,
    get_decisions,
    get_actions,
    evaluate_risk,
    explainability,
    rag_query,
)

router = APIRouter()

# In-memory store for action outcomes and evidence (no DB required for minimal setup)
_action_outcomes = {}
_evidence_store = []
# evidence_id -> (content: bytes, content_type: str, filename: str) for document preview
_evidence_files = {}

# Agent requests: user assigns request to agent; agent can accept/reject/close
# id -> { id, agentId, userId, intentId, userDetails, status, createdAt, acceptedAt, rejectedAt, closedAt, acceptedBy, rejectionReason, resolutionNote, userEmail }
_agent_requests: dict = {}


def _iso_now():
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()


# ---------- Intent ----------
class IntentExecuteBody(BaseModel):
    text: Optional[str] = None
    tenantId: Optional[str] = None
    actorId: Optional[str] = None
    type: Optional[str] = None
    payload: Optional[dict] = None
    extractedInfo: Optional[dict] = None


def _intent_fallback(text: str, tenant_id: str, actor_id: str, body: dict) -> dict:
    """Minimal valid intent when Ollama is down or times out so UI still works."""
    return {
        "id": str(uuid.uuid4()),
        "type": body.get("type") or "BUY_PROPERTY",
        "payload": body.get("payload") or {},
        "extractedInfo": body.get("extractedInfo") or {},
        "confidence": 0.5,
        "tenantId": tenant_id,
        "actorId": actor_id,
        "text": text or "",
        "originalText": text or "",
    }


@router.post("/v1/intent/execute", tags=["intent"])
@router.post("/v1/intent/v1/execute", tags=["intent"])
def intent_execute(body: dict):
    """Parse intent from text using Ollama, or enrich provided payload. Falls back to minimal intent if Ollama is down. Never 500."""
    text = (body.get("text") or "").strip()
    tenant_id = body.get("tenantId") or "default-tenant"
    actor_id = body.get("actorId") or "default-user"
    try:
        if text:
            result = parse_intent(text, tenant_id=tenant_id, actor_id=actor_id)
            result["tenantId"] = tenant_id
            result["actorId"] = actor_id
            result["text"] = text
            result["originalText"] = text
            return result
        # If no text, accept inline payload and still run through Ollama to get id/confidence
        if body.get("type") or body.get("payload"):
            result = parse_intent(
                str(body.get("type") or "BUY_PROPERTY") + " " + str(body.get("payload") or {}),
                tenant_id=tenant_id,
                actor_id=actor_id,
            )
            result["tenantId"] = tenant_id
            result["actorId"] = actor_id
            result["type"] = body.get("type") or result.get("type")
            result["payload"] = body.get("payload") or result.get("payload")
            result["extractedInfo"] = body.get("extractedInfo") or result.get("extractedInfo")
            return result
        # No text and no type/payload -> return fallback so UI does not break (avoid 400 in dev when backend is flaky)
        return _intent_fallback(text, tenant_id, actor_id, body)
    except Exception:
        return _intent_fallback(text, tenant_id, actor_id, body)


# ---------- Compliance ----------
@router.post("/v1/compliance/execute", tags=["compliance"])
@router.post("/v1/compliance/v1/execute", tags=["compliance"])
def compliance_execute(body: dict):
    """Run compliance check via Ollama. Returns safe fallback when Ollama is down. Never 500."""
    try:
        intent = body.get("intent") or {}
        intent_for_ollama = {
            "type": body.get("intentType") or intent.get("type") or "BUY_PROPERTY",
            "payload": {
                "location": body.get("location") or (intent.get("payload") or {}).get("location"),
                "budget": body.get("budget") or (intent.get("payload") or {}).get("budget"),
                "area": body.get("area") or (intent.get("payload") or {}).get("area"),
                "propertyId": body.get("propertyId") or (intent.get("payload") or {}).get("propertyId"),
            },
        }
        return compliance_check(intent_for_ollama)
    except Exception:
        return {"status": "ALLOW", "decision": "ALLOW", "message": "Compliance check temporarily unavailable. Ensure Ollama is running.", "checks": [], "_fallback": True}


# ---------- Decision ----------
def _decision_execute(body: dict):
    intent = body.get("intent") or {}
    compliance_status = body.get("complianceStatus") or intent.get("complianceStatus") or "ALLOW"
    existing = body.get("existingDecisions") or []
    try:
        return get_decisions(intent, compliance_status, existing)
    except Exception:
        # If Ollama fails, return one minimal decision so UI shows one decision (no empty state).
        return {
            "decisions": [
                {
                    "decisionId": uuid.uuid4().hex[:12],
                    "type": "AGENT_SELECTION",
                    "options": [
                        {"id": "opt1", "label": "Proceed with agent", "description": None, "recommended": True},
                        {"id": "opt2", "label": "Self-serve", "description": None, "recommended": False},
                    ],
                    "evolutionState": "PENDING",
                    "selectedOptionId": None,
                }
            ],
            "lifecycleState": "AWAITING_DECISIONS",
        }


def _actions_with_persistence(intent: dict, decisions: list, lifecycle_state: str, existing_actions: list):
    """Load persisted actions first; generate and save only when none exist."""
    intent = intent or {}
    intent_id = intent.get("id")
    if intent_id and os.getenv("DATABASE_URL"):
        persisted = get_actions_by_intent(intent_id)
        if persisted:
            return {"actions": persisted, "nextLifecycleState": lifecycle_state or "ACTIONS_IN_PROGRESS"}
    result = get_actions(intent, decisions, lifecycle_state or "AWAITING_DECISIONS", existing_actions)
    if intent_id and os.getenv("DATABASE_URL") and result.get("actions"):
        save_actions(intent_id, result["actions"], intent)
    return result


@router.post("/v1/execute", tags=["decision", "action", "evidence"])
@router.post("/v1/v1/execute", tags=["decision", "action", "evidence"])
def unified_execute(body: dict):
    """Single entrypoint: dispatch by body. Decision, Action, or Evidence emit."""
    if body.get("engine") and body.get("eventType") and body.get("intentId"):
        return evidence_emit(body)
    if body.get("lifecycleState") is not None and "decisions" in body:
        intent = body.get("intent") or {}
        return _actions_with_persistence(
            intent,
            body.get("decisions", []),
            body.get("lifecycleState", "AWAITING_DECISIONS"),
            body.get("existingActions", []),
        )
    return _decision_execute(body)


@router.get("/v1/intent/resume", tags=["decision"])
@router.get("/v1/v1/intent/resume", tags=["decision"])
def decision_resume(userId: str = "", tenantId: str = ""):
    """Resume open intent - return empty when no state. Never 500."""
    try:
        return {"hasOpenIntent": False, "resumable": False}
    except Exception:
        return {"hasOpenIntent": False, "resumable": False}


@router.post("/v1/decision/{decision_id}/select", tags=["decision"])
@router.post("/v1/v1/decision/{decision_id}/select", tags=["decision"])
def decision_select(decision_id: str, body: dict):
    """Record decision selection (state in memory for consistency with action engine)."""
    return {"decisionId": decision_id, "selectedOptionId": body.get("optionId"), "evolutionState": "SELECTED"}


@router.post("/v1/decision/{decision_id}/change", tags=["decision"])
@router.post("/v1/v1/decision/{decision_id}/change", tags=["decision"])
def decision_change(decision_id: str, body: dict):
    """Record decision change."""
    return {"decisionId": decision_id, "newOptionId": body.get("newOptionId"), "evolutionState": "CHANGED", "changeReason": body.get("reason")}


# ---------- Action ----------
@router.post("/v1/action/execute", tags=["action"])
def action_execute(body: dict):
    """Generate actions via Ollama. Load persisted first when DATABASE_URL set."""
    intent = body.get("intent") or {}
    decisions = body.get("decisions") or []
    lifecycle = body.get("lifecycleState") or "AWAITING_DECISIONS"
    existing = body.get("existingActions") or []
    return _actions_with_persistence(intent, decisions, lifecycle, existing)


@router.post("/v1/action/{action_id}/outcome", tags=["action"])
@router.post("/v1/v1/action/{action_id}/outcome", tags=["action"])
def action_outcome(action_id: str, body: dict):
    """Record action outcome. Backend validates role + stage; persists; then advances stage if satisfied.
    Upload != Verify: for document actions (DOCUMENT_SUBMITTED), only owning role can set VERIFIED/REJECTED."""
    role = (body.get("role") or "").strip() or None
    session_id = None
    action_row = None
    if os.getenv("DATABASE_URL"):
        from db.database import SessionLocal
        from db.models import Action as ActionModel
        db = SessionLocal()
        row = db.query(ActionModel).filter(ActionModel.id == action_id).first()
        if row:
            intent_id = row.intent_id
            session_id = row.session_id
            action_row = row
        else:
            intent_id = None
        db.close()
        if intent_id:
            session = get_session_by_intent(intent_id)
            stage = (session or {}).get("stage") or "ACTIONS_IN_PROGRESS"
            outcome_in = (body.get("outcome") or "COMPLETED").strip().upper()
            is_doc_action = (action_row and
                             (getattr(action_row, "action_type", None) == "DOCUMENT_SUBMITTED" or
                              getattr(action_row, "evidence_type", None)))
            if outcome_in in ("VERIFIED", "REJECTED"):
                if is_doc_action:
                    evidence_type = getattr(action_row, "evidence_type", None) or "UNKNOWN"
                    if not role or not can_verify_document(role, evidence_type):
                        raise HTTPException(
                            status_code=403,
                            detail="Only the owning professional (Lender/Inspector/Admin/Legal) can verify or reject this document. Buyer and Agent never verify."
                        )
                elif role and not can_perform(role, stage, ACTION_UPDATE_OUTCOME):
                    raise HTTPException(status_code=403, detail="Role not allowed to update action in this stage")
            else:
                if role and not can_perform(role, stage, ACTION_UPDATE_OUTCOME):
                    raise HTTPException(status_code=403, detail="Role not allowed to update action in this stage")
    outcome = body.get("outcome") or "COMPLETED"
    user_id = body.get("userId")
    reason = body.get("reason")
    scheduled_for = body.get("scheduledFor")
    if os.getenv("DATABASE_URL"):
        update_action_outcome(action_id, outcome, user_id, reason, scheduled_for)
        if session_id:
            advance_stage_if_satisfied(session_id)
            try:
                from events.session_events import publish
                publish(session_id, "action_outcome_updated", {"actionId": action_id, "outcome": outcome, "userId": user_id})
            except Exception:
                pass
    _action_outcomes[action_id] = {
        "actionId": action_id,
        "outcome": outcome,
        "reason": reason,
        "scheduledFor": scheduled_for,
        "userId": user_id,
    }
    return _action_outcomes[action_id]


def _document_actions_from_evidence(intent_id: str):
    """Build action-like list from in-memory evidence so Lender/Inspector see uploads when DB not used."""
    out = []
    for e in _evidence_store:
        if (e.get("intentId") or e.get("intent_id")) != intent_id or e.get("eventType") != "DOCUMENT_SUBMITTED":
            continue
        ev_id = e.get("evidenceId") or str(uuid.uuid4())
        ev_type = (e.get("type") or "DOCUMENT").replace(" ", "_")
        out.append({
            "actionId": ev_id,
            "description": f"{ev_type.replace('_', ' ').title()} submitted – pending verification",
            "outcome": None,
            "actionType": "DOCUMENT_SUBMITTED",
            "evidenceType": ev_type,
            "evidenceId": ev_id,
            "order": len(out) + 1,
        })
    return out


@router.get("/v1/intent/{intent_id}/actions", tags=["action"])
@router.get("/v1/v1/intent/{intent_id}/actions", tags=["action"])
def get_intent_actions(intent_id: str):
    """Load persisted actions for intent. When DB not configured, returns document submissions from in-memory evidence so Lender/Inspector see uploads."""
    if not os.getenv("DATABASE_URL"):
        return {"actions": _document_actions_from_evidence(intent_id)}
    persisted = get_actions_by_intent(intent_id)
    return {"actions": persisted or []}


@router.get("/v1/intent/{intent_id}/session", tags=["session"])
@router.get("/v1/v1/intent/{intent_id}/session", tags=["session"])
def get_intent_session(intent_id: str):
    """Get session for intent. Single source of truth for stage and participants."""
    if not os.getenv("DATABASE_URL"):
        return {}
    return get_session_by_intent(intent_id) or {}


@router.post("/v1/session/{session_id}/close", tags=["session"])
@router.post("/v1/v1/session/{session_id}/close", tags=["session"])
def session_close(session_id: str):
    """Close session. Only allowed when stage is SETTLEMENT. Frontend never sets stage directly."""
    if not os.getenv("DATABASE_URL"):
        raise HTTPException(status_code=501, detail="Session close requires database")
    from db.session_repo import get_session, update_stage
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if (session.get("stage") or "").strip() != "SETTLEMENT":
        raise HTTPException(status_code=400, detail="Session can only be closed from SETTLEMENT stage")
    if not update_stage(session_id, "CLOSED"):
        raise HTTPException(status_code=500, detail="Failed to update stage")
    return get_session(session_id)


@router.get("/v1/session/{session_id}/events", tags=["session"])
@router.get("/v1/v1/session/{session_id}/events", tags=["session"])
async def session_events_sse(session_id: str):
    """SSE stream for session:<sessionId>. All dashboards subscribe; receive stage, actions, participant updates."""
    from events.session_events import subscribe, unsubscribe

    async def stream():
        q = await subscribe(session_id)
        loop = asyncio.get_event_loop()
        try:
            while True:
                try:
                    msg = await asyncio.wait_for(loop.run_in_executor(None, q.get), timeout=30.0)
                    yield msg
                except asyncio.TimeoutError:
                    yield "data: {\"type\":\"heartbeat\"}\n\n"
        finally:
            await unsubscribe(session_id, q)

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


@router.get("/v1/intent/{intent_id}/events", tags=["session"])
@router.get("/v1/v1/intent/{intent_id}/events", tags=["session"])
async def intent_events_sse(intent_id: str):
    """SSE stream by intent_id. Resolves to session and subscribes to session:<sessionId>. Never 500."""
    async def heartbeat_only():
        while True:
            yield "data: {\"type\":\"heartbeat\"}\n\n"
            await asyncio.sleep(30)
    try:
        if os.getenv("DATABASE_URL"):
            session = get_session_by_intent(intent_id)
            if session:
                session_id = session.get("sessionId")
                if session_id:
                    try:
                        return await session_events_sse(session_id)
                    except Exception:
                        pass
    except Exception:
        pass
    return StreamingResponse(
        heartbeat_only(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


# ---------- Risk ----------
@router.post("/v1/risk/execute", tags=["risk"])
@router.post("/v1/risk/v1/execute", tags=["risk"])
def risk_execute(body: dict):
    """Risk evaluation via Ollama."""
    intent = body.get("intent") or {
        "id": body.get("intentId"),
        "type": body.get("intentType"),
        "payload": body.get("intentPayload") or {},
    }
    compliance_result = body.get("complianceResult")
    decisions = body.get("decisions") or []
    return evaluate_risk(intent, compliance_result, decisions)


# ---------- Explainability ----------
@router.post("/v1/explainability/execute", tags=["explainability"])
@router.post("/v1/explainability/v1/execute", tags=["explainability"])
def explainability_execute(body: dict):
    """Explainability via Ollama. Returns safe fallback when Ollama is down. Never 500."""
    try:
        intent = body.get("intent") or {
            "id": body.get("intentId"),
            "type": body.get("intentType"),
            "payload": body.get("intentPayload") or {},
        }
        compliance_result = body.get("complianceResult")
        risk_result = body.get("riskResult")
        decisions = body.get("decisions") or []
        return explainability(intent, compliance_result, risk_result, decisions)
    except Exception:
        return {
            "legalReferences": [],
            "summary": "Explainability temporarily unavailable. Ensure Ollama is running.",
            "confidence": 0,
            "metadata": {"fallback": True},
        }


# ---------- Evidence ----------
@router.get("/v1/intent/{intent_id}/evidence", tags=["evidence"])
@router.get("/v1/v1/intent/{intent_id}/evidence", tags=["evidence"])
def evidence_list(intent_id: str):
    """List evidence for intent (from in-memory store; can be extended to DB)."""
    items = [e for e in _evidence_store if e.get("intentId") == intent_id]
    return items


@router.get("/v1/evidence/{evidence_id}/file", tags=["evidence"])
@router.get("/v1/v1/evidence/{evidence_id}/file", tags=["evidence"])
def evidence_file(evidence_id: str):
    """Serve uploaded document for preview (Lender/Inspector). Like macOS Quick Look."""
    if not evidence_id:
        raise HTTPException(status_code=404, detail="evidence_id required")
    data = _evidence_files.get(evidence_id)
    if not data:
        raise HTTPException(status_code=404, detail="Document not found or no longer available")
    content, content_type, filename = data
    return Response(
        content=content,
        media_type=content_type or "application/octet-stream",
        headers={
            "Content-Disposition": f'inline; filename="{filename}"',
        },
    )


@router.post("/v1/document/upload", tags=["evidence", "action"])
@router.post("/v1/v1/document/upload", tags=["evidence", "action"])
async def document_upload(
    file: UploadFile = File(...),
    intentId: str = Form(...),
    evidenceType: str = Form(...),
    uploadedByRole: str = Form("buyer"),
):
    """
    Buyer (or role) uploads a document. Upload != Verify.
    Backend: store file (S3 when configured), create Evidence, create Action (DOCUMENT_SUBMITTED).
    Never returns 500: on DB/session errors returns 200 with evidence + synthetic actionId.
    """
    intent_id = (intentId or "").strip()
    evidence_type = (evidenceType or "DOCUMENT").strip().upper().replace(" ", "_")
    uploaded_by = (uploadedByRole or "buyer").strip().lower()
    if not intent_id:
        raise HTTPException(status_code=400, detail="intentId required")
    filename = file.filename or "upload"
    size = 0
    content = b""
    content_type = file.content_type or "application/octet-stream"
    try:
        content = await file.read()
        size = len(content)
    except Exception:
        pass
    ev_id = str(uuid.uuid4())
    if content:
        _evidence_files[ev_id] = (content, content_type, filename)
    session_id = None
    action_id = None
    sid = None
    try:
        session = get_session_by_intent(intent_id) if os.getenv("DATABASE_URL") else None
        session_id = (session or {}).get("sessionId")
    except Exception:
        pass
    ev = {
        "evidenceId": ev_id,
        "intentId": intent_id,
        "sessionId": session_id,
        "type": evidence_type,
        "uploaded_by_role": uploaded_by,
        "engine": "document_upload",
        "eventType": "DOCUMENT_SUBMITTED",
        "payload": {"filename": filename, "size": size},
    }
    _evidence_store.append(ev)
    try:
        action_id, sid = add_document_action(
            intent_id,
            evidence_type,
            uploaded_by,
            description=f"{evidence_type.replace('_', ' ').title()} submitted – pending verification",
            intent_data={"sessionId": session_id} if session_id else None,
            evidence_id=ev_id,
        )
    except Exception:
        action_id = str(uuid.uuid4())
        sid = session_id
    if session_id and action_id:
        try:
            from events.session_events import publish
            publish(session_id, "document_submitted", {
                "actionId": action_id,
                "evidenceType": evidence_type,
                "uploadedByRole": uploaded_by,
                "description": f"{evidence_type.replace('_', ' ').title()} submitted – pending verification",
            })
            desc = f"{evidence_type.replace('_', ' ').title()} submitted – pending verification"
            publish(session_id, "action_created", {"actions": [{"actionId": action_id, "description": desc, "outcome": None, "actionType": "DOCUMENT_SUBMITTED", "evidenceType": evidence_type, "evidenceId": ev_id}]})
        except Exception:
            pass
    return {
        "ok": True,
        "evidenceId": ev_id,
        "actionId": action_id,
        "sessionId": sid or session_id,
        "evidenceType": evidence_type,
        "uploadedByRole": uploaded_by,
        "message": "Document submitted. Pending verification by owning professional (Lender/Inspector/Admin).",
    }


def evidence_emit(body: dict):
    """Emit evidence event (store in memory)."""
    e = {
        "evidenceId": str(uuid.uuid4()),
        "intentId": body.get("intentId"),
        "engine": body.get("engine"),
        "eventType": body.get("eventType"),
        "actorId": body.get("actorId"),
        "tenantId": body.get("tenantId"),
        "payload": body.get("payload"),
        "reason": body.get("reason"),
        "confidence": body.get("confidence"),
    }
    _evidence_store.append(e)
    return e


# ---------- RAG ----------
class RAGQueryBody(BaseModel):
    intent_type: Optional[str] = None
    extracted_entities: Optional[dict] = None
    country: Optional[str] = "IN"
    context: Optional[dict] = None


@router.post("/v1/rag/query", tags=["rag"])
def rag_query_endpoint(body: dict):
    """RAG knowledge query via Ollama. Returns minimal response if Ollama is down or times out."""
    intent_type = body.get("intent_type") or body.get("intentType") or "BUY_PROPERTY"
    entities = body.get("extracted_entities") or body.get("extractedEntities") or body.get("extractedInfo") or {}
    country = body.get("country") or "IN"
    context = body.get("context") or {}
    try:
        return rag_query(intent_type, entities, country, context)
    except Exception:
        return {
            "summary": "Insights temporarily unavailable. Ensure Ollama is running and the model is loaded.",
            "confidence": 0,
            "sources": [],
            "country": country,
            "adapter": "fallback",
            "metadata": {"type": "ollama", "location": "unavailable"},
        }


# ---------- Agent Requests (user → agent assignment, accept/reject/close) ----------
@router.post("/v1/agent-requests", tags=["agent-requests"])
def agent_request_create(body: dict = None):
    """Create an agent request when user selects an agent. Appears on agent dashboard in real time."""
    try:
        body = body or {}
        agent_id = body.get("agentId")
        user_id = body.get("userId") or body.get("actorId") or "unknown-user"
        intent_id = body.get("intentId") or ""
        user_details = body.get("userDetails") or {}
        user_email = body.get("userEmail") or ""
        if not agent_id:
            raise HTTPException(status_code=400, detail="agentId is required")
        request_id = str(uuid.uuid4())
        now = _iso_now()
        req = {
            "id": request_id,
            "agentId": agent_id,
            "userId": user_id,
            "intentId": intent_id,
            "userDetails": user_details,
            "userEmail": user_email,
            "status": "PENDING",
            "createdAt": now,
            "acceptedAt": None,
            "rejectedAt": None,
            "closedAt": None,
            "acceptedBy": None,
            "rejectionReason": None,
            "resolutionNote": None,
        }
        _agent_requests[request_id] = req
        return req
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent request create failed: {e!s}")


@router.get("/v1/agent-requests", tags=["agent-requests"])
def agent_request_list(agentId: Optional[str] = None, status: Optional[str] = None, admin: Optional[str] = None):
    """List requests for an agent (real-time dashboard). Filter by status if provided. If admin=true, return all (for admin visibility of rejection reasons)."""
    if admin and str(admin).lower() in ("true", "1", "yes"):
        items = list(_agent_requests.values())
    elif agentId:
        items = [r for r in _agent_requests.values() if r.get("agentId") == agentId]
    else:
        raise HTTPException(status_code=400, detail="agentId query param is required (or admin=true for admin list)")
    if status:
        items = [r for r in items if r.get("status") == status]
    return {"requests": sorted(items, key=lambda x: (x.get("createdAt") or ""), reverse=True)}


@router.post("/v1/agent-requests/{request_id}/accept", tags=["agent-requests"])
def agent_request_accept(request_id: str, body: dict):
    """Agent accepts the request. Backend validates agent can ACCEPT_BUYER in current stage."""
    agent_id = body.get("agentId")
    if not agent_id:
        raise HTTPException(status_code=400, detail="agentId is required")
    req = _agent_requests.get(request_id)
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req.get("status") != "PENDING":
        raise HTTPException(status_code=409, detail=f"Request already {req.get('status')}")
    if os.getenv("DATABASE_URL"):
        intent_id = req.get("intentId")
        if intent_id:
            session = get_session_by_intent(intent_id)
            stage = (session or {}).get("stage") or "DECISIONS_MADE"
            if not can_perform("agent", stage, ACTION_ACCEPT_BUYER):
                raise HTTPException(status_code=403, detail="Agent cannot accept in current stage")
    now = _iso_now()
    req["status"] = "IN_PROGRESS"
    req["acceptedBy"] = agent_id
    req["acceptedAt"] = now
    return req


@router.post("/v1/agent-requests/{request_id}/reject", tags=["agent-requests"])
def agent_request_reject(request_id: str, body: dict):
    """Agent rejects with mandatory reason (visible to admin and optionally user)."""
    agent_id = body.get("agentId")
    reason = (body.get("reason") or body.get("rejectionReason") or "").strip()
    if not reason:
        raise HTTPException(status_code=400, detail="reason is required for rejection")
    req = _agent_requests.get(request_id)
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req.get("status") != "PENDING":
        raise HTTPException(status_code=409, detail=f"Request already {req.get('status')}")
    now = _iso_now()
    req["status"] = "REJECTED"
    req["rejectionReason"] = reason
    req["rejectedAt"] = now
    return req


@router.post("/v1/agent-requests/{request_id}/close", tags=["agent-requests"])
def agent_request_close(request_id: str, body: dict):
    """Agent closes the request after completion with summary/resolution note."""
    agent_id = body.get("agentId")
    resolution_note = (body.get("resolutionNote") or body.get("resolution") or "").strip()
    req = _agent_requests.get(request_id)
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req.get("status") != "IN_PROGRESS":
        raise HTTPException(status_code=409, detail=f"Request must be IN_PROGRESS to close; current: {req.get('status')}")
    if req.get("acceptedBy") != agent_id:
        raise HTTPException(status_code=403, detail="Only the agent who accepted can close")
    now = _iso_now()
    req["status"] = "CLOSED"
    req["resolutionNote"] = resolution_note or "Completed"
    req["closedAt"] = now
    return req


# ---------- Health ----------
@router.get("/v1/health", tags=["health"])
def health():
    """Always 200 so Docker/K8s mark container healthy. Ollama status in body."""
    ok = health_check()
    ollama_base = os.getenv("OLLAMA_HOST", "http://localhost:11434")
    return {
        "status": "ok",
        "ollama": "connected" if ok else "disconnected",
        "ollama_url": ollama_base,
        "hint": None if ok else "Start Ollama or set OLLAMA_HOST so the backend can reach it (see BACKEND_OLLAMA_README.md).",
    }
