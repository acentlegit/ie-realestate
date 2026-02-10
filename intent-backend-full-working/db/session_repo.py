"""
Session persistence - single source of truth for real-time multi-role flows.
Publishes session events for real-time subscription.
"""
import uuid
from db.database import SessionLocal
from db.models import Session


def create_session(intent_id: str, creator_user_id: str, creator_role: str, tenant_id: str = "default-tenant") -> str:
    """Create a session for an intent. Returns session_id."""
    db = None
    try:
        session_id = str(uuid.uuid4())
        participants = [{"userId": creator_user_id, "role": creator_role, "status": "ACTIVE"}]
        row = Session(
            id=session_id,
            intent_id=intent_id,
            stage="INTENT_IDENTIFIED",
            participants=participants,
            tenant_id=tenant_id,
        )
        db = SessionLocal()
        db.add(row)
        db.commit()
        db.close()
        return session_id
    except Exception:
        if db:
            try:
                db.rollback()
                db.close()
            except Exception:
                pass
        raise


def get_session(session_id: str):
    """Get session by id. Returns dict or None."""
    try:
        db = SessionLocal()
        row = db.query(Session).filter(Session.id == session_id).first()
        db.close()
        if not row:
            return None
        return {
            "sessionId": row.id,
            "intentId": row.intent_id,
            "stage": row.stage,
            "participants": row.participants or [],
            "tenantId": row.tenant_id,
            "createdAt": row.created_at.isoformat() if row.created_at else None,
            "updatedAt": row.updated_at.isoformat() if row.updated_at else None,
        }
    except Exception:
        return None


def get_session_by_intent(intent_id: str):
    """Get session by intent_id. Returns dict or None."""
    try:
        db = SessionLocal()
        row = db.query(Session).filter(Session.intent_id == intent_id).first()
        db.close()
        if not row:
            return None
        return get_session(row.id)
    except Exception:
        return None


def update_stage(session_id: str, stage: str) -> bool:
    """Update session stage. Backend-only; publishes stage_changed for real-time."""
    db = None
    try:
        db = SessionLocal()
        row = db.query(Session).filter(Session.id == session_id).first()
        if not row:
            db.close()
            return False
        previous = row.stage or "INTENT_IDENTIFIED"
        row.stage = stage
        db.commit()
        db.close()
        try:
            from events.session_events import publish
            publish(session_id, "stage_changed", {"stage": stage, "previousStage": previous})
        except Exception:
            pass
        return True
    except Exception:
        if db:
            try:
                db.rollback()
                db.close()
            except Exception:
                pass
        return False


def add_participant(session_id: str, user_id: str, role: str, status: str = "ACTIVE") -> bool:
    """Add or update participant in session."""
    db = None
    try:
        db = SessionLocal()
        row = db.query(Session).filter(Session.id == session_id).first()
        if not row:
            db.close()
            return False
        participants = list(row.participants or [])
        for i, p in enumerate(participants):
            if p.get("userId") == user_id:
                participants[i] = {"userId": user_id, "role": role, "status": status}
                row.participants = participants
                db.commit()
                db.close()
                try:
                    from events.session_events import publish
                    publish(session_id, "participant_added", {"userId": user_id, "role": role, "status": status})
                except Exception:
                    pass
                return True
        participants.append({"userId": user_id, "role": role, "status": status})
        row.participants = participants
        db.commit()
        db.close()
        try:
            from events.session_events import publish
            publish(session_id, "participant_added", {"userId": user_id, "role": role, "status": status})
        except Exception:
            pass
        return True
    except Exception:
        if db:
            try:
                db.rollback()
                db.close()
            except Exception:
                pass
        return False
