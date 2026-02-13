# 12-Step Flow → Role Responsibilities (Authoritative)

## One Core Rule (Very Important)

- There is **ONE** shared session (property deal).
- There is **ONE** 12-step flow.
- All dashboards connect to the **same session**.
- Each role:
  - **Acts** only on certain steps
  - **Views** other steps
  - Can **block** / **approve** / **escalate**

**The flow moves forward only when the owning role completes their action.**

---

## Legend (per step)

- **✅** Who **performs** (owns the action)
- **👀** Who **views** (sees status, evidence)
- **⛔** Who can **block** (reject / pause / require reason)
- **🔁** Who is **notified** when something happens

---

## STEP 1 – Agent Consult (Prepare)

**Purpose:** Assign and confirm agent.

| Dashboard | Responsibility |
|-----------|----------------|
| **Agent** | ✅ Accept / Reject buyer request. ⛔ If rejected → must give reason. 🔁 Buyer + Admin notified. |
| **Buyer** | 👀 Sees agent status. ⛔ Cannot proceed if agent rejects. |
| **Admin / SuperAdmin** | 👀 Sees agent decisions. ⛔ Can override or reassign agent. |

➡️ **Flow moves only after Agent ACCEPTS.**

---

## STEP 2 – Mortgage Consult (Prepare)

**Purpose:** Financial eligibility.

| Dashboard | Responsibility |
|-----------|----------------|
| **Lender** | ✅ Review buyer financial intent. ✅ Request documents. ⛔ Reject if ineligible (reason required). |
| **Buyer** | ✅ Upload documents. 👀 Sees lender feedback. |
| **Admin** | 👀 Sees rejection reasons. ⛔ Can flag lender misconduct. |

➡️ **Flow stops if lender rejects.**

---

## STEP 3 – Property Search (Search & Negotiate)

**Purpose:** Property discovery.

| Dashboard | Responsibility |
|-----------|----------------|
| **Agent** | ✅ Add / shortlist properties. 👀 Buyer preferences. |
| **Buyer** | ✅ Approve / reject shortlisted properties. |
| **Seller** | 👀 Their property viewed / shortlisted. |

➡️ **Flow continues when buyer selects property.**

---

## STEP 4 – Offer

**Purpose:** Buyer makes offer.

| Dashboard | Responsibility |
|-----------|----------------|
| **Buyer** | ✅ Submit offer (price, terms). |
| **Seller** | ✅ Accept / Reject / Counter. ⛔ Rejection must include reason. |
| **Agent** | 👀 Coordinates negotiation. |

➡️ **Flow continues only after Seller ACCEPTS.**

---

## STEP 5 – Finalize Agreement

**Purpose:** Legal agreement.

| Dashboard | Responsibility |
|-----------|----------------|
| **Agent** | ✅ Upload agreement draft. 👀 Track signatures. |
| **Buyer & Seller** | ✅ Sign / Accept agreement. |
| **Legal / Inspector** | 👀 Preview documents. |

➡️ **Flow locked after all parties sign.**

---

## STEP 6 – Mortgage Processing (Due Diligence)

**Purpose:** Loan execution.

| Dashboard | Responsibility |
|-----------|----------------|
| **Lender** | ✅ Validate documents. ✅ Approve / Reject loan. ⛔ Reject → mandatory reason + escalation. |
| **Buyer** | 👀 Loan status. ⛔ Cannot move forward if rejected. |
| **Admin** | 👀 Full audit trail. |

➡️ **Flow proceeds only after Loan Approved.**

---

## STEP 7 – Inspection

**Purpose:** Property inspection.

| Dashboard | Responsibility |
|-----------|----------------|
| **Inspector / Legal** | ✅ Schedule inspection. ✅ Upload inspection report. ⛔ Flag issues. |
| **Buyer** | 👀 View report. ⛔ Can pause flow. |
| **Seller** | 👀 Issues raised. |

➡️ **Flow pauses if major issues found.**

---

## STEP 8 – Homeowners Insurance

**Purpose:** Insurance coverage.

| Dashboard | Responsibility |
|-----------|----------------|
| **Buyer** | ✅ Select insurance option. ✅ Upload policy. |
| **Lender** | 👀 Verifies insurance validity. |

➡️ **Flow continues after validation.**

---

## STEP 9 – Appraisal

**Purpose:** Property valuation.

| Dashboard | Responsibility |
|-----------|----------------|
| **Lender** | ✅ Assign appraiser. 👀 Receive appraisal. |
| **Buyer & Seller** | 👀 View appraisal value. |

➡️ **Flow blocks if valuation fails.**

---

## STEP 10 – Title

**Purpose:** Ownership verification.

| Dashboard | Responsibility |
|-----------|----------------|
| **Legal** | ✅ Verify title documents. ⛔ Reject if discrepancies. |
| **Buyer & Lender** | 👀 See title clearance. |
| **Admin** | 👀 Audit legal rejection reasons. |

➡️ **Flow continues only after Title Clear.**

---

## STEP 11 – Settlement

**Purpose:** Final transaction.

| Dashboard | Responsibility |
|-----------|----------------|
| **Agent** | ✅ Coordinate settlement. 👀 Track readiness. |
| **Buyer & Seller** | ✅ Confirm settlement. |
| **Admin** | 👀 Settlement confirmation. |

➡️ **Ownership transfers here.**

---

## STEP 12 – Move

**Purpose:** Completion.

| Dashboard | Responsibility |
|-----------|----------------|
| **Buyer** | 👀 Mark move completed. |
| **Seller** | 👀 Move-out confirmation. |
| **Admin / SuperAdmin** | ✅ Close session. 📦 Archive evidence. |

➡️ **Session ends (CLOSED).**

---

## How Dashboards Are Connected (Key Point)

- **All dashboards:**
  - Subscribe to the **same session**
  - Receive **real-time events** (e.g. SSE)
- When one role **accepts / rejects / uploads**:
  - Others **see updates immediately**
  - Their **allowed actions** change automatically

---

## What This Means Practically

| ❌ Do not | ✅ Do |
|-----------|------|
| Isolated dashboards | One flow |
| Fake or duplicate steps | One session |
| “Buyer-only” (or any single-role) flow logic | Multiple responsible roles |
| | Real-time connectivity |
| | Clear ownership per step |

---

## Related docs

- **Quick matrix (✅/👀/❌ per role):** [ROLE_STEP_MATRIX.md](./ROLE_STEP_MATRIX.md)
- **Design principles:** [PLATFORM_DESIGN_ONE_FLOW.md](./PLATFORM_DESIGN_ONE_FLOW.md)
