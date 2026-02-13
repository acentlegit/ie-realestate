# Real-Time Connectivity: What You Must Code Next (Role by Role)

**Assumptions:**

- ✅ Buyer dashboard is already correct → **DO NOT TOUCH IT**
- Every other role must work in real time, exactly like Buyer
- This doc is the exact implementation checklist: APIs to write, what to wire, and in what order

**Paste this into Cursor (or hand to a dev) and implement in the order below.**

---

## 0️⃣ Baseline (already done – don’t redo)

You already have:

- Session model
- Action engine
- Role validator
- Stage engine
- SSE: `GET /v1/intent/{intentId}/events`
- Buyer subscribed to events

👉 **This is the correct foundation.**

---

## 1️⃣ Rule you must follow (non-negotiable)

- Every role works **ONLY** by creating or updating **actions**.
- No role updates UI state directly.
- No role moves stages manually.

**If something is not an Action, it does not exist.**

---

## 2️⃣ Common APIs every role will use (already / mostly exists)

These APIs power **ALL** dashboards.

### A. Subscribe to real-time session

**`GET /v1/intent/{intentId}/events`** (SSE)

Used by: Agent, Lender, Seller, Inspector, Admin.

📌 **Same stream. Different UI filters.**

---

### B. Fetch session snapshot (on load)

**`GET /v1/intent/{intentId}/session`**

Returns: `session_id`, `stage`, `participants`, `actions`, `evidence`.

Used when dashboard first opens.

---

### C. Create an action

**`POST /v1/action/execute`**

Payload example:

```json
{
  "sessionId": "sess_123",
  "intentId": "intent_456",
  "type": "DOCUMENT_SUBMITTED",
  "payload": { "documentType": "INCOME_PROOF" },
  "role": "buyer"
}
```

---

### D. Update action outcome

**`POST /v1/action/{actionId}/outcome`**

Payload example:

```json
{
  "outcome": "REJECTED",
  "reason": "Document is forged",
  "role": "lender"
}
```

⚠️ **Backend validates role + stage.**

---

## 3️⃣ Role-wise: what each dashboard MUST implement

### 🧑‍💼 AGENT DASHBOARD (make this live first)

**Agent sees:** Assigned buyer sessions, current stage, pending actions needing agent input.

**Agent actions (must be coded):**

| Action Type           | When                    |
|-----------------------|-------------------------|
| `AGENT_ACCEPTED`      | Buyer selects agent     |
| `AGENT_REJECTED`      | Agent declines buyer    |
| `SITE_VISIT_SCHEDULED`| After agreement         |
| `REQUEST_COMPLETED`   | After task finished     |

**Flow:**

1. Agent subscribes to session events.
2. Buyer selects agent → `AGENT_REQUESTED` action.
3. Agent clicks Accept.
4. API → `POST /v1/action/{actionId}/outcome`.
5. Backend emits event.
6. Buyer + Admin update instantly.

✅ No polling. ✅ No refresh.

---

### 🏦 LENDER DASHBOARD (document example fits here)

**Lender sees:** Loan requests, submitted documents, verification status.

**Lender actions:**

| Action Type         | Required                          |
|---------------------|-----------------------------------|
| `DOCUMENT_VERIFIED` | Accept doc                        |
| `DOCUMENT_REJECTED` | Reject doc (**reason mandatory**) |
| `LOAN_APPROVED`     | Final approval                    |
| `LOAN_REJECTED`     | Ends flow                         |

**Critical rule:** Documents are NOT “verified” unless lender submits an action.  
**UI checkbox ≠ verified. Action outcome = verified.**

---

### 🏠 SELLER DASHBOARD

**Seller sees:** Offers on their property, inspection/appraisal progress, settlement status.

**Seller actions:**

| Action Type          |
|----------------------|
| `OFFER_ACCEPTED`     |
| `OFFER_REJECTED`     |
| `TITLE_CONFIRMED`    |
| `HANDOVER_COMPLETED` |

Seller **never:** approves loans, verifies buyer docs. **Backend enforces this.**

---

### 🧾 INSPECTOR / LEGAL DASHBOARD

**Inspector sees:** Assigned inspections, uploaded property docs.

**Inspector actions:**

| Action Type               |
|---------------------------|
| `INSPECTION_COMPLETED`    |
| `LEGAL_CLEARANCE_GRANTED` |
| `LEGAL_ISSUE_FOUND`       |

If rejected: **reason mandatory**; session does not progress.

---

### 🧑‍💻 ADMIN / SUPER ADMIN DASHBOARD

**Admin sees:** ALL sessions, ALL actions, ALL rejections + reasons.

**Admin actions:**

| Action Type           |
|-----------------------|
| `OVERRIDE_APPROVAL`   |
| `ESCALATION_RESOLVED` |
| `SESSION_CLOSED`      |

Admins do **NOT** edit DB manually. They act through actions like everyone else.

---

## 4️⃣ Stage progression (already coded – just rely on it)

Stages advance **ONLY** when backend rules are satisfied.

Example: All required docs verified → move to next stage; all actions completed → SETTLEMENT.

**Frontend never sets stage.**

---

## 5️⃣ Frontend wiring pattern (copy for every role)

Each dashboard must do:

```javascript
useEffect(() => {
  if (!intentId) return;

  const es = subscribeToSessionEvents(intentId, (event) => {
    switch (event.type) {
      case "action_created":
        updateActions(event.payload.actions);
        break;
      case "action_outcome_updated":
        mergeAction(event.payload);
        break;
      case "stage_changed":
        setStage(event.payload.stage);
        break;
    }
  });

  return () => es.close();
}, [intentId]);
```

**This is what makes real-time connectivity.**

---

## 6️⃣ Order you should implement (important)

Do **NOT** try all roles together.

**Correct order:**

1. **Agent dashboard** (accept/reject buyer)
2. **Lender dashboard** (doc verify/reject)
3. **Seller dashboard** (offer accept)
4. **Inspector dashboard**
5. **Admin dashboard**

Each role you complete = system becomes more “alive”.

---

## 7️⃣ Final truth (very important)

You are **not** building dashboards.

You are building: **A real-time, action-driven, multi-role transaction engine.**

Buyer already proves this works.

Now:

- Make every role **speak only via actions**
- Make every role **listen via SSE**

Once you do that → **connectivity is automatic.**

---

## Next (optional)

- **ActionType enums** – canonical list for backend + frontend
- **Sample DB rows per step** – for testing and demos
- **One complete walkthrough** – Agent → Lender → Buyer with exact API calls

See also: [REAL_TIME_IMPLEMENTATION_GUIDE.md](./REAL_TIME_IMPLEMENTATION_GUIDE.md), [FLOW_12_STEPS_AUTHORITATIVE.md](./FLOW_12_STEPS_AUTHORITATIVE.md).
