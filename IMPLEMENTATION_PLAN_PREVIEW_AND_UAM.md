# Implementation Plan: Preview + User Access Management (UAM)

Based on the meeting transcription and the reference codebase **realestate-fullstack** (`/Users/bhanukiran/Downloads/ACENTLE/UiP/realestate-fullstack`).

---

## 1. Preview (Done)

**Requirement (from meeting):**  
“Wherever refresh you see, add a **Preview** button. Preview will bring everything they have – summary of that intent, particular intent, in that session (latest session, latest data from chats, latest data from decisions, all in one screen).”

**Implemented:**
- **Preview** button added next to **Refresh** in the top bar of `LivingSpaceLayout.jsx`.
- Clicking **Preview** opens a modal that shows in one screen:
  - **Intent** – type, text, location, budget, confidence
  - **Compliance** – decision and reason
  - **Decisions** – each decision with selected option
  - **Actions** – list of actions (up to 10)
  - **Knowledge / RAG** – RAG summary (if available)
  - **Explainability** – explainability summary (if available)
- If there is no active session, the modal shows: “No active session. Run an intent search, then open Preview again to see the summary here.”

---

## 2. User Access Management (UAM) – Integration with realestate-fullstack

**Requirement (from meeting):**
- First page when users **login** = **Dashboard** (not the intent flow).
- **Role-based dashboards:**
  - **Organization dashboard:** list of users, list of agents, list of properties sold, business view.
  - **Agent dashboard:** how many customers, how many properties sold in a year (you already have `AgentDashboard.jsx` – combine with this flow).
  - **Buyer dashboard:** buyer-specific view.
  - **Seller dashboard:** seller-specific view.
  - **Property owner dashboard:** property-owner view.
- **Roles:** buyer, seller, property owner, broker (5–6 roles; realestate-fullstack has: buyer, seller, broker, title_company, insurance, property_management, admin).
- **Integrate** user access management screens from realestate-fullstack (login, dashboards, admin, org setup).
- **Keycloak:** implement so users don’t see the difference (optional; you already have mock auth and Keycloak wiring).

**Reference codebase:**  
`realestate-fullstack` – UI screens and user access management for buyer/seller/broker, insurance, etc.

### 2.1 What realestate-fullstack provides

| Item | Path | Notes |
|------|------|--------|
| **Roles** | `frontend/src/auth/types.ts` | `UserRole`: buyer, seller, broker, title_company, insurance, property_management, admin |
| **Login** | `frontend/src/pages/Login.tsx` | Login page |
| **Dashboard** | `frontend/src/pages/Dashboard.tsx` | Placeholder; “Role-based dashboard widgets go here” |
| **Menu (role-based)** | `frontend/src/menu/menuConfig.ts` | Sidebar menu per role (Dashboard, Properties, Transactions, Documents, Messages, Payments, Maintenance, Admin, Settings) |
| **Layout** | `frontend/src/layout/AppLayout.tsx`, `Sidebar.tsx`, `Topbar.tsx` | App shell with sidebar + topbar |
| **Auth** | `frontend/src/auth/AuthContext.tsx`, `RequireAuth.tsx` | Auth context and route guard |
| **Routes** | `frontend/src/app/routes.tsx` | React Router: `/login`, `/`, `/documents`, `/properties/*`, `/transactions/*`, `/admin/*`, etc. |
| **Backend** | `backend/` | Node + Prisma, PostgreSQL; auth routes, admin routes, JWT, RBAC middleware |
| **Schema** | `backend/prisma/schema.prisma` | Organization, User, Membership, Permission, UserProfile, etc. |

### 2.2 Suggested integration steps

1. **Login-first flow**
   - Make the **first route** after app load: **Login** (or dashboard if already logged in).
   - After login, redirect to **Dashboard** (role-based).
   - From Dashboard (or a clear “Start intent” / “New search” entry point), navigate to the **existing intent flow** (LivingSpaceLayout / Intent screen).

2. **Reuse from realestate-fullstack**
   - **Auth:** Either adopt realestate-fullstack’s AuthContext + RequireAuth + backend auth, or keep your Keycloak/mock auth and map roles to the same `UserRole` set (buyer, seller, broker, title_company, insurance, property_management, admin).
   - **Layout:** Use realestate-fullstack’s `AppLayout` + `Sidebar` + `Topbar` as the shell; render **Dashboard** on `/` and the **intent flow** on a route like `/intent` or `/search`.
   - **Menu:** Use `menuConfig.ts` (or a copy) so sidebar shows Dashboard, Properties, Transactions, etc., plus an entry like “Intent / Search” that goes to the current intent UI.
   - **Dashboard:** Replace the placeholder `Dashboard.tsx` with role-specific content:
     - **Admin:** org users, agents, properties sold, business view.
     - **Agent:** customers count, properties sold in a year (can reuse/embed your existing `AgentDashboard.jsx`).
     - **Buyer:** buyer-specific summary (e.g. saved searches, recent intents).
     - **Seller / Broker / etc.:** similar role-specific widgets.

3. **Backend**
   - Option A: Run realestate-fullstack backend (Node + Prisma) for auth and user/org APIs; keep intent backend (FastAPI) for engines.
   - Option B: Implement the same auth/org/user APIs in your FastAPI backend and use one backend.

4. **Keycloak**
   - If you use Keycloak: keep your existing Keycloak integration; ensure tokens contain roles that map to realestate-fullstack’s `UserRole` so the same menu and dashboards work.

---

## 3. Internationalization (i18n)

**Requirement (from meeting):**  
“Even if it works for not only for India, it should work for US, everywhere.”  
You already have **country code** (e.g. RAG/backend). Add i18n for UI (e.g. react-i18next) and use country/locale for labels and formats (currency, date, etc.).

---

## 4. Checklist (from meeting)

- [x] **Preview** – “Wherever refresh, add Preview” → **Done** (button + modal in LivingSpaceLayout).
- [ ] **Login first** – First page = login, then dashboard.
- [ ] **Dashboard by role** – Org, Agent, Buyer, Seller, Property owner, Broker (use realestate-fullstack roles + menu).
- [ ] **Intent flow after login** – Dashboard (and sidebar) show “Intent / Search” (or similar) that opens current intent UI.
- [ ] **Combine Agent dashboard** – Integrate existing `AgentDashboard.jsx` into the role-based dashboard flow (e.g. under “Agent” role).
- [ ] **Keycloak** – Implement so UX stays the same; optional if you keep mock auth for now.
- [ ] **realestate-fullstack** – Use as reference for login, layout, menu, roles; copy/adapt components into intent-frontend-full-working.
- [ ] **i18n** – Country/locale for India, US, etc.

---

## 5. Where things live

- **Intent platform (current app):**  
  `intent-frontend-full-working/` (Vite + React), `intent-backend-full-working/` (FastAPI).
- **Reference UAM/UI:**  
  `realestate-fullstack/` (React + Vite frontend, Node + Prisma backend).
- **Preview:**  
  `intent-frontend-full-working/src/components/LivingSpaceLayout.jsx` (Preview button + modal).

Use **realestate-fullstack** as the source for login screens, dashboard shell, sidebar/topbar, and role-based menu; then plug the existing intent flow (and Agent dashboard) in as the “processing engine” behind one of the menu entries (e.g. “Intent” or “Search”).
