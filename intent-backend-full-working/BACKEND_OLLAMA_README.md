# Intent Backend — All Engines on Backend / Ollama

All engine logic runs on the backend using **Ollama**. No hardcoded or mock responses.

## Prerequisites

1. **Ollama** running locally (or set `OLLAMA_HOST` to your Ollama server).
   ```bash
   # Install and run Ollama, then pull a model
   ollama pull llama3
   ```

2. **Python 3.10+** and dependencies:
   ```bash
   pip install -r requirements.txt
   ```

## Environment

| Variable        | Default               | Description                    |
|----------------|-----------------------|--------------------------------|
| `OLLAMA_HOST`  | `http://localhost:11434` | Ollama API base URL          |
| `OLLAMA_MODEL` | `llama3`              | Model name for all engines    |
| `OLLAMA_TIMEOUT` | `60`               | Request timeout (seconds)     |

## Run Backend

```bash
cd intent-backend-full-working
uvicorn app:app --host 0.0.0.0 --port 8000
```

- Health: `GET http://localhost:8000/v1/health` (returns 503 if Ollama is down).
- All engine routes are under `/v1/` (intent, compliance, decision, action, risk, explainability, evidence, RAG).

## Frontend (Unified Engine)

In the frontend project, use the unified backend:

- `VITE_USE_UNIFIED_ENGINE=true`
- `VITE_UNIFIED_ENGINE_URL=http://localhost:8000`

Then start the frontend (e.g. `npm run dev`). All intent, compliance, decisions, actions, risk, explainability, evidence, and RAG calls go to this backend; the backend uses Ollama for every response. No hardcoded or client-side fallback text.

## Engine Endpoints (all POST unless noted)

- **Intent:** `POST /v1/intent/execute` or `POST /v1/intent/v1/execute` — body: `{ "text": "..." }` or `{ "type", "payload", "tenantId", "actorId" }`. Parses with Ollama.
- **Compliance:** `POST /v1/compliance/execute` or `POST /v1/compliance/v1/execute` — body: intent fields (intentId, intentType, location, budget, etc.). Returns ALLOW/DENY/REVIEW via Ollama.
- **Decision:** `POST /v1/execute` or `POST /v1/v1/execute` — body: `{ "intent", "existingDecisions", "complianceStatus" }` (or complianceStatus inside intent). Returns decisions from Ollama.
- **Action:** Same URL with body `{ "intent", "decisions", "lifecycleState", "existingActions" }` → returns actions from Ollama. Or `POST /v1/action/execute`.
- **Action outcome:** `POST /v1/action/{id}/outcome` or `POST /v1/v1/action/{id}/outcome`.
- **Risk:** `POST /v1/risk/execute` or `POST /v1/risk/v1/execute`.
- **Explainability:** `POST /v1/explainability/execute` or `POST /v1/explainability/v1/execute`.
- **Evidence:** `GET /v1/intent/{id}/evidence` or `GET /v1/v1/intent/{id}/evidence`; emit: `POST /v1/execute` with body `{ "engine", "eventType", "intentId", ... }`.
- **RAG:** `POST /v1/rag/query` — body: `{ "intent_type", "extracted_entities", "country", "context" }`. Returns insights from Ollama (no hardcoded fallback).

## Note on `/intent/make_offer`

The existing `/intent/make_offer` route still uses Keycloak (OIDC) and Kafka. For engine-only usage you do not need them; only the routes above are used when the frontend is in unified-engine mode.
