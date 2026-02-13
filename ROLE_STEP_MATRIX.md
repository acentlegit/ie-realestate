# Role → Step Involvement Matrix (Authoritative)

**Legend**

- **✅ Own / Act** – role performs actions, drives progress
- **👀 View / Monitor** – role sees status, evidence, updates
- **❌ Not involved**

---

## 1️⃣ Superuser (Super Admin – Platform / Compliance)

**Purpose:** platform governance, compliance oversight. Never part of a deal.

| Step | Involvement |
|------|-------------|
| All 12 steps | 👀 (audit only) |

**Key responsibilities:** Organization onboarding, compliance rule definition, cross-company audit, incident review.

- ❌ No buyer/seller/agent actions  
- ❌ No session ownership  

---

## 2️⃣ Admin (Company Admin)

**Purpose:** company-level operations.

| Step | Involvement |
|------|-------------|
| 1–12 | 👀 (company scope) |

**Key responsibilities:** Manage users & roles, monitor active sessions, system health & integrations, SLA / performance monitoring.

- ❌ Does NOT progress steps  
- ❌ Does NOT negotiate or approve deals  

---

## 3️⃣ Buyer (Default role)

**Purpose:** initiates and completes the journey.

| Step | Involvement |
|------|-------------|
| 1 Agent Consult | 👀 |
| 2 Mortgage Consult | 👀 |
| 3 Property Search | ✅ |
| 4 Offer | ✅ |
| 5 Finalize Agreement | ✅ |
| 6 Mortgage Processing | 👀 |
| 7 Inspection | 👀 |
| 8 Insurance | ✅ |
| 9 Appraisal | 👀 |
| 10 Title | 👀 |
| 11 Settlement | ✅ |
| 12 Move | ✅ |

**Key responsibilities:** Intent creation, offer submission, agreement confirmation, insurance selection, final settlement approval.

---

## 4️⃣ Agent

**Purpose:** orchestrator of the deal.

| Step | Involvement |
|------|-------------|
| 1 Agent Consult | ✅ |
| 2 Mortgage Consult | 👀 |
| 3 Property Search | ✅ |
| 4 Offer | 👀 |
| 5 Finalize Agreement | ✅ |
| 6 Mortgage Processing | 👀 |
| 7 Inspection | ✅ |
| 8 Insurance | 👀 |
| 9 Appraisal | 👀 |
| 10 Title | ✅ |
| 11 Settlement | 👀 |
| 12 Move | 👀 |

**Key responsibilities:** Accept/reject buyers, coordinate search, schedule inspections, coordinate title & settlement, keep deal moving.

---

## 5️⃣ Seller (Property Owner)

**Purpose:** sell property & complete transaction.

| Step | Involvement |
|------|-------------|
| 1 Agent Consult | ❌ |
| 2 Mortgage Consult | ❌ |
| 3 Property Search | 👀 |
| 4 Offer | ✅ |
| 5 Finalize Agreement | ✅ |
| 6 Mortgage Processing | 👀 |
| 7 Inspection | 👀 |
| 8 Insurance | ❌ |
| 9 Appraisal | 👀 |
| 10 Title | 👀 |
| 11 Settlement | ✅ |
| 12 Move | 👀 (move-out) |

**Key responsibilities:** Accept/reject offers, sign agreements, provide documents, complete settlement.

---

## 6️⃣ Lender

**Purpose:** finance validation & approval.

| Step | Involvement |
|------|-------------|
| 1 Agent Consult | ❌ |
| 2 Mortgage Consult | ✅ |
| 3 Property Search | ❌ |
| 4 Offer | ❌ |
| 5 Finalize Agreement | 👀 |
| 6 Mortgage Processing | ✅ |
| 7 Inspection | 👀 |
| 8 Insurance | 👀 |
| 9 Appraisal | ✅ |
| 10 Title | 👀 |
| 11 Settlement | ✅ |
| 12 Move | ❌ |

**Key responsibilities:** Pre-approval, loan processing, appraisal validation, funds release.

---

## 7️⃣ Inspector / Legal

**Purpose:** due diligence & risk validation.

| Step | Involvement |
|------|-------------|
| 1–6 | ❌ |
| 7 Inspection | ✅ |
| 8 Insurance | 👀 |
| 9 Appraisal | 👀 |
| 10 Title | ✅ |
| 11 Settlement | 👀 |
| 12 Move | ❌ |

**Key responsibilities:** Inspection reports, legal/title verification, evidence uploads.

---

## Core platform rule

**Steps exist in the session, not in dashboards.**

- Dashboards show only **relevant** steps (per this matrix).
- Steps advance only via **actions + stage engine**.
- All dashboards stay synced via **session events (SSE)**.

This is why:

- Buyer dashboard ≠ Agent dashboard ≠ Seller dashboard  
- But all are connected to the **same session**.

---

## One-line platform truth

> **The platform runs a single shared 12-step session, while each role sees and acts only on the steps they own, with real-time synchronization across dashboards via session events.**

Use this everywhere (docs, onboarding, API contracts).

---

**Full step-by-step (who performs, views, blocks, notified):** [FLOW_12_STEPS_AUTHORITATIVE.md](./FLOW_12_STEPS_AUTHORITATIVE.md)
