# Step-by-step: Test SendGrid email

## Step 1 – Go to the backend folder

```bash
cd "/Users/bhanukiran/Downloads/ACENTLE/UiP/URIP/Updated Code/RealEstate Intent AI Platform/intent-backend-full-working"
```

(Or from platform root: `cd intent-backend-full-working`.)

---

## Step 2 – Create a `.env` file (do not commit it)

Create a file named `.env` in this folder with (use the key sir sent for `SENDGRID_API_KEY`):

```
SENDGRID_API_KEY=SG.your_actual_key_here
SENDGRID_FROM_EMAIL=noreply@acentle.com
```

- Paste the real SendGrid API key sir sent in place of `SG.your_actual_key_here`.
- Save the file. `.env` is in `.gitignore`, so it won’t be committed.

---

## Step 3 – Install dependencies

```bash
pip install -r requirements.txt
```

Use the same Python/venv you use for the project (e.g. `python -m pip install -r requirements.txt` if needed).

---

## Step 4 – Load `.env` and start the backend

**Option A – Bash (macOS/Linux):**

```bash
set -a
source .env
set +a
uvicorn app:app --host 0.0.0.0 --port 8000
```

**Option B – One line:**

```bash
export SENDGRID_API_KEY="<paste key sir sent>"
export SENDGRID_FROM_EMAIL=noreply@acentle.com
uvicorn app:app --host 0.0.0.0 --port 8000
```

Leave this terminal open. You should see something like: `Uvicorn running on http://0.0.0.0:8000`.

---

## Step 5 – Send a test email (new terminal)

Open a **new** terminal. Run (replace with your real email):

```bash
curl -X POST http://localhost:8000/api/email/v1/test \
  -H "Content-Type: application/json" \
  -d '{"to":"your-email@example.com"}'
```

Example with a real address:

```bash
curl -X POST http://localhost:8000/api/email/v1/test \
  -H "Content-Type: application/json" \
  -d '{"to":"bcsaibhanukiran@gmail.com"}'
```

---

## Step 6 – Check the result

- **Success:** You get JSON like:  
  `{"ok":true,"message":"Test email sent to your-email@example.com"}`
- **Failure:** You get `{"ok":false,"message":"..."}` with an error. Check that:
  - `SENDGRID_API_KEY` is set and correct.
  - The “to” email is valid.
  - In the first terminal, the backend is still running and there are no errors.

Check the inbox (and spam) of the “to” address. The email should be from **noreply@acentle.com** with subject “Acentle Email Test”.

---

## Step 7 – After testing

- Stop the backend in the first terminal: `Ctrl+C`.
- You can delete or edit `.env` anytime; never commit it to Git.

Once this works, the app’s existing flows that use **POST /api/email/v1/send** will use the same SendGrid config and from address.
