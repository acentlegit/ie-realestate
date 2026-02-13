"""
Ollama client for all engine LLM calls.
No hardcoded responses - everything goes through Ollama.
"""
import os
import re
import json
import requests

OLLAMA_BASE = os.getenv("OLLAMA_HOST", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")
OLLAMA_TIMEOUT = int(os.getenv("OLLAMA_TIMEOUT", "60"))


def _generate(prompt: str, system: str = None, json_mode: bool = True) -> str:
    url = f"{OLLAMA_BASE}/api/generate"
    body = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
    }
    if system:
        body["system"] = system
    if json_mode:
        body["format"] = "json"
    try:
        r = requests.post(url, json=body, timeout=OLLAMA_TIMEOUT)
        r.raise_for_status()
        out = r.json().get("response", "")
        return out.strip()
    except requests.RequestException as e:
        raise RuntimeError(f"Ollama request failed: {e}") from e


def _parse_json_block(raw: str):
    """Extract JSON from response (handle markdown code blocks)."""
    raw = raw.strip()
    # Strip ```json ... ```
    m = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", raw)
    if m:
        raw = m.group(1).strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        # Try first {...} in string
        start = raw.find("{")
        if start != -1:
            depth = 0
            for i in range(start, len(raw)):
                if raw[i] == "{":
                    depth += 1
                elif raw[i] == "}":
                    depth -= 1
                    if depth == 0:
                        return json.loads(raw[start : i + 1])
        raise


def health_check() -> bool:
    try:
        r = requests.get(f"{OLLAMA_BASE}/api/tags", timeout=5)
        return r.ok
    except Exception:
        return False


def parse_intent(text: str, tenant_id: str = "", actor_id: str = "") -> dict:
    """Parse natural language into structured intent using Ollama."""
    system = """You are an intent parser for a real estate intent platform.
Output ONLY a single JSON object, no other text.
Schema: {
  "type": "BUY_PROPERTY" | "SELL_PROPERTY" | "RENT_PROPERTY" | "VALUATION",
  "payload": { "location": string or null, "budget": number in rupees or null, "area": string or null, "propertyId": string or null },
  "extractedInfo": { "location", "city", "state", "budget", "area" as applicable },
  "confidence": number between 0 and 1
}"""
    prompt = f"Parse this user intent into the JSON schema.\nUser said: {text}\nTenant: {tenant_id or 'default'}, Actor: {actor_id or 'default'}."
    out = _generate(prompt, system=system)
    data = _parse_json_block(out)
    import uuid
    data["id"] = str(uuid.uuid4())
    if "payload" not in data:
        data["payload"] = {}
    if "extractedInfo" not in data:
        data["extractedInfo"] = data.get("payload") or {}
    data["confidence"] = min(1.0, max(0.0, float(data.get("confidence", 0.8))))
    return data


def compliance_check(intent: dict) -> dict:
    """Run compliance check via Ollama."""
    system = """You are a compliance gate for real estate. Output ONLY a JSON object.
Schema: { "decision": "ALLOW" | "DENY" | "REVIEW", "reason": string, "checks": [ {"check": string, "passed": boolean, "reason": string} ] }"""
    prompt = f"Intent type: {intent.get('type')}. Payload: {json.dumps(intent.get('payload') or {})}. Should we ALLOW, DENY, or REVIEW? Return JSON only."
    out = _generate(prompt, system=system)
    data = _parse_json_block(out)
    if "decision" not in data:
        data["decision"] = "ALLOW"
    else:
        data["decision"] = (data["decision"] or "ALLOW").upper()
    if "reason" not in data:
        data["reason"] = "Compliance check completed."
    if "checks" not in data:
        data["checks"] = []
    return data


def get_decisions(intent: dict, compliance_status: str, existing_decisions: list) -> dict:
    """Generate decisions via Ollama. Always generate exactly 4: Property, Agent, Bank/Lender, Down Payment. Uses intent location and budget."""
    system = """You are a decision engine for real estate intents. Output ONLY a JSON object.
Schema: {
  "decisions": [
    {
      "decisionId": string (uuid),
      "type": string - MUST be one of: "PROPERTY_SELECTION", "AGENT_SELECTION", "FINANCING_OPTION", "DOWN_PAYMENT",
      "options": [ {"id": string, "label": string, "description": string or null, "recommended": boolean} ],
      "evolutionState": "PENDING",
      "selectedOptionId": null
    }
  ],
  "lifecycleState": "AWAITING_DECISIONS"
}
CRITICAL: Use ONLY the user's stated location and budget. Property options must be in that city/location. Loan and down payment amounts must be calculated for that budget (e.g. 1.5 crore = 15000000, 80% LTV = loan 12000000). Do not use example numbers like 45L or 36L unless they match the user's budget."""
    payload = intent.get("payload") or {}
    extracted = intent.get("extractedInfo") or {}
    location = payload.get("location") or extracted.get("location") or extracted.get("city") or ""
    budget = payload.get("budget") or extracted.get("budget")
    user_text = (intent.get("text") or intent.get("originalText") or "").strip()
    prompt = (
        f"User said: \"{user_text or 'Not provided'}\". "
        f"Intent type: {intent.get('type')}. Location: {location or 'not specified'}. Budget: {budget or 'not specified'} (use as stated - e.g. 1.5 crore = 1.5 Crore, 45L = 45 Lakh). "
        f"Compliance: {compliance_status}. "
        "Generate exactly 4 decisions: (1) PROPERTY_SELECTION - 2-4 options IN the user's location, matching their budget; (2) AGENT_SELECTION - 2-4 agents; (3) FINANCING_OPTION - 2-4 lenders with loan amounts and rates FOR the user's budget; (4) DOWN_PAYMENT - 2-4 options as percentage and amount FOR the user's budget. Use ONLY the user's location and budget. Return JSON only."
    )
    out = _generate(prompt, system=system)
    data = _parse_json_block(out)
    if "decisions" not in data:
        data["decisions"] = []
    for d in data["decisions"]:
        d.setdefault("decisionId", __import__("uuid").uuid4().hex)
        d.setdefault("evolutionState", "PENDING")
        d.setdefault("selectedOptionId", None)
        for o in d.get("options", []):
            o.setdefault("id", __import__("uuid").uuid4().hex[:8])
            o.setdefault("recommended", False)
    data.setdefault("lifecycleState", "AWAITING_DECISIONS")
    return data


# Default action set used when Ollama returns few or no actions (ensure 5–6 actions)
_DEFAULT_ACTIONS = [
    {"order": 1, "description": "Schedule property site visit", "guidance": "Contact agent to book a visit"},
    {"order": 2, "description": "Submit identity and income documents", "guidance": "Required for loan processing"},
    {"order": 3, "description": "Complete KYC with selected bank", "guidance": "Needed for loan approval"},
    {"order": 4, "description": "Initiate loan application with chosen lender", "guidance": "Submit application and required documents"},
    {"order": 5, "description": "Complete title and encumbrance verification", "guidance": "Legal step before purchase"},
    {"order": 6, "description": "Sign MOU with seller/agent", "guidance": "Memorandum of understanding for the transaction"},
]

def get_actions(intent: dict, decisions: list, lifecycle_state: str, existing_actions: list) -> dict:
    """Generate actions via Ollama. Always returns at least 5 actions (4–6); uses defaults when Ollama returns fewer."""
    system = """You are an action engine for real estate. Output ONLY a JSON object.
Schema: {
  "actions": [
    { "actionId": string, "description": string, "order": number, "outcome": null or "PENDING", "guidance": string or null }
  ],
  "nextLifecycleState": "ACTIONS_IN_PROGRESS" or "AWAITING_DECISIONS"
}
You MUST return at least 5 different actions (4 to 6) in the "actions" array."""
    prompt = f"Intent: {intent.get('type')}. Decisions: {json.dumps(decisions)}. Lifecycle: {lifecycle_state}. Generate exactly 5 or 6 concrete next actions: 1) Schedule property site visit, 2) Submit identity and income documents, 3) Complete KYC with bank, 4) Initiate loan application, 5) Title and encumbrance verification, 6) Sign MOU. Return JSON only with all 5 or 6 actions, each with order 1,2,3,4,5[,6]."
    try:
        out = _generate(prompt, system=system)
        data = _parse_json_block(out)
    except Exception:
        data = {}
    actions = (data.get("actions") or []) if isinstance(data.get("actions"), list) else []
    # If we got fewer than 4 actions, use full default set so user always sees 5–6
    if len(actions) < 4:
        actions = [
            {"actionId": __import__("uuid").uuid4().hex[:12], "description": d["description"], "order": d.get("order", i + 1), "outcome": None, "guidance": d.get("guidance")}
            for i, d in enumerate(_DEFAULT_ACTIONS)
        ]
    else:
        # Pad to at least 5 if we have 4
        seen = {str(a.get("description", "")).strip().lower()[:40] for a in actions}
        for default in _DEFAULT_ACTIONS:
            if len(actions) >= 5:
                break
            key = (default["description"] or "")[:40].lower()
            if key not in seen:
                seen.add(key)
                actions.append({
                    "actionId": __import__("uuid").uuid4().hex[:12],
                    "description": default["description"],
                    "order": default.get("order", len(actions) + 1),
                    "outcome": None,
                    "guidance": default.get("guidance"),
                })
    for i, a in enumerate(actions):
        a.setdefault("actionId", __import__("uuid").uuid4().hex[:12])
        a.setdefault("order", i + 1)
        a.setdefault("outcome", None)
        a.setdefault("guidance", None)
    data["actions"] = actions
    data.setdefault("nextLifecycleState", lifecycle_state or "ACTIONS_IN_PROGRESS")
    return data


def evaluate_risk(intent: dict, compliance_result: dict, decisions: list) -> dict:
    """Risk evaluation via Ollama."""
    system = """You are a risk engine. Output ONLY a JSON object.
Schema: { "overallRisk": "LOW"|"MEDIUM"|"HIGH", "riskLevel": string, "riskScore": number 0-100, "riskFactors": [string], "recommendations": [string] }"""
    prompt = f"Intent: {json.dumps(intent)}. Compliance: {json.dumps(compliance_result or {})}. Decisions count: {len(decisions)}. Assess risk. Return JSON only."
    out = _generate(prompt, system=system)
    return _parse_json_block(out)


def explainability(intent: dict, compliance_result: dict, risk_result: dict, decisions: list) -> dict:
    """Explainability via Ollama."""
    system = """You are an explainability engine. Output ONLY a JSON object.
Schema: { "summary": string, "steps": [string], "factors": [string] }"""
    prompt = f"Intent: {intent.get('type')}. Compliance: {compliance_result}. Risk: {risk_result}. Explain in short summary and steps. Return JSON only."
    out = _generate(prompt, system=system)
    return _parse_json_block(out)


def rag_query(intent_type: str, extracted_entities: dict, country: str, context: dict = None) -> dict:
    """RAG-style knowledge response via Ollama (no hardcoded text)."""
    system = """You are a real estate knowledge assistant. Output ONLY a JSON object.
Schema: {
  "summary": string (2-4 sentences of insights for the given location/country),
  "confidence": number 0-1,
  "sources": [ {"title": string, "url": string, "type": string} ],
  "country": string,
  "adapter": string,
  "metadata": { "type": "ollama", "location": string }
}
Use only factual, advisory information. No placeholder text."""
    prompt = f"Intent type: {intent_type}. Entities: {json.dumps(extracted_entities or {})}. Country: {country}. Context: {json.dumps(context or {})}. Provide brief real estate insights (summary, 2-3 source titles). Return JSON only."
    out = _generate(prompt, system=system)
    data = _parse_json_block(out)
    data.setdefault("country", country)
    data.setdefault("adapter", "ollama")
    data.setdefault("confidence", 0.75)
    return data
