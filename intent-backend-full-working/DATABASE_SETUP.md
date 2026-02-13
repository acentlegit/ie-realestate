# Setting DATABASE_URL

The intent backend uses **PostgreSQL**. When `DATABASE_URL` is set, it persists actions, sessions, and document uploads so Buyer, Lender, and Inspector all see the same data.

## Option 1: Use a `.env` file (recommended)

1. In the backend folder, create a file named `.env`.
2. Add one line (replace with your real connection string):

   ```
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
   ```

3. Examples:
   - **Local PostgreSQL:**  
     `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres`
   - **Neon / Supabase / cloud:**  
     `DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require`

4. Install the dependency once (if not already):  
   `pip install python-dotenv`

5. Start the server as usual (e.g. `uvicorn app:app --reload`). The app loads `.env` on startup, so `DATABASE_URL` will be set.

## Option 2: Set in the shell

Before starting the server:

```bash
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

On Windows (PowerShell):

```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/postgres"
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

## Ensure PostgreSQL is running

- Tables are created automatically on startup when `DATABASE_URL` is set (`db/init_db.py`).
- If the database does not exist, create it first (e.g. `createdb postgres` or create via your cloud provider).

## Verify

- With `DATABASE_URL` set, document uploads are stored and Lender/Inspector can see them.
- Without it, the app still runs but uses in-memory storage only (no persistence across restarts).
