/**
 * Agent Request API – backend for Agent dashboard.
 * Run on port 8000 so the frontend (Vite proxy /v1 → 8000) uses real data instead of demo.
 *
 * Endpoints:
 *   GET  /v1/agent-requests?agentId=...   → { requests: [...] }
 *   POST /v1/agent-requests              → create
 *   POST /v1/agent-requests/:id/accept   → accept
 *   POST /v1/agent-requests/:id/reject   → reject (body: { agentId, reason })
 *   POST /v1/agent-requests/:id/close    → close (body: { agentId, resolutionNote })
 */

const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8001;

// In-memory store (use a DB in production)
const store = new Map(); // id -> request
let nextId = 1;

function createId() {
  return String(nextId++);
}

// GET /v1/agent-requests?agentId=...
app.get("/v1/agent-requests", (req, res) => {
  const agentId = req.query.agentId;
  if (!agentId) {
    return res.status(400).json({ error: "agentId required" });
  }
  const requests = Array.from(store.values()).filter((r) => r.agentId === agentId);
  res.json({ requests });
});

// POST /v1/agent-requests
app.post("/v1/agent-requests", (req, res) => {
  const { agentId, userId, intentId, userDetails, userEmail } = req.body || {};
  if (!agentId) {
    return res.status(400).json({ error: "agentId required" });
  }
  const id = createId();
  const now = new Date().toISOString();
  const request = {
    id,
    agentId,
    userId: userId || "",
    intentId: intentId || "",
    userDetails: userDetails || {},
    userEmail: userEmail || "",
    status: "PENDING",
    createdAt: now,
    acceptedAt: null,
    rejectedAt: null,
    closedAt: null,
    rejectionReason: null,
    resolutionNote: null,
  };
  store.set(id, request);
  res.status(201).json(request);
});

// POST /v1/agent-requests/:id/accept
app.post("/v1/agent-requests/:id/accept", (req, res) => {
  const { id } = req.params;
  const { agentId } = req.body || {};
  const request = store.get(id);
  if (!request) return res.status(404).json({ error: "request not found" });
  if (request.agentId !== agentId) return res.status(403).json({ error: "agentId mismatch" });
  if (request.status !== "PENDING") return res.status(400).json({ error: "request not PENDING" });
  const now = new Date().toISOString();
  request.status = "IN_PROGRESS";
  request.acceptedAt = now;
  store.set(id, request);
  res.json(request);
});

// POST /v1/agent-requests/:id/reject
app.post("/v1/agent-requests/:id/reject", (req, res) => {
  const { id } = req.params;
  const { agentId, reason } = req.body || {};
  const request = store.get(id);
  if (!request) return res.status(404).json({ error: "request not found" });
  if (request.agentId !== agentId) return res.status(403).json({ error: "agentId mismatch" });
  if (request.status !== "PENDING") return res.status(400).json({ error: "request not PENDING" });
  const now = new Date().toISOString();
  request.status = "REJECTED";
  request.rejectedAt = now;
  request.rejectionReason = reason || "";
  store.set(id, request);
  res.json(request);
});

// POST /v1/agent-requests/:id/close
app.post("/v1/agent-requests/:id/close", (req, res) => {
  const { id } = req.params;
  const { agentId, resolutionNote } = req.body || {};
  const request = store.get(id);
  if (!request) return res.status(404).json({ error: "request not found" });
  if (request.agentId !== agentId) return res.status(403).json({ error: "agentId mismatch" });
  if (request.status !== "IN_PROGRESS") return res.status(400).json({ error: "request not IN_PROGRESS" });
  const now = new Date().toISOString();
  request.status = "CLOSED";
  request.closedAt = now;
  request.resolutionNote = resolutionNote || "Completed";
  store.set(id, request);
  res.json(request);
});

app.listen(PORT, () => {
  console.log(`Agent Request API running at http://localhost:${PORT}/v1/agent-requests`);
});
