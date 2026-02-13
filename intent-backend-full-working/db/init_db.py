"""
Initialize DB tables for Intent, Action, Evidence.
Runs on app startup when DATABASE_URL is set.
"""
import os
from sqlalchemy import text
from db.database import engine
from db.models import Base


def init_tables():
    """Create tables if they do not exist. Safe to call on every startup."""
    if not os.getenv("DATABASE_URL"):
        return False
    try:
        Base.metadata.create_all(bind=engine)
        # Add evidence_id to actions if missing (for document preview link)
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE actions ADD COLUMN IF NOT EXISTS evidence_id VARCHAR(64)"))
            conn.commit()
        return True
    except Exception:
        return False
