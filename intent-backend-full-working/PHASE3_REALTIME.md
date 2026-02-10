# Phase 3 – Real-time session events

## Session event publishing (backend only)

Every change publishes to `session:<sessionId>`:

| Trigger | Event type | Payload |
|--------|------------|---------|
| Actions saved | `action_created` | `{ "actions": [...] }` |
| Action outcome updated | `action_outcome_updated` | `{ "actionId", "outcome", "userId" }` |
| Session stage changed | `stage_changed` | `{ "stage", "previousStage" }` |
| Participant added/updated | `participant_added` | `{ "userId", "role", "status" }` |

No polling. No refresh. No mismatch.

---

## Real-time subscription

**By session**

- `GET /v1/session/{session_id}/events`  
  Stream: `text/event-stream`. Each message is SSE: `data: {"type","sessionId","payload"}\n\n`. Heartbeat every 30s.

**By intent**

- `GET /v1/intent/{intent_id}/events`  
  Resolves intent → session, then streams same as above. Use when the client only has `intentId`.

All dashboards subscribe to the same session; they receive the same events. No duplicate logic per role.

---

## Role-filtered views (Phase 3.3)

Same session, different lenses.

- **Backend**: Sends the same event payload to every subscriber. Role is not used to filter the stream.
- **Frontend**: Each dashboard (Buyer, Agent, Seller, Lender, Admin) should:
  - Subscribe to `session:<sessionId>` (or `/intent/{intentId}/events`).
  - Use **same** session data: stage, actions, participants, evidence.
  - Apply **role-based visibility** in the UI only:
    - Which buttons are shown (e.g. “Accept buyer” → Agent only).
    - Which fields are editable (e.g. “Approve loan” → Lender only).
    - What is read-only (e.g. Buyer sees agent acceptance; Buyer does not approve loans).

So: one subscription, one source of truth; each role’s dashboard is a filter over the same session data.

| Role   | Sees same session | Visible/editable by role |
|--------|-------------------|---------------------------|
| Buyer  | Yes              | Intent, decisions, own actions, agent/lender updates (read-only where not allowed) |
| Agent  | Yes              | Buyer request, accept/reject, schedule visit, close |
| Seller | Yes              | Offers, accept/reject offer, own actions |
| Lender | Yes              | Documents, approve loan, own actions |
| Admin  | Yes              | Full view; audit and close from SETTLEMENT |

Implement filtering in the frontend (or in a thin API layer that returns `{ session, allowedActionsForRole }`). Backend keeps one event stream per session.
