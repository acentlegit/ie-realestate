# Platform Design: One Flow, Role-Filtered Dashboards

**Authoritative references:**
- **Status & next steps (what’s done vs missing, one-line truth):** [STATUS_AND_NEXT_STEPS.md](./STATUS_AND_NEXT_STEPS.md)
- **Step-by-step (who performs/views/blocks/notified):** [FLOW_12_STEPS_AUTHORITATIVE.md](./FLOW_12_STEPS_AUTHORITATIVE.md)
- **Quick matrix (✅/👀/❌ per role):** [ROLE_STEP_MATRIX.md](./ROLE_STEP_MATRIX.md)
- **Real-time implementation (actions, events, no UI state):** [REAL_TIME_IMPLEMENTATION_GUIDE.md](./REAL_TIME_IMPLEMENTATION_GUIDE.md)

## Core principle (the key)

There is **ONE** real 12-step business flow.  
**Not** every role sees or acts on all 12 steps.

- **Dashboards are role-specific views of the SAME underlying flow**, not copies of the flow.
- The flow **connects** all dashboards.
- Each dashboard shows only:
  - the steps that role is **responsible for**
  - the steps that role **needs visibility into**
- Steps irrelevant to a role are **hidden or read-only**.

---

## How connectivity really works

- Buyer, Agent, Seller, Lender, Admin are all connected to the **same Session**.
- Each step:
  - creates **actions**
  - produces **evidence**
  - changes **session stage**
- Those changes are:
  - **persisted** in the backend
  - **broadcast** via session events (SSE)
  - **reflected live** in all dashboards that care about that step.

**Connectivity ≠ same UI.**  
**Connectivity = same session + same events + role-filtered responsibilities.**

---

## Role-by-role: what steps belong where

### 1. Buyer dashboard (primary driver)

Buyer initiates and confirms many steps; does not manage everything.

| Step | Buyer sees | Kind |
|------|------------|------|
| 1. Agent Consult | ✅ | Act |
| 2. Mortgage Consult (pre-approval) | ✅ | Act |
| 3. Property Search | ✅ read + interact | Act |
| 4. Offer | ✅ confirm/approve | Act |
| 5. Finalize Agreement | ✅ sign/confirm | Act |
| 6. Mortgage Processing | 👀 status only | View |
| 7. Inspection | 👀 status + uploads if needed | View |
| 8. Insurance | ✅ confirm choice | Act |
| 9. Appraisal | 👀 status only | View |
| 10. Title | 👀 status only | View |
| 11. Settlement | ✅ confirm completion | Act |
| 12. Move | 👀 optional services | View |

**Buyer actions:** Select agent, confirm decisions, upload documents, approve offers, accept schedules.  
**Buyer is decision-heavy, not execution-heavy.**

---

### 2. Seller dashboard (deal-side view)

Seller does **not** see buyer mortgage internals.

| Step | Seller sees | Kind |
|------|------------|------|
| 3. Property Search | listing visibility | View |
| 4. Offer | ✅ review, accept/reject | Act |
| 5. Finalize Agreement | ✅ sign | Act |
| 7. Inspection | ✅ coordinate access | Act |
| 9. Appraisal | 👀 view outcome | View |
| 10. Title | ✅ ownership verification | Act |
| 11. Settlement | ✅ handover | Act |
| 12. Move | ✅ vacate / close listing | Act |

**Seller actions:** Accept/reject offers, upload title documents, coordinate inspection, confirm settlement.  
**Seller never sees:** Buyer mortgage details, insurance selection, internal lender communication.

---

### 3. Agent dashboard (workflow manager)

Agent is the **orchestrator**. Dashboard is **step-centric**, not intent-centric.

| Step | Agent sees | Kind |
|------|------------|------|
| 1. Agent Consult | ✅ | Act |
| 3. Property Search | ✅ | Act |
| 4. Offer | ✅ | Act |
| 5. Finalize Agreement | ✅ | Act |
| 7. Inspection | ✅ | Act |
| 9. Appraisal | ✅ | Act |
| 10. Title | ✅ coordination | Act |
| 11. Settlement | ✅ coordination | Act |

**Agent does NOT manage:** Buyer mortgage approval, insurance purchase, lender internal steps.

**Agent actions:** Accept/reject buyer requests, schedule visits, coordinate inspections, track pending tasks, close steps when done.  
**Agent dashboard answers:** *"Which client is stuck at which step?"*

---

### 4. Lender / bank dashboard (isolated but connected)

Lender only cares about **financing-related** steps.

| Step | Lender sees | Kind |
|------|------------|------|
| 2. Mortgage Consult | ✅ | Act |
| 6. Mortgage Processing | ✅ | Act |
| 9. Appraisal | 👀 appraisal result only | View |
| 11. Settlement | 👀 confirmation only | View |

**Lender actions:** Pre-approve, request documents, approve/reject loan, upload approval evidence.  
**Lender never sees:** Seller details, property negotiation chat, insurance provider choice.

---

### 5. Admin / Super Admin dashboard (oversight layer)

Admin does **not** participate in steps. Sees **all** sessions, steps, roles, delays, failures.

**Admin dashboard answers:** *"Where is the system breaking?"*

**Admin actions:** Resolve conflicts, reassign agents, override stuck stages, audit actions & evidence.

---

## How the flow connects dashboards (connectivity)

- **Buyer accepts an agent**  
  → Session event: `agent_accepted`  
  → Buyer dashboard updates  
  → Agent dashboard shows new client  

- **Agent schedules inspection**  
  → Action created  
  → Seller dashboard gets inspection task  
  → Buyer sees “inspection scheduled”  

- **Lender approves loan**  
  → Action outcome updated  
  → Buyer dashboard moves forward  
  → Agent sees “financing cleared”  
  → Seller sees “financially approved”  

**Same event; different dashboards react according to role.**

---

## What NOT to do

- ❌ Do **not** copy the same 12-step UI into every dashboard.
- ❌ Do **not** force every role to “complete” every step.
- ❌ Do **not** let the frontend control step transitions.
- ❌ Do **not** create separate flows per role.

---

## Correct mental model

- **One** session  
- **One** 12-step business flow  
- **Many** role-specific views  
- **Actions** drive progress  
- **Events** keep everyone in sync  

---

## Implementation alignment

- **Session + stage:** Backend session/events and stage engine define the single flow and transitions.
- **Actions + evidence:** Actions and evidence are created per step and stored in the backend.
- **Events (SSE):** Session events broadcast changes; frontends subscribe and render by role.
- **Role filtering:** Backend (e.g. role_validator / OPA) and frontend route/component logic enforce what each role sees and can do.

This document is the source of truth for “one flow, role-filtered dashboards, connectivity via same session and events.”
