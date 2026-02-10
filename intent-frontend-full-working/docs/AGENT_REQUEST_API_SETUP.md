# Agent Request API Setup

The Agent dashboard calls `/v1/agent-requests` to list, accept, reject, and close buyer requests. If you see **"Server returned HTML instead of JSON"**, the request is hitting the frontend (or a wrong server) instead of the API.

## Wire to real data (not demo)

1. **Start the agent-request backend** (included in this repo):

   ```bash
   cd agent-request-service
   npm install
   npm start
   ```

   This runs the API on **port 8000**. The frontend (Vite) proxies `/v1` → `http://localhost:8000`, so the Agent dashboard will use **real requests** and the "Test buyer" demo banner will disappear as soon as the API returns at least one request.

2. **Create requests as a buyer**  
   Log in as a **buyer**, go to **Intent** (Living Space), complete an intent flow and **select an agent** where the UI offers it (e.g. decision/action step with agent selection). That calls `POST /v1/agent-requests` and creates a request for that agent.

3. **View as agent**  
   Log in as **agent**, open **/dashboard**. You’ll see the request under **Sessions → Buyer Handles** (or In Handles). Accept/Reject/Close will call the real API.

## What was fixed

1. **Vite proxy** – In dev, `vite.config.js` proxies `/v1` → `http://localhost:8000`.
2. **Default URL** – The frontend uses relative `/v1/agent-requests` so the proxy is used in dev and Nginx can proxy in production.

## API contract (for a custom backend)

If you use your own backend instead of `agent-request-service`, it must serve:

- `GET /v1/agent-requests?agentId=...` – list (response: `{ "requests": [...] }`)
- `POST /v1/agent-requests` – create
- `POST /v1/agent-requests/:id/accept` – accept (body: `{ "agentId" }`)
- `POST /v1/agent-requests/:id/reject` – reject (body: `{ "agentId", "reason" }`)
- `POST /v1/agent-requests/:id/close` – close (body: `{ "agentId", "resolutionNote" }`)

## Overriding the URL

- **Dev:** Set `VITE_API_BASE=http://your-backend:8000` in `.env` to call the backend directly (no proxy).
- **Prod:** Nginx (or your server) should proxy `/v1/` to the backend; leave `VITE_API_BASE` unset so the build uses relative `/v1/...`.

## Restart after changes

After changing `vite.config.js` or `.env`, restart the frontend dev server (`npm run dev`).
