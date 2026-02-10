# Why Keycloak Doesn’t Work on Localhost (and How to Fix It)

When you run the app at **http://localhost:5173**, Keycloak can fail for a few common reasons. Here’s what’s going on and how to fix it.

---

## 1. Your app is pointing at EC2 Keycloak

Your `.env` has:

```env
VITE_KEYCLOAK_URL=https://44.199.236.31:8443
```

So the **frontend on localhost** is talking to **Keycloak on EC2**, not to a Keycloak on your machine. That only works if EC2 Keycloak is set up to accept requests from localhost.

---

## 2. Why it fails from localhost

- **Invalid redirect URI**  
  After login, Keycloak redirects back to your app. The app sends something like `http://localhost:5173/`.  
  If the **intent-frontend** client on EC2 does **not** have `http://localhost:5173/*` in **Valid Redirect URIs**, Keycloak returns **400 Bad Request – Invalid redirect uri** and login fails.

- **CORS / Web Origins**  
  The browser sends requests from `http://localhost:5173` to `https://44.199.236.31:8443`.  
  If **Web Origins** for **intent-frontend** on EC2 do **not** include `http://localhost:5173`, the browser can block the response and you get errors or fallback to mock auth.

- **Init failure → mock auth**  
  If Keycloak init fails for any reason (network, CORS, redirect, etc.), the app **catches the error and turns on mock auth**. So “Keycloak not working” often looks like: you never see Keycloak login and the app just works with a default role.

So: **Keycloak “not working” on localhost usually means either EC2 Keycloak isn’t allowed to redirect/origin localhost, or you’re not running Keycloak locally and haven’t allowed localhost on EC2.**

---

## 3. Fix A – Use Keycloak on EC2 from localhost (recommended if EC2 is already set up)

Keep using **EC2 Keycloak** from your local app. You must tell Keycloak that `http://localhost:5173` is a valid caller.

1. Open **Keycloak Admin** on EC2:  
   `https://44.199.236.31:8443/admin`  
   (or the URL you use for admin).

2. Select realm **intent-platform** → **Clients** → **intent-frontend**.

3. **Settings** tab:
   - **Valid Redirect URIs**  
     Add the port your app actually uses (check the browser address bar):
     - If app is on **port 5173** (Vite default): `http://localhost:5173/*` and `http://localhost:5173`
     - If app is on **port 3000**: `http://localhost:3000/*` and `http://localhost:3000`  
     Keep existing URIs (e.g. EC2 app URL).
   - **Web Origins**  
     Add the same origin (no path): `http://localhost:5173` or `http://localhost:3000` to match your app.  
     (Or `+` for development to allow all – use only in dev.)

4. **Save**.

5. Restart your frontend (or hard refresh):

   ```bash
   npm run dev
   ```

6. Open **http://localhost:5173**.  
   You should be redirected to EC2 Keycloak login and then back to localhost after login.

If it still fails, check the browser **Network** tab and **Console** for 400 (redirect URI) or CORS errors.

---

## 4. Fix B – Run Keycloak on localhost (no EC2 needed for auth)

Use a **local** Keycloak so the app and Keycloak are both on localhost.

### 4.1 Start Keycloak locally

From the project root:

```bash
./START_KEYCLOAK.sh
```

Or with Docker:

```bash
docker run -d --name intent-keycloak -p 8080:8080 \
  -e KEYCLOAK_ADMIN=admin \
  -e KEYCLOAK_ADMIN_PASSWORD=admin \
  quay.io/keycloak/keycloak:24.0 start-dev
```

Wait until Keycloak is up (e.g. open http://localhost:8080).

### 4.2 Point the app at local Keycloak (local dev only)

Create or edit **`.env`** in the project root so that **for local dev** the app uses local Keycloak:

```env
# Local dev: use Keycloak on your machine (comment out or override EC2 URL)
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=intent-platform
VITE_KEYCLOAK_CLIENT_ID=intent-frontend

# Optional: turn off mock auth so Keycloak is used
# VITE_USE_MOCK_AUTH=false
```

Restart dev server after changing `.env`:

```bash
npm run dev
```

### 4.3 Create realm and client in local Keycloak

1. Open **http://localhost:8080** → Admin Console (admin / admin).
2. Create realm **intent-platform** (or use an existing one).
3. **Clients** → **Create client**:
   - Client ID: **intent-frontend**
   - Client type: **OpenID Connect**
   - Next → **Capability config**: enable **Standard flow** (and **Direct access** if you want), Next.
4. **Settings**:
   - **Valid Redirect URIs:** `http://localhost:5173/*`
   - **Web Origins:** `http://localhost:5173`
5. Save.
6. Create **realm roles**: buyer, seller, agent, property_owner, admin, superuser (see KEYCLOAK_ROLES_SETUP.md).
7. Create a **user**, set password, assign a realm role (e.g. buyer).

Then open **http://localhost:5173** again; you should get Keycloak login and then redirect back to the app.

---

## 5. Fix C – Don’t use Keycloak on localhost (mock auth)

For local UI/role testing without Keycloak at all:

In **`.env`**:

```env
VITE_USE_MOCK_AUTH=true
```

Restart `npm run dev`. The app will skip Keycloak and use mock auth. Set the role in the browser console, e.g.:

```js
localStorage.setItem('mockRole', 'buyer');  // or seller, agent, admin, etc.
location.reload();
```

See **docs/TESTING_RSRM_ROLE_MATRIX.md** for full testing steps.

---

## 6. Summary

| Situation | What to do |
|-----------|------------|
| Use **EC2 Keycloak** from localhost | **Fix A**: Add `http://localhost:5173/*` and `http://localhost:5173` to **intent-frontend** Valid Redirect URIs and Web Origins on EC2. |
| Use **Keycloak on your machine** | **Fix B**: Run Keycloak (e.g. `./START_KEYCLOAK.sh`), set `VITE_KEYCLOAK_URL=http://localhost:8080` in `.env`, create realm + client + roles + user. |
| No Keycloak on localhost | **Fix C**: Set `VITE_USE_MOCK_AUTH=true` in `.env` and use `mockRole` for testing. |

Most “Keycloak not working on localhost” cases are fixed by **Fix A** (allow localhost on EC2) or **Fix B** (use local Keycloak and correct `.env`).
