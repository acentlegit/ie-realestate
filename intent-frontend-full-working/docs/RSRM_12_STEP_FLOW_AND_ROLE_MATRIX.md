# Real Estate Intent AI Platform – 12-Step Flow & Role Matrix

Single-page reference: **Long & Foster**–style flow + **Role Matrix (UAM)** for implementation.  
Integrated from RSRM; used by `src/roleMatrix/roleMatrix.js` for permissions and visibility.

---

## 12-Step Home Buying Process (Flow Diagram)

| Phase | Step | Name | Description |
|-------|------|------|-------------|
| **PREPARE** | 1 | Agent Consult | Agent is primary contact: understand needs, guide process, search, find, purchase. |
| | 2 | Mortgage Consult | Lender assesses finances, credit check, pre-approval; buyer knows affordability. |
| **SEARCH & NEGOTIATE** | 3 | Property Search | Agent finds properties, negotiates on buyer’s behalf, prepares for offer. |
| | 4 | Offer | Competitive offer from market/comps/budget; terms discussed. |
| | 5 | Finalize Agreement | Negotiations with seller/agent → purchase agreement (terms & conditions). |
| **DUE DILIGENCE** | 6 | Mortgage Processing | Lender: costs to close, financing; appraisal ordered; loan processed. |
| | 7 | Inspection | Home inspection; two reports (buyer guidance + maintenance after move-in). |
| | 8 | Homeowners Insurance | Insurance agent secures coverage for home and assets. |
| | 9 | Get Appraisal | Independent value opinion; lender hires appraiser if mortgage. |
| | 10 | Title | Settlement company: ownership history, title insurance, prorations, coordination. |
| **SETTLE** | 11 | Settlement | Sign documents, receive keys – “when they get the keys.” |
| **MOVE** | 12 | Move | Moving company: old house / rented property → new home. |

**Evidence:** Each step has evidence documents, action items, communication, chat, and sessions.

**Services (by area):** Real Estate · Mortgage · Home Inspection · Title · Insurance · Moving · Property Management · Vacation Rentals · Relocation.

---

## Role Matrix (Single-Page Model)

All roles use the **same UI layout**. Visibility, actions, and permissions change by role.  
See `src/roleMatrix/roleMatrix.js` for programmatic `canView`, `canDo`, `canSeeNav`.

---

### 1. Buyer *(implemented)*

- **Purpose:** Purchase property.
- **Can View:** Own intents, recommendations, compliance status, agent/lender assigned, action timeline, uploaded docs (own).
- **Can Do:** Start intent, schedule visit, chat with agent, upload documents, accept/reject recommendations.
- **Cannot:** See seller/buyer financial details, other buyers’ data, admin controls.

---

### 2. Seller / Property Owner *(implemented – dashboard + routing)*

- **Purpose:** Sell or list property.
- **Can View:** Own listed properties, buyer requests for their property, agent handling their listing, offer details, compliance status related to their property, uploaded property documents, inspection / appraisal updates.
- **Can Do:** List / update property, upload legal documents (Title, EC, RERA), accept / reject offers, chat with agent & buyer, approve inspection / visit schedules, close deal after settlement.
- **Cannot:** See buyer financial details, access bank or loan info, modify platform workflows, view other sellers’ properties.

---

### 3. Agent

- **Purpose:** Facilitate buyer–seller interaction.
- **Can View:** Assigned buyer requests, buyer intent, property details, limited documents, compliance & risk summaries, action timeline.
- **Can Do:** Accept/Reject buyer requests (reject → mandatory reason), chat with buyer & seller, propose schedules (calls, site visits), update action status, add notes/summaries, close requests with resolution.
- **Cannot:** Accept same request as another agent, modify compliance/risk engines, platform-wide analytics, admin controls.

---

### 4. Bank / Lender

- **Purpose:** Loan & financial approval.
- **Can View:** Assigned buyer loan requests, property & buyer summary, uploaded financial docs, inspection & appraisal status.
- **Can Do:** Accept/Reject loan request, pre-approval, request additional documents, update loan status, upload appraisal report, confirm loan approval/rejection.
- **Cannot:** View seller private chats, modify property details, admin dashboards.

---

### 5. Admin (Organization Admin)

- **Purpose:** Manage a company (Brokerage / Bank / Builder).
- **Can View:** All users under their org, all intents & sessions (org-scoped), agent performance, action timelines, evidence logs.
- **Can Do:** Create users (buyers, agents, sellers), assign roles, monitor SLA & response times, view rejection reasons, suspend users, export reports.
- **Cannot:** Modify system-level rules, access other organizations.

---

### 6. Super Admin (Platform Owner)

- **Purpose:** Full system control.
- **Can View:** All organizations, all users, all intents/actions/evidence, system health & logs, compliance & audit trails.
- **Can Do:** Create/manage organizations, assign admin roles, configure engines, define workflows, override decisions, full audit & compliance access.
- **Cannot:** Nothing (highest privilege).

---

## Implementation Mapping (Intent Platform)

| Role | Login redirect | Main screen | Keycloak realm role |
|------|----------------|------------|---------------------|
| Buyer | `/intent` | Intent (sessions, content, journey) | `buyer` |
| Seller / Property owner | `/dashboard` | SellerDashboard | `seller`, `property_owner` |
| Agent | `/dashboard` | AgentDashboard | `agent` |
| Admin | `/dashboard` | AdminDashboard | `admin` |
| Super Admin | `/dashboard` | AdminDashboard | `superuser` |

**Evidence flow:** See RealEstate_Intent_Compliance_Evidence_Flow (RSRM) and backend evidence/S3 storage per property.

**Company / org:** Login validation = company code + username + password (org-scoped access). Super admin creates organizations; org admin creates users and roles under that org.
