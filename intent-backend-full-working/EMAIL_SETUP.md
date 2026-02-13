# SendGrid Email Setup

The backend sends email via **SendGrid** when `SENDGRID_API_KEY` is set. From address is **noreply@acentle.com** by default (override with `SENDGRID_FROM_EMAIL` or `FROM_EMAIL`).

## Environment variables (do not commit keys)

| Variable | Required | Example | Description |
|----------|----------|---------|-------------|
| `SENDGRID_API_KEY` | Yes (for real send) | `SG.xxx...` | SendGrid API key (from SendGrid dashboard) |
| `SENDGRID_FROM_EMAIL` or `FROM_EMAIL` | No | `noreply@acentle.com` | From address |
| `SENDGRID_FROM_NAME` | No | `Acentle No-Reply` | From display name |

## Local test

1. Create a `.env` in `intent-backend-full-working/` (or export in shell):

   ```bash
   SENDGRID_API_KEY=SG.your_key_here
   SENDGRID_FROM_EMAIL=noreply@acentle.com
   ```

2. Run backend, then send a test email:

   ```bash
   curl -X POST http://localhost:8000/api/email/v1/test \
     -H "Content-Type: application/json" \
     -d '{"to":"your-email@example.com"}'
   ```

   Success: `{"ok":true,"message":"Test email sent to your-email@example.com"}`

## Endpoints

- **POST /api/email/v1/send** – Used by the frontend (to, subject, html, text, template, data).
- **POST /api/email/v1/test** – Send one test email to the given `to` address; use this to verify SendGrid is working.

If `SENDGRID_API_KEY` is not set, `/api/email/v1/send` returns 200 with a stub message so the UI does not break.
