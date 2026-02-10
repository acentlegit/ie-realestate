# How to Run Everything on Backend / Ollama

Step-by-step guide so all engines (intent, compliance, decisions, actions, risk, explainability, evidence, RAG) run on the backend using Ollama—no hardcoded or mock responses.

---

## Step 1: Install and start Ollama

1. **Install Ollama** (if not already installed):
   - **macOS / Linux:** https://ollama.com/download  
   - Or: `curl -fsSL https://ollama.com/install.sh | sh`

2. **Start Ollama** (it often runs as a service after install):
   - Open the Ollama app, or run in a terminal: `ollama serve`
   - Leave this running (default: `http://localhost:11434`).

3. **Pull a model** (required for the backend to work):
   ```bash
   ollama pull llama3
   ```
   - First pull can take a few minutes. Other models (e.g. `llama3.2`, `mistral`) work too; set `OLLAMA_MODEL` in Step 3 if you use a different one.

4. **Check it works:**
   ```bash
   curl http://localhost:11434/api/tags
   ```
   - You should see a list of models.

---

## Step 2: Set up the backend (Python)

1. **Go to the backend folder:**
   ```bash
   cd "URIP/Updated Code/RealEstate Intent AI Platform/intent-backend-full-working"
   ```
   *(Use the full path to your project if needed.)*

2. **Create a virtual environment (recommended):**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate   # On Windows: .venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Optional environment variables** (defaults are fine for local):
   - `OLLAMA_HOST` — default `http://localhost:11434`
   - `OLLAMA_MODEL` — default `llama3`
   - `OLLAMA_TIMEOUT` — default `60` (seconds)

---

## Step 3: Start the backend server

1. **From the backend folder** (with venv activated if you use it):
   ```bash
   uvicorn app:app --host 0.0.0.0 --port 8000
   ```

2. **Confirm it’s running:**
   - In another terminal:
     ```bash
     curl http://localhost:8000/v1/health
     ```
   - If Ollama is reachable you should get something like: `{"status":"ok","ollama":"connected"}`.  
   - If Ollama is not running you’ll get `503`; start Ollama (Step 1) and try again.

3. **Leave this terminal running**; the frontend will call `http://localhost:8000` for all engines.

---

## Step 4: Configure the frontend to use the unified backend

1. **Go to the frontend folder:**
   ```bash
   cd "URIP/Updated Code/RealEstate Intent AI Platform/intent-frontend-full-working"
   ```

2. **Create or edit a `.env` file** in this folder with:
   ```env
   VITE_USE_UNIFIED_ENGINE=true
   VITE_UNIFIED_ENGINE_URL=http://localhost:8000
   ```

3. **Save the file.**  
   - All engine calls (intent, compliance, decisions, actions, risk, explainability, evidence, RAG) will go to `http://localhost:8000` instead of separate engine ports.

---

## Step 5: Install frontend dependencies and start the app

1. **Install dependencies** (if you haven’t already):
   ```bash
   npm install
   ```

2. **Start the dev server:**
   ```bash
   npm run dev
   ```

3. **Open the URL shown** (e.g. `http://localhost:5173`) in your browser.

4. **Use the app** — e.g. enter an intent like “Find me a home in Chennai for 50 lakhs”.  
   - Everything is processed by the backend and Ollama: intent parsing, compliance, decisions, actions, risk, explainability, evidence, and RAG. No hardcoded or mock responses.

---

## Quick checklist

| Step | What to do | How to check |
|------|------------|--------------|
| 1 | Install & start Ollama, `ollama pull llama3` | `curl http://localhost:11434/api/tags` |
| 2 | Backend: `pip install -r requirements.txt` | No errors |
| 3 | Backend: `uvicorn app:app --host 0.0.0.0 --port 8000` | `curl http://localhost:8000/v1/health` → `"ollama":"connected"` |
| 4 | Frontend: `.env` with `VITE_USE_UNIFIED_ENGINE=true` and `VITE_UNIFIED_ENGINE_URL=http://localhost:8000` | File saved |
| 5 | Frontend: `npm run dev` | App loads in browser; intent flow works |

---

## Troubleshooting

- **Backend returns 503 on `/v1/health`**  
  Ollama is not running or not reachable. Start Ollama and ensure `http://localhost:11434` works (`curl http://localhost:11434/api/tags`).

- **Frontend still calls other ports (7001, 7002, …)**  
  Ensure `.env` has `VITE_USE_UNIFIED_ENGINE=true` and `VITE_UNIFIED_ENGINE_URL=http://localhost:8000`, then restart the dev server (`npm run dev`).

- **“Intent analysis failed” or “Compliance check failed”**  
  Backend must be running on port 8000 and Ollama must be up. Check backend logs and `curl http://localhost:8000/v1/health`.

- **RAG / knowledge panel empty**  
  With unified engine, RAG is served by the backend. If the backend or Ollama fails, RAG returns nothing (no hardcoded fallback). Fix backend/Ollama and try again.

- **Backend won’t start (e.g. Kafka/Keycloak error)**  
  Engine routes do not need Kafka or Keycloak. If the app fails at import (e.g. `events.producer` or `security.oidc`), you may need to run without those modules or fix their config; the engine-only flow only needs Ollama and the routes in `engines.py`.
