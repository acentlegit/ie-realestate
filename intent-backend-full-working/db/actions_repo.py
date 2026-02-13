"""
Action persistence - load/save actions by intent_id and session_id.
Single source of truth; prevents regeneration. All linked to session when present.
"""
from db.database import SessionLocal
from db.models import Action, Intent
from db.session_repo import get_session_by_intent, create_session
from core.stage_engine import advance_stage_if_satisfied


def _ensure_intent_exists(intent_id: str, intent_data: dict = None):
    """Ensure intent row exists (for FK). Upsert minimal row if missing. Creates session when DB has sessions."""
    db = None
    try:
        db = SessionLocal()
        existing = db.query(Intent).filter(Intent.id == intent_id).first()
        if existing:
            db.close()
            return True
        data = intent_data or {}
        row = Intent(
            id=intent_id,
            session_id=data.get("sessionId"),
            tenant_id=data.get("tenantId") or "default-tenant",
            actor_id=data.get("actorId") or "default-user",
            type=data.get("type") or "BUY_PROPERTY",
            payload=data.get("payload") or {},
            extracted_info=data.get("extractedInfo") or {},
        )
        db.add(row)
        db.commit()
        db.close()
        return True
    except Exception:
        if db:
            try:
                db.rollback()
                db.close()
            except Exception:
                pass
        return False


def get_or_create_session_id(intent_id: str, intent_data: dict = None) -> str:
    """Return session_id for this intent. Create session if missing (when DB enabled)."""
    session = get_session_by_intent(intent_id)
    if session:
        return session["sessionId"]
    data = intent_data or {}
    creator = data.get("actorId") or data.get("actorId") or "default-user"
    role = data.get("creatorRole") or "buyer"
    tenant = data.get("tenantId") or "default-tenant"
    return create_session(intent_id, creator, role, tenant)


def get_actions_by_intent(intent_id: str):
    """Load persisted actions for intent. Returns list of dicts or None if none found."""
    try:
        db = SessionLocal()
        rows = db.query(Action).filter(Action.intent_id == intent_id).order_by(Action.order_num).all()
        db.close()
        if not rows:
            return None
        return [
            {
                "actionId": r.id,
                "description": r.description or "",
                "order": r.order_num or i + 1,
                "outcome": r.outcome,
                "guidance": r.guidance,
                "actionType": getattr(r, "action_type", None),
                "evidenceType": getattr(r, "evidence_type", None),
                "evidenceId": getattr(r, "evidence_id", None),
            }
            for i, r in enumerate(rows)
        ]
    except Exception:
        return None


def save_actions(intent_id: str, actions: list, intent_data: dict = None):
    """Persist actions for intent. Overwrites any existing. Links to session when DB has sessions."""
    import os
    intent_data = intent_data or {}
    session_id = None
    if os.getenv("DATABASE_URL"):
        session_id = get_or_create_session_id(intent_id, intent_data)
        intent_data["sessionId"] = session_id
        # Ensure intent has session_id set
        try:
            db = SessionLocal()
            intent_row = db.query(Intent).filter(Intent.id == intent_id).first()
            if intent_row and not intent_row.session_id:
                intent_row.session_id = session_id
                db.commit()
            db.close()
        except Exception:
            pass
    if not _ensure_intent_exists(intent_id, intent_data):
        return False
    try:
        db = SessionLocal()
        db.query(Action).filter(Action.intent_id == intent_id).delete()
        for i, a in enumerate(actions):
            row = Action(
                id=a.get("actionId") or a.get("id", ""),
                session_id=session_id,
                intent_id=intent_id,
                description=a.get("description", ""),
                guidance=a.get("guidance") or "",
                order_num=a.get("order", i + 1),
                outcome=a.get("outcome"),
                action_type=a.get("actionType") or a.get("action_type"),
                evidence_type=a.get("evidenceType") or a.get("evidence_type"),
            )
            db.add(row)
        db.commit()
        db.close()
        if session_id:
            advance_stage_if_satisfied(session_id)
            try:
                from events.session_events import publish
                publish(session_id, "action_created", {"actions": [{"actionId": a.get("actionId") or a.get("id"), "description": a.get("description"), "order": a.get("order", i+1), "outcome": a.get("outcome"), "actionType": a.get("actionType") or a.get("action_type"), "evidenceType": a.get("evidenceType") or a.get("evidence_type")} for i, a in enumerate(actions)]})
            except Exception:
                pass
        return True
    except Exception:
        try:
            db.rollback()
            db.close()
        except Exception:
            pass
        return False


def update_action_outcome(action_id: str, outcome: str, user_id: str = None, reason: str = None, scheduled_for=None):
    """Update outcome for a persisted action. Returns True if updated."""
    try:
        db = SessionLocal()
        row = db.query(Action).filter(Action.id == action_id).first()
        if not row:
            db.close()
            return False
        row.outcome = outcome
        row.outcome_reason = reason
        row.outcome_user_id = user_id
        row.outcome_scheduled_for = scheduled_for
        db.commit()
        db.close()
        return True
    except Exception:
        try:
            db.rollback()
            db.close()
        except Exception:
            pass
        return False


def add_document_action(intent_id: str, evidence_type: str, uploaded_by_role: str, description: str = None, intent_data: dict = None, evidence_id: str = None):
    """
    Create a single DOCUMENT_SUBMITTED action (buyer upload flow).
    Upload != Verify: outcome stays None until Lender/Inspector/Admin sets VERIFIED or REJECTED.
    evidence_id links to evidence for document preview. Returns (action_id, session_id) or (None, None) on failure.
    """
    import os
    import uuid
    if not os.getenv("DATABASE_URL"):
        return None, None
    session_id = get_or_create_session_id(intent_id, intent_data or {})
    if not _ensure_intent_exists(intent_id, intent_data):
        return None, None
    action_id = str(uuid.uuid4())
    desc = description or f"{evidence_type.replace('_', ' ').title()} submitted – pending verification"
    try:
        db = SessionLocal()
        max_order = db.query(Action).filter(Action.intent_id == intent_id).count()
        row = Action(
            id=action_id,
            session_id=session_id,
            intent_id=intent_id,
            description=desc,
            action_type="DOCUMENT_SUBMITTED",
            evidence_type=evidence_type,
            evidence_id=evidence_id,
            order_num=max_order + 1,
            outcome=None,
        )
        db.add(row)
        db.commit()
        db.close()
        return action_id, session_id
    except Exception:
        try:
            db.rollback()
            db.close()
        except Exception:
            pass
        return None, None
