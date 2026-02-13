# Deploy: S3 + EC2 + CloudFront

Your sir’s setup: **frontend on S3**, **backend on EC2**, **CloudFront** in front of the app (and optionally the API).

---

## Architecture

```
User → CloudFront (HTTPS) → S3 (frontend static files)
                         → EC2 (backend API at /v1/*)  [optional: path-based]
```

**Option A (recommended):**

- **S3**: Host the built frontend (`dist/`).
- **CloudFront**: One distribution, origin = S3. Users hit `https://your-domain.cloudfront.net` (or custom domain).
- **EC2**: Run backend + Ollama (Docker). API at `http://EC2_IP:8000` or `https://api.yourdomain.com`.
- **Frontend** is built with the **backend API URL** so the app calls your EC2 API. Backend CORS must allow the CloudFront origin.

**Option B (single domain):**

- **CloudFront** with two origins: default = S3, path `/v1/*` = EC2. One URL for app + API.

Below is **Option A** step by step.

---

## Prerequisites

- AWS CLI installed and configured (`aws configure`).
- EC2 key pair (.pem) for SSH.
- (Optional) A domain and SSL certificate in ACM for custom URLs.

---

## Step 1: EC2 – Backend + Ollama

1. **Launch EC2**
   - AMI: Ubuntu 22.04 LTS  
   - Type: **t3.large** or larger (8 GB+ RAM for Ollama)  
   - Security group: **22** (SSH), **8000** (backend API; restrict to CloudFront IPs later if you use path-based routing)

2. **Install Docker on EC2** (SSH in first):
   ```bash
   ssh -i your-key.pem ubuntu@EC2_PUBLIC_IP
   ```
   Then:
   ```bash
   sudo apt update && sudo apt install -y ca-certificates curl
   sudo install -m 0755 -d /etc/apt/keyrings
   sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
   echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
   sudo apt update && sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
   sudo usermod -aG docker $USER
   ```
   Log out and SSH in again.

3. **Copy project and run backend only** (no frontend on EC2):
   - From your Mac, copy the **platform root** to EC2. Include at least:
     - `docker-compose.api-only.yml`
     - `intent-backend-full-working/`
   - On EC2, run only Ollama + backend using the API-only compose file:
     ```bash
     cd /home/ubuntu/intent-platform
     docker compose -f docker-compose.api-only.yml up -d --build
     docker exec intent-ollama ollama pull llama3
     ```
   - The API will be at `http://EC2_PUBLIC_IP:8000` (e.g. `/v1/health`, `/v1/intent/execute`).

4. **Note the API base URL** you will use from the browser:
   - `http://EC2_PUBLIC_IP:8000`  
   Or, if you put a load balancer or Nginx in front later: `https://api.yourdomain.com`.

5. **CORS**: Backend already allows origins; add your CloudFront domain when you have it (e.g. `https://xxxx.cloudfront.net` or your custom domain). In `app.py` add that origin to `allow_origins`.

---

## Step 2: S3 – Frontend static files

1. **Build the frontend** with the **EC2 API URL**:
   ```bash
   cd intent-frontend-full-working
   # Use your EC2 URL or future API domain; no trailing slash
   export VITE_UNIFIED_ENGINE_URL=http://YOUR_EC2_IP:8000
   npm ci
   npm run build
   ```
   For production, use HTTPS if you have a domain, e.g.:
   ```bash
   export VITE_UNIFIED_ENGINE_URL=https://api.yourdomain.com
   npm run build
   ```

2. **Create S3 bucket** (e.g. `uip-intent-app`):
   ```bash
   aws s3 mb s3://uip-intent-app --region us-east-1
   ```

3. **Upload build** and set bucket for static website (optional; CloudFront can use S3 origin without it):
   ```bash
   aws s3 sync dist/ s3://uip-intent-app/ --delete
   ```

4. **Block public access** if you will serve only via CloudFront:
   - Bucket → Permissions → Block public access → keep blocked.  
   - CloudFront will use an **Origin Access Control (OAC)** or **Origin Access Identity (OAI)** to read from S3.

---

## Step 3: CloudFront – In front of S3 (and optionally EC2)

1. **Create CloudFront distribution**
   - **Origin 1 (S3):**
     - Origin domain: your S3 bucket endpoint, e.g. `uip-intent-app.s3.us-east-1.amazonaws.com`
     - Origin access: **Origin access control (OAC)**; create new OAC if needed.
     - S3 bucket policy: let CloudFront access the bucket (CloudFront console usually gives you a policy to copy).
   - **Default cache behavior:** Origin = S3, viewer protocol = Redirect HTTP to HTTPS.
   - **Default root object:** `index.html`
   - **Custom error responses:** 403 and 404 → return `200` with `/index.html` (for SPA routing).

2. **Optional – API on same domain (path-based):**
   - Add **Origin 2**: EC2 or ALB (e.g. `EC2_PUBLIC_IP` or ALB DNS).
   - Add **behavior** path pattern `/v1/*` → Origin 2, no caching (or short TTL).
   - Then build frontend with **empty** `VITE_UNIFIED_ENGINE_URL` so the app uses relative `/v1` and all traffic goes through CloudFront.

3. **Deploy** and note the CloudFront URL, e.g. `https://d1234abcd.cloudfront.net`.

4. **Update backend CORS** to allow that CloudFront origin (and your custom domain if any).

---

## Step 4: Wire frontend to backend

- If you use **Option A** (separate API URL):
  - Build with `VITE_UNIFIED_ENGINE_URL=https://api.yourdomain.com` (or `http://EC2_IP:8000` for testing).
  - Re-upload `dist/` to S3 and invalidate CloudFront cache:
    ```bash
    aws s3 sync dist/ s3://uip-intent-app/ --delete
    aws cloudfront create-invalidation --distribution-id YOUR_DIST_ID --paths "/*"
    ```

- If you use **Option B** (path-based on CloudFront):
  - Build with **no** API URL (relative `/v1`). Re-upload and invalidate as above.

---

## Step 5: Keycloak (if used)

- Build args for Keycloak (realm, client, URL) must point to your Keycloak server (e.g. on EC2 or separate):
  ```bash
  export VITE_KEYCLOAK_URL=https://auth.yourdomain.com
  export VITE_KEYCLOAK_REALM=intent-platform
  export VITE_KEYCLOAK_CLIENT_ID=intent-frontend
  npm run build
  ```
- Then sync to S3 and invalidate CloudFront as in Step 4.

---

## Summary

| Component   | Role |
|------------|------|
| **S3**     | Store and serve the built frontend (`dist/`). |
| **EC2**    | Run backend + Ollama (Docker); expose API on 8000 (or behind ALB). |
| **CloudFront** | HTTPS and caching in front of S3; optionally route `/v1/*` to EC2 so one domain serves app + API. |

After your sir sends the invite, you can push this doc to the repo and follow these steps for S3, EC2, and CloudFront.
