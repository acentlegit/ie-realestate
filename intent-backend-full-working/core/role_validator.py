"""
Backend-only role validation. Frontend never decides permissions.
canPerform(role, stage, actionType) is the single rule engine.

Upload != Verify: Buyer uploads are submission only. Only the owning
professional role (Lender / Inspector / Legal / Admin) can set VERIFIED/REJECTED.
"""
from db.models import SESSION_STAGES

# Action types that drive workflow (used by all roles)
ACTION_ACCEPT_BUYER = "ACCEPT_BUYER"
ACTION_REJECT_BUYER = "REJECT_BUYER"
ACTION_REQUEST_DOCUMENTS = "REQUEST_DOCUMENTS"
ACTION_APPROVE_LOAN = "APPROVE_LOAN"
ACTION_COMPLETE_ACTION = "COMPLETE_ACTION"
ACTION_SCHEDULE_VISIT = "SCHEDULE_VISIT"
ACTION_SUBMIT_OFFER = "SUBMIT_OFFER"
ACTION_ACCEPT_OFFER = "ACCEPT_OFFER"
ACTION_REJECT_OFFER = "REJECT_OFFER"
ACTION_CLOSE_REQUEST = "CLOSE_REQUEST"
ACTION_CREATE_INTENT = "CREATE_INTENT"
ACTION_CONFIRM_DECISIONS = "CONFIRM_DECISIONS"
ACTION_UPDATE_OUTCOME = "UPDATE_OUTCOME"  # mark action item done (task complete)
ACTION_VERIFY_DOCUMENT = "VERIFY_DOCUMENT"  # VERIFIED/REJECTED only by owning role

# Document type -> roles allowed to set outcome VERIFIED/REJECTED (Buyer and Agent never verify)
EVIDENCE_TYPE_VERIFIER = {
    "INCOME_PROOF": ["lender"],
    "BANK_STATEMENTS": ["lender"],
    "BANK_STATEMENT": ["lender"],
    "PROPERTY_ID": ["inspector", "legal"],
    "AGREEMENT": ["inspector", "legal"],
    "IDENTITY": ["admin"],
    "KYC": ["admin"],
    "ADDRESS_PROOF": ["admin", "legal"],
}

# Rules: (role, stage, action_type) -> allowed
_RULES = {
    ("buyer", "INTENT_IDENTIFIED", ACTION_CREATE_INTENT): True,
    ("buyer", "INTENT_IDENTIFIED", ACTION_CONFIRM_DECISIONS): False,
    ("buyer", "AWAITING_DECISIONS", ACTION_CONFIRM_DECISIONS): True,
    ("buyer", "DECISIONS_MADE", ACTION_CONFIRM_DECISIONS): False,
    ("buyer", "ACTIONS_IN_PROGRESS", ACTION_UPDATE_OUTCOME): True,
    ("buyer", "ACTIONS_IN_PROGRESS", ACTION_SUBMIT_OFFER): True,
    ("buyer", "ACTIONS_IN_PROGRESS", ACTION_COMPLETE_ACTION): True,
    ("buyer", None, ACTION_APPROVE_LOAN): False,  # never
    ("buyer", None, ACTION_ACCEPT_OFFER): False,
    ("buyer", None, ACTION_REJECT_OFFER): False,
    ("agent", "DECISIONS_MADE", ACTION_ACCEPT_BUYER): True,
    ("agent", "DECISIONS_MADE", ACTION_REJECT_BUYER): True,
    ("agent", "ACTIONS_IN_PROGRESS", ACTION_SCHEDULE_VISIT): True,
    ("agent", "ACTIONS_IN_PROGRESS", ACTION_CLOSE_REQUEST): True,
    ("agent", "ACTIONS_IN_PROGRESS", ACTION_UPDATE_OUTCOME): True,
    ("agent", "AWAITING_DECISIONS", ACTION_ACCEPT_BUYER): False,
    ("seller", "ACTIONS_IN_PROGRESS", ACTION_ACCEPT_OFFER): True,
    ("seller", "ACTIONS_IN_PROGRESS", ACTION_REJECT_OFFER): True,
    ("seller", "ACTIONS_IN_PROGRESS", ACTION_UPDATE_OUTCOME): True,
    ("seller", None, ACTION_ACCEPT_BUYER): False,
    ("seller", None, ACTION_APPROVE_LOAN): False,
    ("lender", "ACTIONS_IN_PROGRESS", ACTION_REQUEST_DOCUMENTS): True,
    ("lender", "ACTIONS_IN_PROGRESS", ACTION_APPROVE_LOAN): True,
    ("lender", "ACTIONS_IN_PROGRESS", ACTION_UPDATE_OUTCOME): True,
    ("lender", None, ACTION_ACCEPT_BUYER): False,
    ("lender", None, ACTION_ACCEPT_OFFER): False,
    ("admin", None, None): True,   # admin can view; actions limited by stage
    ("superuser", None, None): True,
    ("inspector", "ACTIONS_IN_PROGRESS", ACTION_UPDATE_OUTCOME): True,
    ("inspector", "ACTIONS_IN_PROGRESS", ACTION_COMPLETE_ACTION): True,
}


def can_perform(role: str, stage: str, action_type: str) -> bool:
    """
    Backend-only validation: can this role perform this action in this stage?
    Returns True only if explicitly allowed. Unknown (role, stage, action) -> False.
    """
    if not role:
        return False
    role = (role or "").lower()
    stage = (stage or "").upper()
    action_type = (action_type or "").upper()

    # Exact match
    if _RULES.get((role, stage, action_type)) is True:
        return True
    # Stage-agnostic deny (role, None, action)
    if _RULES.get((role, None, action_type)) is False:
        return False
    # Admin/superuser: allow read/audit; for write actions we still check stage
    if role in ("admin", "superuser") and action_type in ("", None):
        return True

    return False


def can_verify_document(role: str, evidence_type: str) -> bool:
    """
    Backend-only: can this role set outcome VERIFIED/REJECTED for this evidence type?
    Buyer and Agent never verify. Only owning professional role does.
    """
    if not role or not evidence_type:
        return False
    role = (role or "").lower()
    evidence_type = (evidence_type or "").upper().replace(" ", "_")
    allowed = EVIDENCE_TYPE_VERIFIER.get(evidence_type)
    if not allowed:
        # Unknown type: allow lender, admin, inspector, legal for flexibility
        return role in ("lender", "admin", "inspector", "legal", "superuser")
    return role in [r.lower() for r in allowed] or role == "superuser"
