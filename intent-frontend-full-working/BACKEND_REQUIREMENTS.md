# Backend on Port 8000 – What’s Required for RAG + Real Decisions (Ollama)

The frontend proxies **all** `/v1/*` (except `/v1/agent-requests`) to **port 8000**.  
Placeholders and RAG 404 happen because the service on **8000** is missing or stubbing these.

---

## 1. Why you see placeholders and RAG 404

| What you see | Cause |
|--------------|--------|
| **RAG 404** | Nothing on port 8000 handles `POST /v1/rag/query`. |
| **Placeholders (4 cards)** | `POST /v1/execute` (Decision) returns 200 but **0 or fewer than 4 decisions**, so the frontend adds sample decisions. |

So the app on **8000** must implement **RAG** and **Decision** properly (e.g. with Ollama) so you get real data.

---

## 2. Required endpoints on port 8000 (unified engine)

The backend on **8000** must expose at least:

### RAG (for insights, no 404)

- **`POST /v1/rag/query`**
  - Request body: `{ intent_type, intentType, extracted_entities, extractedEntities, extractedInfo, country, context }`
  - Response: your RAG JSON (e.g. `{ chunks, answer, ... }`).
  - Typically implemented by calling **Ollama** (or another LLM) and your knowledge base.

### Decision (for real property / bank / down payment, no placeholders)

- **`POST /v1/execute`** (Decision Engine)
  - Request body: `{ intent: { id, type, payload }, complianceStatus, existingDecisions }`
  - Response must include **at least 4 decisions** (or the frontend will add placeholders):
    - `{ decisions: [ ... ], lifecycleState?: "..." }`
  - Each decision should have `type`, `options` (with fields the UI expects), e.g.:
    - **Property:** `options[].type`, `price`, `location`, `bedrooms`
    - **Bank/Lender:** `options[].name`, `interestRate`, `ltv`, `loanAmount`
    - **Down payment:** `options[].percentage`, `amount`
    - **Agent:** `options[].name` or `label`
  - This is usually powered by **Ollama** (or another LLM) to generate recommendations.

### Other routes the frontend calls (same host:8000)

- `POST /v1/intent/execute` – intent analysis  
- `POST /v1/compliance/execute` – compliance  
- `POST /v1/action/execute` – actions  
- `POST /v1/risk/execute` – risk  
- `POST /v1/explainability/execute` – explainability  
- `GET /v1/health` – health check  

`/v1/agent-requests` is proxied to **8001** (agent-request-service), not 8000.

---

## 3. What to run on port 8000 (Ollama-backed)

You need the **unified engine** (or equivalent) that:

1. Listens on **port 8000**.
2. Implements **`POST /v1/rag/query`** (e.g. RAG + Ollama).
3. Implements **`POST /v1/execute`** (Decision) and returns **real decisions** (4 slots with options), e.g. using Ollama.
4. Uses **Ollama**:
   - Install and run Ollama: [ollama.com](https://ollama.com).
   - Start: `ollama serve` (if not a service).
   - Pull a model: `ollama pull llama3`.
   - Configure the backend to use `http://localhost:11434` (or your Ollama URL).

That backend is usually in the **uip-main** repo (e.g. unified engine). The **intent-frontend-full-working** repo only contains the frontend and the small **agent-request-service** (port **8001**); it does **not** include the full unified engine with RAG + Decision + Ollama.

---

## 4. Quick checklist

| Step | Action |
|------|--------|
| 1 | Run **Ollama**: `ollama serve`, `ollama pull llama3`. |
| 2 | Run the **unified engine** (or backend that has RAG + Decision) on **port 8000**. |
| 3 | Ensure it implements **`POST /v1/rag/query`** and **`POST /v1/execute`** with real data (Ollama). |
| 4 | Keep frontend `.env` as is (empty `VITE_UNIFIED_ENGINE_URL`); Vite proxies `/v1` → 8000. |
| 5 | Restart frontend: `npm run dev`. |

After that, RAG 404 and placeholders should stop once the backend on 8000 returns real RAG and decision data.
