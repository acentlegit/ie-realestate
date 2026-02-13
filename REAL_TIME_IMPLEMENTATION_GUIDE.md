# Real-Time Implementation Guide (Authoritative)

**Goal:** Make all roles “come alive” and connect in real time **without changing Buyer**. Buyer already creates the session; all other roles join it.

---

## 1️⃣ One shared session must exist (already done)

You already have:

- One `session_id`
- All intents, actions, documents tied to it

**✅ DO NOT change buyer.** Buyer already creates the session implicitly.

**All other roles must join this session, not create new ones.**

---

## 2️⃣ Every non-buyer role must act ONLY via actions

**Current gap:** Buyer actions exist; other dashboards mostly “exist” but don’t do anything.

**Rule:** **Nothing moves unless an ACTION is created or updated.**

For every role (agent, lender, seller, inspector), every user gesture must map to the Action Engine:

- Accept  
- Reject  
- Upload  
- Approve  
- Flag  
- Complete  

➡️ **All of these must be Action Engine calls.**

- ❌ No UI-only state  
- ❌ No fake progress  

---

## 3️⃣ Each role must subscribe to the SAME session events

Buyer already subscribes. Do the same for every other dashboard:

- **Agent dashboard** → subscribe to session events  
- **Lender dashboard** → subscribe to session events  
- **Seller dashboard** → subscribe to session events  
- **Inspector dashboard** → subscribe to session events  
- **Admin dashboard** → subscribe to session events  

**Endpoint they all listen to:** `GET /v1/intent/{intentId}/events` (or equivalent session/events SSE).

**Result:**

- When Buyer uploads a doc → Lender sees it instantly  
- When Lender rejects → Buyer + Admin see it instantly  
- When Agent accepts → Seller + Buyer see it instantly  

**No polling. No refresh.**

---

## 4️⃣ Role-based permission MUST be enforced in backend (not UI)

You already have `role_validator`.

**Rule:** **UI can show buttons. Backend decides if action is allowed.**

- Seller cannot approve loan  
- Buyer cannot accept inspection  
- Agent cannot change lender decision  

If role is wrong → **backend returns 403.**

This is critical for real-time trust.

---

## 5️⃣ Documents must be actions + evidence (not uploads)

Example: *“Buyer uploads document → Lender verifies → Accept / Reject with reason”*

**Correct flow:**

1. **Buyer uploads document**  
   - Evidence saved  
   - Action created: `DOCUMENT_SUBMITTED`  
2. **Lender sees event in real time** (via session events).  
3. **Lender performs action:**  
   - `DOCUMENT_VERIFIED` or `DOCUMENT_REJECTED`  
   - Must include reason if rejected  
4. **Backend:**  
   - Saves outcome  
   - Emits session event  
5. **Buyer + Admin** instantly see result (via same session events).

- ❌ Do NOT store “verified” in UI state  
- ✅ Only via **Action Outcome**  

---

## 6️⃣ Stage must move ONLY from backend rules (already done)

You already have:

- Stage engine  
- Action-driven transitions  

**Rule:** **Frontend never decides “next step”.**

Frontend only **reacts** to:

- `stage_changed`  
- `action_created`  
- `action_outcome_updated`  

This keeps all dashboards in sync.

---

## 7️⃣ Admin & SuperAdmin are observers + enforcers

They should:

- Subscribe to **all** sessions (or filtered by company)  
- See all actions + reasons  
- **Escalate or override ONLY via actions**  

They do **not** manually edit state.

---

## 8️⃣ What you should NOT do

- ❌ Do not duplicate buyer logic  
- ❌ Do not hardcode flow per role  
- ❌ Do not move steps from frontend  
- ❌ Do not create separate flows per dashboard  

---

## 9️⃣ The mental model to keep

Think like this:

```
Session
 ├── Actions (who did what)
 ├── Evidence (documents)
 ├── Stage (computed)
 └── Events (broadcast)
```

**Dashboards are just different windows into the same room.**

---

## Related docs

- **Coding checklist (APIs, action types, order, frontend pattern):** [IMPLEMENTATION_CHECKLIST_REALTIME.md](./IMPLEMENTATION_CHECKLIST_REALTIME.md)  
- **12-step flow (who performs/views/blocks):** [FLOW_12_STEPS_AUTHORITATIVE.md](./FLOW_12_STEPS_AUTHORITATIVE.md)  
- **Role × step matrix:** [ROLE_STEP_MATRIX.md](./ROLE_STEP_MATRIX.md)  
- **Design principles:** [PLATFORM_DESIGN_ONE_FLOW.md](./PLATFORM_DESIGN_ONE_FLOW.md)  
