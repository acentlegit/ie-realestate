# LiveKit credentials – where to save (step by step)

## Step 1: Open the video-service folder

In your project, go to:

```
intent-frontend-full-working/video-service/
```

This is the **token server** that issues LiveKit tokens. It must have your API key and secret.

---

## Step 2: Create or edit the `.env` file

Inside `video-service/`, create a file named **`.env`** (if it doesn’t exist) or open the existing one.

**Full path:**

```
.../RealEstate Intent AI Platform/intent-frontend-full-working/video-service/.env
```

---

## Step 3: Put these three lines in `.env`

Paste the following, and replace the values with **your** LiveKit credentials (from the “Generated API key” modal):

```
LIVEKIT_URL=wss://qhire-ai-interivew-xygij6p0.livekit.cloud
LIVEKIT_API_KEY=APIBZD2dJVMdvyA
LIVEKIT_SECRET=5KZHNM34eihrnpP9eooB1a7TGclzHue6pQQYTyLMdBKB
```

Notes:

- The service uses **`LIVEKIT_SECRET`** (not `LIVEKIT_API_SECRET`). Use your **API secret** from LiveKit as the value.
- No quotes around the values (if you use quotes, the server will trim them; avoid for safety).
- No spaces before/after the `=` or after the value.
- Do **not** commit `.env` to git (it should already be in `.gitignore`).

**If you get "Token generation returned empty or invalid value" (500):**  
Check that the API Key and Secret in `.env` are exactly the ones from LiveKit Cloud (Project Settings → Keys). Remove any quotes, and ensure there are no extra spaces or line breaks in the secret. Restart the video-service after editing `.env`.

---

## Step 4: (Optional) Frontend `.env`

If you want the frontend to use this LiveKit URL explicitly, open:

```
.../RealEstate Intent AI Platform/intent-frontend-full-working/.env
```

Add (optional):

```
VITE_LIVEKIT_URL=wss://qhire-ai-interivew-xygij6p0.livekit.cloud
```

If you don’t set this, the app already defaults to this URL in code.

---

## Step 5: Start the video token server

From a terminal:

```bash
cd intent-frontend-full-working/video-service
npm start
```

You should see:

- `Video Service running on port 3010`
- `LiveKit URL: wss://...` (your URL)
- `LiveKit: configured (API key set)` — if you see "using demo key/secret", add credentials to `.env`.

Keep this running while you use video calls.

---

## Step 6: Start the rest of the app

- Start the **backend** (port 8000).
- Start the **frontend** (port 3000). It will proxy `/api/video` to the video-service on 3010.

Then start a video call from the Buyer or Agent view; it will request a token from the video-service and connect to LiveKit.

---

## Summary

| What              | Where to save |
|-------------------|----------------|
| API key           | `video-service/.env` → `LIVEKIT_API_KEY` |
| API secret        | `video-service/.env` → `LIVEKIT_SECRET` |
| Websocket URL     | `video-service/.env` → `LIVEKIT_URL`     |
| (Optional) URL in frontend | `intent-frontend-full-working/.env` → `VITE_LIVEKIT_URL` |

Only the **video-service** needs the key and secret. The frontend only needs the LiveKit URL (or uses the default).

---

## Video call won’t connect / “could not establish pc connection”

If you see **leave-reconnect**, **could not establish pc connection**, or **Retrying with another region** in the console, the browser cannot establish the WebRTC media path to LiveKit. The app already uses **TURN (relay)** to improve firewall traversal.

**Try in this order:**

1. **Different network** – e.g. switch to your phone’s hotspot, or another Wi‑Fi. Corporate or campus networks often block WebRTC.
2. **Turn off VPN** – VPNs can block or break WebRTC/UDP.
3. **Invite link in a new tab** – Copy “Invite someone (copy link)” and open that link in a **new tab** (or incognito). Enter a name and click “Join video call”. The room name in the URL must match (e.g. `.../video-join?room=intent-default`).
4. **Different browser** – Try Chrome or Firefox if one fails.

If it still fails, the network is likely blocking LiveKit’s media (UDP/TCP to LiveKit Cloud). You’d need network/firewall changes or to run LiveKit self‑hosted in your environment.
