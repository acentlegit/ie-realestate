# Document upload – why nothing uploads (PDF / DOCX / images)

Uploads only work when **this backend is running** and the frontend can reach it.

## 1. Start the backend (required)

From the **intent-backend-full-working** folder:

```bash
# With venv if you use one
python -m uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

- Backend must listen on **port 8000** (or set `VITE_UNIFIED_ENGINE_PORT` in the frontend).
- Check: open **http://localhost:8000/** in the browser – you should see `{"status":"ok",...}`.

## 2. Start the frontend with proxy (development)

From the **intent-frontend-full-working** folder:

```bash
npm run dev
```

- Frontend runs on port 3000 and **proxies `/v1` to port 8000**, so upload requests go to the backend.
- Do **not** set `VITE_USE_DIRECT_BACKEND_IN_DEV=true` unless you point `VITE_UNIFIED_ENGINE_URL` at the backend (and handle CORS).

## 3. In the app

1. **Create an intent** (e.g. enter “Buy apartment in Hyderabad” and run the flow).
2. **Complete decisions** (select options and confirm) so that the **Actions** step appears.
3. Expand **Actions** and find **“Submit identity and income documents”**.
4. Use **Choose files** and select a PDF, image, or DOC/DOCX.

If the backend is not running you’ll see an error under the file input (e.g. “Failed to fetch” or “Check that the backend is running on port 8000”).

## 4. If it still doesn’t upload

- **Browser DevTools → Network**: trigger upload and check the `document/upload` request.
  - **Status 0 / Failed** → backend not reachable (not running or wrong port/proxy).
  - **4xx/5xx** → read the response body; the UI should show that message under the file input.
- Ensure no firewall or other app is blocking port 8000.
