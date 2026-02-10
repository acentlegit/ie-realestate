# How to Test RSRM Role Matrix & Role-Based Behavior

This guide covers testing the **role matrix** (RSRM), **login redirect**, **dashboard per role**, and **sidebar visibility** in the Real Estate Intent AI Platform.

---

## 1. Run the frontend

```bash
cd "/Users/bhanukiran/Downloads/ACENTLE/UiP/URIP/Updated Code/RealEstate Intent AI Platform/intent-frontend-full-working"
npm install   # if needed
npm run dev
```

Open **http://localhost:5173** (or the URL Vite prints).

---

## 2. Option A – Test with **mock auth** (no Keycloak)

Use this when Keycloak is not running. The app will use mock auth and read the role from `localStorage`.

### 2.1 Enable mock auth

**Option 1 – Environment (recommended)**  
Create or edit `.env` in the project root:

```env
VITE_USE_MOCK_AUTH=true
```

Restart `npm run dev` after changing `.env`.

**Option 2 – Browser**  
Before or after first load, in DevTools Console (F12):

```js
localStorage.setItem('useMockAuth', 'true');
location.reload();
```

### 2.2 Set the role you want to test

In the browser console (F12 → Console), run **one** of:

```js
// Test as BUYER (default) → should land on /intent
localStorage.setItem('mockRole', 'buyer');
location.reload();
```

```js
// Test as SELLER or PROPERTY_OWNER → should land on /dashboard (SellerDashboard)
localStorage.setItem('mockRole', 'seller');
location.reload();
```

```js
localStorage.setItem('mockRole', 'property_owner');
location.reload();
```

```js
// Test as AGENT → should land on /dashboard (AgentDashboard)
localStorage.setItem('mockRole', 'agent');
location.reload();
```

```js
// Test as ADMIN or SUPERUSER → should land on /dashboard (AdminDashboard)
localStorage.setItem('mockRole', 'admin');
location.reload();
```

```js
localStorage.setItem('mockRole', 'superuser');
location.reload();
```

### 2.3 What to check (mock auth)

| Role            | After reload you should see     | Sidebar should show                          |
|----------------|----------------------------------|----------------------------------------------|
| `buyer`        | **Intent** page (sessions/content)| Dashboard, Intent, My History, My Evidence   |
| `seller`       | **Dashboard** (Seller UI)        | Dashboard, Intent, My Properties, History, Evidence |
| `property_owner` | **Dashboard** (Seller UI)      | Same as seller                               |
| `agent`        | **Dashboard** (Agent UI)         | Dashboard, Intent, Assigned Intents, Actions, History, Evidence |
| `admin`        | **Dashboard** (Admin UI)         | Dashboard, Intent, All Intents, Compliance, Policies, Evidence, System |
| `superuser`    | **Dashboard** (Admin UI)         | Same as admin                                |

Bottom of sidebar: **Role: BUYER** (or SELLER, AGENT, etc.).

---

## 3. Option B – Test with **Keycloak** (real auth)

Use this when Keycloak is running (e.g. EC2 or local Docker).

### 3.1 Turn off mock auth

- Remove or set to false: `VITE_USE_MOCK_AUTH=false` in `.env`, and/or  
- In console: `localStorage.removeItem('useMockAuth'); localStorage.removeItem('mockRole');` then reload.

### 3.2 Create users and assign realm roles

In **Keycloak Admin** → your realm (e.g. `intent-platform`) → **Users** → create users, then **Role mapping** → **Realm roles** → assign:

- `buyer`
- `seller`
- `property_owner`
- `agent`
- `admin`
- `superuser`

(One role per user for clear testing, or multiple if you need to test priority: superuser > admin > agent > seller > buyer.)

### 3.3 Log in as each user

1. Log out if already logged in.
2. Open the app; you’ll be sent to Keycloak login.
3. Log in as e.g. the user that has **seller**.
4. You should land on **Dashboard** with Seller dashboard and sidebar as in the table above.

Repeat for **buyer** (should land on **Intent**), **agent**, **admin**, **superuser**, **property_owner**.

---

## 4. Quick checklist (all roles)

- [ ] **buyer** → redirect to `/intent`; sidebar: Dashboard, Intent, My History, My Evidence.
- [ ] **seller** → redirect to `/dashboard`; SellerDashboard (Property Overview, Buyer Activity, Required Actions, Evidence); sidebar: Dashboard, Intent, My Properties, History, Evidence.
- [ ] **property_owner** → same as seller (SellerDashboard + same sidebar).
- [ ] **agent** → redirect to `/dashboard`; AgentDashboard; sidebar: Dashboard, Intent, Assigned Intents, Actions, History, Evidence.
- [ ] **admin** → redirect to `/dashboard`; AdminDashboard; sidebar: Dashboard, Intent, All Intents, Compliance, Policies, Evidence, System.
- [ ] **superuser** → same as admin.

---

## 5. Test RSRM helpers in the console (optional)

With the app open and mock auth + a role set (e.g. `seller`):

```js
// In browser console (you may need to expose these or run from a component)
// Example: check what the current role can view
const role = localStorage.getItem('mockRole') || 'buyer';
// Then in app code, canView(role, 'own_listed_properties') should be true for seller.
```

To test **canView** / **canDo** from the UI, use a screen that already uses them (e.g. SellerDashboard “List / update property” is only shown for seller); or add a temporary dev panel that calls `getCurrentRoleConfig()` from `roleUtils.js` and displays `canView` / `canDo` for the current role.

---

## 6. Troubleshooting

- **Always lands on Intent (or always Dashboard)**  
  - Mock: confirm `mockRole` is set and you’re using mock auth (`useMockAuth` or `VITE_USE_MOCK_AUTH`).  
  - Keycloak: confirm the user has the expected realm role and you’re not still in mock mode.

- **Sidebar doesn’t match role**  
  - Hard refresh (Ctrl+Shift+R / Cmd+Shift+R) after changing `mockRole` or switching user.  
  - Check bottom of sidebar: “Role: …” should match the role you’re testing.

- **“Unauthorized - No dashboard available for role: none”**  
  - Mock: set `mockRole` to one of: buyer, seller, property_owner, agent, admin, superuser.  
  - Keycloak: assign at least one of these realm roles to the user.

- **Keycloak errors (CORS, 401, etc.)**  
  - Use **Option A (mock auth)** for local role-matrix testing; fix Keycloak URL/realm/client and CORS separately for full E2E.

---

## 7. Reference

- Role matrix source: **`src/roleMatrix/roleMatrix.js`**
- Human-readable spec: **`docs/RSRM_12_STEP_FLOW_AND_ROLE_MATRIX.md`**
- Redirect logic: **`src/routes/App.jsx`** (`AuthRedirect`, `IntentRoute`)
- Dashboard per role: **`src/routes/RoleRouter.jsx`**
- Sidebar visibility: **`src/layout/Sidebar.jsx`** uses **`canSeeNav(role, navKey)`** from role matrix.
