# Step 1: Run the app and try Preview

Do this first. Step 2 (login + dashboards from realestate-fullstack) comes next.

---

## Option A: Docker (backend + frontend + Ollama on Mac)

From the **platform root** (folder with `docker-compose.yml`):

```bash
docker compose -f docker-compose.yml -f docker-compose.host-ollama.yml up -d --build
```

- **App:** http://localhost  
- Ensure Ollama is running on your Mac and `llama3` is pulled: `ollama pull llama3`

---

## Option B: Local dev (backend + frontend separately)

**Terminal 1 – Backend:**

```bash
cd "intent-backend-full-working"
pip install -r requirements.txt   # if not already
uvicorn app:app --host 0.0.0.0 --port 8000
```

**Terminal 2 – Frontend:**

```bash
cd "intent-frontend-full-working"
npm install   # if not already
npm run dev
```

- **App:** http://localhost:5173  
- Set `.env` in frontend: `VITE_USE_UNIFIED_ENGINE=true` and `VITE_UNIFIED_ENGINE_URL=http://localhost:8000`  
- Ollama on Mac: `ollama serve` and `ollama pull llama3`

---

## Try Preview

1. Open the app (http://localhost or http://localhost:5173).
2. Run an intent (e.g. type "Find me a home in Chennai for 50 lakhs" and submit).
3. Wait for intent, compliance, decisions, and actions to load.
4. In the **top bar**, click **Preview** (next to Refresh).
5. A **Session Preview** modal should open with one-screen summary:
   - Intent (type, text, location, budget, confidence)
   - Compliance (decision, reason)
   - Decisions (each with selected option)
   - Actions (list)
   - Knowledge / RAG (if available)
   - Explainability (if available)
6. Click **Close** or outside the modal to dismiss.

If there is no active session, the modal shows: *"No active session. Run an intent search, then open Preview again to see the summary here."*

---

## When Step 1 is done

Tell me you’re ready for **Step 2** (integrate login + dashboards from realestate-fullstack: login first, then dashboard, then intent flow from the menu).
