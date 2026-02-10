# How to Connect the Frontend to the Backend (Decision Engine + Intent)

To get **real** property type, bank name, interest rate, and down payment details (instead of sample data), the app must talk to the **backend engines**. You can use either **one unified service** or **separate engines**.

---

## Option 1: Unified Engine (one service on port 8000)

**Best for:** Simple setup, one process to run.

### 1. Start the unified engine

From the **uip-main** (or engine) repo:

```bash
cd /Users/bhanukiran/Downloads/ACENTLE/UiP/uip-main

# If you have a startup script:
./START_UNIFIED_ENGINE.sh

# Or manually (if services/unified-engine exists):
cd services/unified-engine
npm install && npm run build
PORT=8000 node dist/index.js
```

**Keep this terminal open.** You should see something like:
`Unified Engine running at http://127.0.0.1:8000`

**Check it’s up:** open `http://localhost:8000/v1/health` in the browser — you should get JSON (e.g. `{"status":"ok",...}`).

### 2. Point the frontend at the unified engine

In the **frontend** folder, create or edit `.env`:

```bash
cd "URIP/Updated Code/RealEstate Intent AI Platform/intent-frontend-full-working"

# Add these two lines to .env:
VITE_USE_UNIFIED_ENGINE=true
VITE_UNIFIED_ENGINE_URL=http://localhost:8000
```

### 3. Restart the frontend

```bash
npm run dev
```

After that, the app will call **Intent**, **Compliance**, **Decision**, **RAG**, etc. on `http://localhost:8000`. When the unified engine returns real decisions (property type, bank name, interest rate, down payment), the UI will show them.

---

## Option 2: Individual engines (separate ports)

**Best for:** When you have separate Intent, Compliance, Decision, Action engines.

### 1. Start all engines

From **uip-main**:

```bash
cd /Users/bhanukiran/Downloads/ACENTLE/UiP/uip-main
./START_ALL_COMPLETE.sh
```

This starts (among others):

- **Intent** → `http://localhost:7001`
- **Compliance** → `http://localhost:7002`
- **Decision** → `http://localhost:7003`
- **Action** → `http://localhost:7004`

### 2. Frontend config

**Do not** set `VITE_USE_UNIFIED_ENGINE=true`. Either:

- Leave `.env` without those variables, or  
- Set:
  ```bash
  VITE_USE_UNIFIED_ENGINE=false
  ```

Then the app will use the default URLs (e.g. 7001, 7002, 7003, 7004).

### 3. Restart the frontend

```bash
npm run dev
```

---

## Optional: Ollama (for AI recommendations)

If the **Decision Engine** (or unified engine) uses **Ollama** to generate recommendations:

1. Install and start Ollama: [https://ollama.com](https://ollama.com)
2. In a terminal: `ollama serve` (if not running as a service)
3. Pull a model, e.g.: `ollama pull llama3`
4. Ensure the backend is configured to use `http://localhost:11434` (or your Ollama URL)

The frontend does **not** call Ollama directly; the backend does. So as long as the backend can reach Ollama, you’re good.

---

## Quick checklist

| Step | Action |
|------|--------|
| 1 | Start backend: **Unified engine** (port 8000) **or** **individual engines** (7001–7004) |
| 2 | Set frontend `.env`: `VITE_USE_UNIFIED_ENGINE=true` and `VITE_UNIFIED_ENGINE_URL=http://localhost:8000` **only** for unified |
| 3 | Restart frontend: `npm run dev` |
| 4 | Test: submit an intent; you should get real/sample decisions from the engine instead of “Awaiting recommendation” only |

If the backend is **not** running, you’ll see 500 errors or “Intent analysis failed,” and decisions will fall back to **sample** data (e.g. “2BHK, ₹45L”, “HDFC Bank, 8.5%”) until the engine is connected.
