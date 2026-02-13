"""
Core entity models for Session, Intent, Action, Evidence.
Session is the single source of truth; everything links to it.
"""
from sqlalchemy import Column, String, Integer, JSON, DateTime, ForeignKey, Text
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime

Base = declarative_base()


# Stages for session progression (backend-controlled)
SESSION_STAGES = (
    "INTENT_IDENTIFIED",
    "COMPLIANCE_CHECK",
    "AWAITING_DECISIONS",
    "DECISIONS_MADE",
    "ACTIONS_IN_PROGRESS",
    "SETTLEMENT",
    "CLOSED",
)


class Session(Base):
    """Single source of truth. All roles connect to one session per flow."""
    __tablename__ = "sessions"
    id = Column(String(64), primary_key=True)
    intent_id = Column(String(64), index=True)  # FK after intent exists
    stage = Column(String(64), default="INTENT_IDENTIFIED")
    # participants: [{ "userId": str, "role": str, "status": str }]
    participants = Column(JSON, default=list)
    tenant_id = Column(String(128), default="default-tenant")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Intent(Base):
    """Intent entity - created when user expresses buying/selling intent. Linked to session."""
    __tablename__ = "intents"
    id = Column(String(64), primary_key=True)
    session_id = Column(String(64), index=True)  # nullable for backward compat
    tenant_id = Column(String(128), default="default-tenant")
    actor_id = Column(String(128), default="default-user")
    type = Column(String(64))  # BUY_PROPERTY, SELL_PROPERTY, etc.
    payload = Column(JSON, default=dict)
    extracted_info = Column(JSON, default=dict)
    confidence = Column(Integer, default=80)  # 0-100
    lifecycle_state = Column(String(64), default="AWAITING_DECISIONS")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Action(Base):
    """Action entity - persisted; strictly tied to (session, role, stage)."""
    __tablename__ = "actions"
    id = Column(String(64), primary_key=True)
    session_id = Column(String(64), index=True)  # nullable for backward compat
    intent_id = Column(String(64), ForeignKey("intents.id", ondelete="CASCADE"), index=True)
    description = Column(Text)
    guidance = Column(Text)
    order_num = Column(Integer, default=0)
    outcome = Column(String(32), default=None)  # PENDING, COMPLETED, VERIFIED, REJECTED, DEFERRED, etc.
    outcome_reason = Column(Text)
    outcome_user_id = Column(String(128))
    outcome_scheduled_for = Column(DateTime)
    # Document flow: upload creates DOCUMENT_SUBMITTED; only owning role can set VERIFIED/REJECTED
    action_type = Column(String(64), default=None)  # TASK | DOCUMENT_SUBMITTED
    evidence_type = Column(String(64), default=None)  # INCOME_PROOF, BANK_STATEMENTS, KYC, etc.
    evidence_id = Column(String(64), default=None)  # links to evidence for document preview
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Evidence(Base):
    """Evidence entity - audit trail from engines. Linked to session."""
    __tablename__ = "evidence"
    id = Column(String(64), primary_key=True)
    session_id = Column(String(64), index=True)  # nullable for backward compat
    intent_id = Column(String(64), index=True)
    engine = Column(String(64))
    event_type = Column(String(64))
    actor_id = Column(String(128))
    tenant_id = Column(String(128))
    payload = Column(JSON, default=dict)
    reason = Column(Text)
    confidence = Column(String(32))
    created_at = Column(DateTime, default=datetime.utcnow)
