# How to Test the Agent Dashboard

This guide explains how to see and test the **Agent** role UI (Sessions, View, Your Agent Journey).

---

## 1. Run the frontend

```bash
cd "intent-frontend-full-working"   # or your project path
npm install   # if needed
npm run dev
```

Open **http://localhost:3000** (or the URL Vite prints, e.g. http://localhost:5173).

---

## 2. Log in as Agent

You can use **mock auth** (no Keycloak) or **Keycloak** (real auth).

### Option A – Mock auth (no Keycloak)

1. **Enable mock auth**  
   In browser DevTools → Console (F12), run:
   ```js
   localStorage.setItem('useMockAuth', 'true');
   location.reload();
   ```
   Or add `VITE_USE_MOCK_AUTH=true` to `.env` and restart `npm run dev`.

2. **Set role to agent**  
   In the console:
   ```js
   localStorage.setItem('mockRole', 'agent');
   location.reload();
   ```

3. After reload you should land on **/dashboard** and see the **Agent dashboard** (Sessions, View, Your Agent Journey).

### Option B – Keycloak (real auth)

1. **Turn off mock auth**  
   Remove `useMockAuth` from localStorage and ensure `VITE_USE_MOCK_AUTH` is not set (or false).

2. **Assign agent role in Keycloak**  
   In your Keycloak realm (e.g. `intent-platform`):
   - Go to **Users** → select a user → **Role mapping**.
   - Assign the **agent** realm role.

3. Log in with that user. You should be redirected to **/dashboard** and see the Agent dashboard.

---

## 3. What you see on the Agent dashboard

| Area | Content |
|------|--------|
| **Header** | Refresh, Preview, Status, Logout |
| **Sessions** (left) | **Handles**: In Handles, Buyer Handles, Property handles. **History** (previous requests). |
| **View** (middle) | When you click a handler: **Buyer handles & Property handles** for that request, plus **Chat**, **Call**, **Video call**. Below: list of requests for the selected handle type or History. |
| **Your Agent Journey** (right) | Accept/Reject, Buyer details, Property details, Actions, Session History (collapsible). |

---

## 4. Wire to real data (not demo)

To use **real requests** instead of the test-buyer demo:

1. **Start the agent-request backend** (same repo):
   ```bash
   cd agent-request-service
   npm install
   npm start
   ```
   It runs on **port 8000**; the frontend proxy forwards `/v1` there.

2. **Create a request as buyer**  
   Log in as **buyer** → go to **Intent** → complete flow and **select an agent** where offered. That creates a request via `POST /v1/agent-requests`.

3. **Open Agent dashboard**  
   Log in as **agent** → **/dashboard**. The new request appears under **Buyer Handles** (or In Handles). Accept/Reject/Close call the real API; the "Test buyer" demo banner disappears when the API returns data.

See **docs/AGENT_REQUEST_API_SETUP.md** for full wiring and API details.

---

## 5. Testing without the agent-request backend

If nothing is running on port 8000, the dashboard shows **demo (test buyer) requests** so you can still test layout, Sessions, View, Chat/Call/Video call, and Your Agent Journey. Accept/Reject/Close on demo show a message that the backend is not running.

---

## 6. Quick checklist

1. Run `npm run dev` and open the app.
2. Use mock auth + `localStorage.setItem('mockRole', 'agent'); location.reload();` (or log in with a Keycloak user that has the **agent** role).
3. Confirm you land on **/dashboard** and see **Sessions** (left), **View** (middle), **Your Agent Journey** (right).
4. Click **In Handles**, **Buyer Handles**, **Property handles**, and **History** and confirm the list in the middle updates (or shows “No items” if the API is down or returns empty).
5. (Optional) Start `agent-request-service` on port 8000 and create a request as buyer to test with real data (no demo).
