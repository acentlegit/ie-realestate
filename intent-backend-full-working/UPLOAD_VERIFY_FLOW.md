# Upload vs Verify – Document Flow

**Buyer-uploaded documents are NEVER self-verified.**  
They go into the same session and are **verified by the owning professional role** (Lender / Inspector / Legal / Admin).

## Mental model

- **Upload** = Buyer (or role) **submits evidence**. It does **not** approve or verify anything.
- **Verify** = Owning professional sets outcome `VERIFIED` or `REJECTED` via action outcome API.

So: **upload ≠ verify**.

---

## Flow when Buyer uploads a document

Example: Buyer uploads **Income Proof**.

### 1. Buyer uploads from Buyer dashboard

- Buyer clicks “Upload Income Proof”.
- Backend:
  - Accepts file (store in S3 when configured).
  - Creates **Evidence** (session, type, `uploaded_by_role: buyer`).
  - Creates **Action** (`DOCUMENT_SUBMITTED`, `evidence_type: INCOME_PROOF`, no outcome).
- **SSE** fires → all dashboards update.

### 2. Who sees it (real-time)

| Dashboard | What they see |
|-----------|----------------|
| Buyer     | “Income proof submitted – pending verification” |
| Agent     | “Buyer submitted income proof” |
| Lender    | “Document awaiting verification” |
| Admin     | “Buyer document uploaded” |

No UI “guesses” – event-driven.

### 3. Who verifies (ownership)

| Document uploaded by Buyer | Who verifies |
|----------------------------|--------------|
| Income proof              | Lender       |
| Bank statements           | Lender       |
| Property ID / Agreement   | Legal / Inspector |
| Identity (KYC)            | Admin / Compliance |
| Address proof             | Admin / Legal    |

- **Buyer never verifies.**
- **Agent never verifies.**
- **Only the owning professional role** verifies.

### 4. Verification via Action Outcome

Example: Lender verifies Income Proof.

**Lender** calls:

```http
POST /v1/action/{actionId}/outcome
Content-Type: application/json

{
  "outcome": "VERIFIED",
  "role": "lender",
  "userId": "lender-123"
}
```

Backend:

- Validates role with `can_verify_document(role, evidence_type)`.
- Updates action outcome.
- Triggers SSE `action_outcome_updated`.

**Or rejection:**

```json
{
  "outcome": "REJECTED",
  "reason": "Payslip older than 3 months",
  "role": "lender",
  "userId": "lender-123"
}
```

### 5. What Buyer sees after verification

Buyer dashboard updates automatically (no refresh, no polling):

- “Income proof verified”, or  
- “Rejected – upload updated document”.

---

## APIs

### Upload (Buyer / any role submits)

```http
POST /v1/document/upload
Content-Type: multipart/form-data

file: <binary>
intentId: <string>
evidenceType: INCOME_PROOF | BANK_STATEMENTS | PROPERTY_ID | IDENTITY | KYC | ADDRESS_PROOF | ...
uploadedByRole: buyer (default)
```

Response: `actionId`, `evidenceId`, `sessionId`, `evidenceType`, message that document is pending verification.

### Verify / Reject (owning professional only)

```http
POST /v1/action/{actionId}/outcome
Content-Type: application/json

{
  "outcome": "VERIFIED" | "REJECTED",
  "role": "lender" | "admin" | "inspector" | "legal",
  "userId": "<id>",
  "reason": "optional for REJECTED"
}
```

403 if role is buyer/agent or not the owner for that `evidence_type`.

---

## Stage progression

- **Upload alone does NOT complete the step.**  
  Document actions are “done” only when outcome is `VERIFIED` or `REJECTED`.
- Stage engine: for actions with `action_type: DOCUMENT_SUBMITTED`, only `VERIFIED` and `REJECTED` count as done.
- When all actions (including document actions) are satisfied, stage can move forward (e.g. to SETTLEMENT).

---

## What NOT to do

- Do **not** send buyer docs to Agent for verification.
- Do **not** auto-verify buyer uploads.
- Do **not** mark step complete on upload.
- Do **not** store “verified = true” in frontend only.

If buyer upload auto-completes steps, the system is invalid.

---

## DB schema (Action)

Actions can have:

- `action_type`: `TASK` | `DOCUMENT_SUBMITTED`
- `evidence_type`: e.g. `INCOME_PROOF`, `BANK_STATEMENTS`, `KYC`

For existing DBs, add columns if missing:

```sql
ALTER TABLE actions ADD COLUMN IF NOT EXISTS action_type VARCHAR(64);
ALTER TABLE actions ADD COLUMN IF NOT EXISTS evidence_type VARCHAR(64);
```

---

## Frontend

- **Buyer**: Call `uploadDocument(intentId, file, evidenceType, 'buyer')`; show “Submitted – pending verification”. Do **not** show a “Verify” button; do **not** set verified in local state.
- **Agent**: Show document actions as “Awaiting verification (Lender/Admin/Inspector)”. Do **not** show Verify/Reject for document actions (agent never verifies).
- **Lender / Admin / Inspector**: For document actions they own, show “Verify” and “Reject” and call `updateActionOutcome(actionId, 'VERIFIED'|'REJECTED', userId, reason, null, role)`.
- **SSE**: Subscribe to `document_submitted` and `action_outcome_updated`; refresh actions list so all dashboards stay in sync.
