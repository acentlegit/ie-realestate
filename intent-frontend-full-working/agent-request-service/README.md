# Agent Request Service

Backend for the **Agent dashboard**. When this service is running, the frontend uses **real data** (no demo).

## Quick start

```bash
cd agent-request-service
npm install
npm start
```

Runs at **http://localhost:8001** by default (port 8000 is often in use). The frontend (Vite) proxies `/v1` → `http://localhost:8001`, so the Agent dashboard will list, accept, reject, and close real requests.

To use port 8000 instead: `PORT=8000 npm start`, and set `VITE_AGENT_REQUEST_PORT=8000` when starting the frontend (or change the default in `vite.config.js`).

## How requests get created

1. **Buyer** logs in, goes to **Intent** (Living Space), runs an intent flow and **selects an agent** (e.g. from a decision/action step).
2. The frontend calls **POST /v1/agent-requests** with `agentId`, `userId`, `intentId`, `userDetails`, `userEmail`.
3. This service stores the request; the **Agent** sees it under **Sessions → Buyer Handles** (or In Handles when accepted).

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | /v1/agent-requests?agentId=... | List requests for an agent |
| POST | /v1/agent-requests | Create (buyer selects agent) |
| POST | /v1/agent-requests/:id/accept | Accept (body: `{ agentId }`) |
| POST | /v1/agent-requests/:id/reject | Reject (body: `{ agentId, reason }`) |
| POST | /v1/agent-requests/:id/close | Close (body: `{ agentId, resolutionNote }`) |

Data is stored **in memory**; restart clears it. For production, replace the in-memory store with a database.
