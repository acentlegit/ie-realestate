"""
Backend-only stage progression. Frontend never sets session.stage.
Only actions (and their outcomes) drive advance_stage_if_satisfied(session_id).
"""
from db.database import SessionLocal
from db.models import Action, Session
from db.session_repo import update_stage


# Outcomes that count as "done" for stage progression (task actions)
COMPLETED_OUTCOMES = frozenset({"COMPLETED", "DEFERRED", "CANCELLED", "SKIPPED"})
# Document actions: only VERIFIED or REJECTED count as done (upload alone does NOT advance stage)
DOCUMENT_DONE_OUTCOMES = frozenset({"VERIFIED", "REJECTED"})


def advance_stage_if_satisfied(session_id: str) -> bool:
    """
    Evaluate rules and update session.stage only when satisfied.
    Returns True if stage was updated, False otherwise.
    """
    db = None
    try:
        db = SessionLocal()
        session_row = db.query(Session).filter(Session.id == session_id).first()
        if not session_row:
            db.close()
            return False

        current = (session_row.stage or "").strip() or "INTENT_IDENTIFIED"
        actions = db.query(Action).filter(Action.session_id == session_id).order_by(Action.order_num).all()
        db.close()

        new_stage = None

        # Rule: Has actions and still in early stage → ACTIONS_IN_PROGRESS
        # (Actions existing implies decisions were made.)
        if current in (
            "INTENT_IDENTIFIED",
            "COMPLIANCE_CHECK",
            "AWAITING_DECISIONS",
            "DECISIONS_MADE",
        ):
            if actions:
                new_stage = "ACTIONS_IN_PROGRESS"

        # Rule: ACTIONS_IN_PROGRESS and all actions completed → SETTLEMENT
        # Document actions: done only when VERIFIED or REJECTED (never on upload alone)
        elif current == "ACTIONS_IN_PROGRESS" and actions:
            def action_satisfied(a):
                out = (a.outcome or "").strip()
                if getattr(a, "evidence_type", None) or getattr(a, "action_type", None) == "DOCUMENT_SUBMITTED":
                    return out in DOCUMENT_DONE_OUTCOMES
                return out in COMPLETED_OUTCOMES
            if all(action_satisfied(a) for a in actions):
                new_stage = "SETTLEMENT"

        # SETTLEMENT → CLOSED is only via explicit API (e.g. confirm settlement endpoint)

        if new_stage and new_stage != current:
            return update_stage(session_id, new_stage)
        return False
    except Exception:
        if db:
            try:
                db.rollback()
                db.close()
            except Exception:
                pass
        return False
