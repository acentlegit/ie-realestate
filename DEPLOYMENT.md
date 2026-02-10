# RealEstate Intent AI Platform – Deployment

Deploy the **unified backend** (FastAPI on port 8000) and **frontend** (Vite build served by Nginx on port 80). The frontend uses the unified engine and proxies `/v1` to the backend.

## Prerequisites

- Docker and Docker Compose
- (Optional) Keycloak for auth – set URLs in env or build args

---

## Option A – All in Docker (Ollama in Docker)

Use this for **local** and **EC2**: Ollama, backend, and frontend all run in Docker.

From the **platform root** (folder with `docker-compose.yml`):

```bash
docker compose up -d --build
# Pull the model once (required when Ollama runs in Docker; may take a few minutes):
docker exec intent-ollama ollama pull llama3
```

Then open: **http://localhost** (or **http://&lt;EC2_IP&gt;** on AWS).

- **Frontend:** http://localhost (port 80)  
- **Backend API:** http://localhost:8000 (also reachable via frontend at `/v1/*`)  
- **Ollama:** runs in container; backend connects via `OLLAMA_HOST=http://ollama:11434`. After pulling `llama3`, `/v1/health` returns `"ollama":"connected"`.

```bash
# Logs
docker compose logs -f

# Stop
docker compose down
```

## Auth: Keycloak (default, not mock)

The Docker build uses **Keycloak auth** by default (not mock). The frontend reads Keycloak URL, realm, and client ID from **build-time** env.

Create a `.env` in the **platform root** (same folder as `docker-compose.yml`) and set your Keycloak server URL:

**Local (Keycloak on host):**
```env
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=intent-platform
VITE_KEYCLOAK_CLIENT_ID=intent-frontend
```

**EC2 (Keycloak on same EC2, e.g. port 8080):**
```env
VITE_KEYCLOAK_URL=http://YOUR_EC2_IP:8080
VITE_KEYCLOAK_REALM=intent-platform
VITE_KEYCLOAK_CLIENT_ID=intent-frontend
```

Then rebuild so the frontend picks up the URL:
```bash
docker compose up -d --build
```

To use **mock auth** instead (no Keycloak), set in `.env`:
```env
VITE_USE_MOCK_AUTH=true
```
Then run `docker compose up -d --build`.

## Deploy backend only

```bash
cd intent-backend-full-working
docker build -t intent-backend:latest .
docker run -p 8000:8000 intent-backend:latest
```

API base: http://localhost:8000 (e.g. `/v1/health`, `/v1/intent/execute`, `/v1/agent-requests`).

## Deploy frontend only (with existing backend)

If the backend is at `http://api.example.com`:

1. Build with backend URL:
   ```bash
   cd intent-frontend-full-working
   docker build --build-arg VITE_UNIFIED_ENGINE_URL=https://api.example.com -t intent-frontend:latest .
   ```
   Or set in `.env` before build: `VITE_USE_UNIFIED_ENGINE=true` and `VITE_UNIFIED_ENGINE_URL=https://api.example.com`.

2. Run nginx container (uses `deploy/nginx-unified.conf`; update `proxy_pass` to your backend URL if not using Docker network).

For same-host deployment, use Docker Compose so the frontend container can reach the backend as `http://backend:8000`.

## AWS deployment (EC2 + Docker) – Option A

Use **Option A – All in Docker** on EC2. Do **not** use `docker-compose.host-ollama.yml` on EC2 — that file is for running Ollama on your host (Mac/Windows only).

### 1. Launch EC2

- **AMI:** Ubuntu 22.04 LTS  
- **Instance size:** **t3.large** (8 GB RAM) or larger so Ollama + llama3 can run. `t3.small`/`t3.medium` may OOM.  
- **Security group:** **22** (SSH), **80** (HTTP), and **3000** (if you use port 3000 for the frontend). Optionally **443** for HTTPS.  
  - If you see **ERR_CONNECTION_TIMED_OUT** in the browser, the security group is likely blocking the port you’re using. Open that port (e.g. **3000**) in the EC2 security group (see [Fix: ERR_CONNECTION_TIMED_OUT](#fix-err_connection_timed_out) below).

### 2. Install Docker on EC2

SSH into the instance, then:

```bash
sudo apt update && sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update && sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
```

Log out and back in (or run `newgrp docker`).

### 3. Deploy from your machine (script)

From the **platform root** (folder with `docker-compose.yml`), run (first time: `chmod +x deploy_ec2_docker.sh`):

```bash
chmod +x deploy_ec2_docker.sh   # once
./deploy_ec2_docker.sh EC2_IP [KEY_FILE]
```

Example:

```bash
./deploy_ec2_docker.sh 44.202.189.78
./deploy_ec2_docker.sh 44.202.189.78 /path/to/intent-platform-key.pem
```

The script will:

1. Sync the platform (docker-compose, backend, frontend) to EC2, excluding `node_modules`, `.git`, etc.  
2. Run `docker compose up -d --build` on EC2.  
3. Run `docker exec intent-ollama ollama pull llama3` on EC2.

Then open: **http://&lt;EC2_IP&gt;** (e.g. http://44.202.189.78).

### 4. Deploy manually (no script)

1. Copy the **platform root** to EC2 (rsync, scp, or git clone). It must contain `docker-compose.yml`, `intent-backend-full-working`, and `intent-frontend-full-working`.
2. SSH into EC2 and run:

   ```bash
   cd /path/to/intent-platform
   docker compose up -d --build
   docker exec intent-ollama ollama pull llama3
   ```

3. Open **http://&lt;EC2_IP&gt;**.
4. Check health: `curl http://&lt;EC2_IP&gt;/v1/health` → should include `"ollama":"connected"`.

### 5. Optional: Keycloak and `.env`

To use Keycloak on EC2, create a `.env` in the **platform root** on EC2 (same directory as `docker-compose.yml`) before running `docker compose up --build`:

```env
VITE_KEYCLOAK_URL=https://your-keycloak.example.com
VITE_KEYCLOAK_REALM=intent-platform
VITE_KEYCLOAK_CLIENT_ID=intent-frontend
```

Then run `docker compose up -d --build` again so the frontend image is rebuilt with these values.

### 6. HTTPS (production)

Put the app behind Caddy/Traefik, or use an ALB with HTTPS and a target group to port 80.

### Fix: ERR_CONNECTION_TIMED_OUT

If the browser shows **ERR_CONNECTION_TIMED_OUT** when opening `http://<EC2_IP>` or `http://<EC2_IP>:3000`, traffic is being blocked before it reaches the instance.

1. **Open the correct port in the EC2 security group**
   - **AWS Console:** EC2 → Instances → select your instance → Security tab → click the security group → **Edit inbound rules** → **Add rule**:
     - **Type:** Custom TCP (or HTTP if you use port 80)
     - **Port:** **3000** (if you use port 3000) or **80** (if you use port 80)
     - **Source:** `0.0.0.0/0` (anywhere) for testing, or your IP for production
   - **AWS CLI** (replace `sg-xxxxxxxx` with your security group ID):
     ```bash
     aws ec2 authorize-security-group-ingress --group-id sg-xxxxxxxx --protocol tcp --port 3000 --cidr 0.0.0.0/0
     ```
   - Save the rules. Try the URL again (e.g. `http://44.199.236.31:3000`).

2. **Optional: check the instance firewall (UFW)**  
   SSH into the EC2 instance and run:
   ```bash
   sudo ufw status
   ```
   If UFW is active and listing rules, ensure your port is allowed, e.g.:
   ```bash
   sudo ufw allow 3000/tcp
   sudo ufw reload
   ```

3. **Confirm the app is listening**  
   On the EC2 instance:
   ```bash
   docker ps
   curl -s http://localhost:3000 || curl -s http://localhost:80
   ```
   If `curl` works locally but the browser still times out, the security group is the most likely cause.

### Fix: Ollama returns 500 on /api/generate (Intent / RAG / Explainability fail)

If the backend logs show **500 Server Error for url: http://ollama:11434/api/generate**, Ollama is running but **generation** fails. This is often **out of memory (OOM)** when running the model on a small instance.

1. **Check Ollama logs and memory:**
   ```bash
   docker compose logs ollama --tail 60
   free -h
   ```
   If memory is nearly full when you use the app, use a smaller model (below).

2. **Use a smaller model** (e.g. on t3.small / t3.medium or when RAM is limited):
   - On EC2, create a `.env` in the platform root (same folder as `docker-compose.yml`):
     ```env
     OLLAMA_MODEL=llama3.2:1b
     ```
   - Pull the smaller model and restart the backend:
     ```bash
     docker exec intent-ollama ollama pull llama3.2:1b
     docker compose up -d backend
     ```
   - The backend reads `OLLAMA_MODEL` from the environment (default `llama3`). With `llama3.2:1b`, generation uses less RAM.

3. **Or use a larger instance** (e.g. t3.xlarge) so `llama3` has enough memory.

### Fix: ERR_CONNECTION_REFUSED

If the browser shows **ERR_CONNECTION_REFUSED** (instead of timed out), the port is reachable but **nothing is listening** on the instance — the app is not running or not bound to that port.

1. **SSH into the EC2 instance** (from your machine):
   ```bash
   ssh -i /path/to/intent-platform-key.pem ubuntu@44.199.236.31
   ```

2. **Check if Docker and containers are running:**
   ```bash
   docker ps -a
   ```
   - If you see no containers or the **frontend** container is **Exited**, start (or restart) the stack:
     ```bash
     cd /home/ubuntu/intent-platform
     docker compose up -d --build
     ```
   - Wait 1–2 minutes, then run `docker ps` again. You should see `intent-frontend`, `intent-backend`, and `intent-ollama` with status **Up**.

3. **Check which port the frontend is on:**
   ```bash
   docker ps --format "table {{.Names}}\t{{.Ports}}"
   ```
   Look for `intent-frontend` and its ports (e.g. `0.0.0.0:80->80/tcp, 0.0.0.0:3000->80/tcp`). Use **http://44.199.236.31** (port 80) or **http://44.199.236.31:3000** in the browser — and ensure that **same port** is open in the EC2 security group.

4. **If a container keeps exiting**, check logs:
   ```bash
   docker compose -f /home/ubuntu/intent-platform/docker-compose.yml logs frontend
   docker compose -f /home/ubuntu/intent-platform/docker-compose.yml logs backend
   ```

5. **If port 80 is already in use** on the host (e.g. by another process), edit `docker-compose.yml` on EC2 and comment out the `80:80` line under `frontend` `ports`, keep only `3000:80`, then:
   ```bash
   docker compose down
   docker compose up -d
   ```
   Use **http://44.199.236.31:3000** and ensure security group allows **3000**.

## Production checklist

1. **Keycloak:** Set `VITE_KEYCLOAK_URL` (and realm/client) to your Keycloak server (HTTPS in production).
2. **HTTPS:** Put Nginx behind a reverse proxy (e.g. Caddy, Traefik) or configure SSL in Nginx.
3. **Ollama:** For RAG/LLM, run Ollama and set `OLLAMA_HOST` or backend config so the engine can reach it.
4. **CORS:** Backend allows all origins; restrict in production if needed.

## File layout

- `docker-compose.yml` – backend + frontend services
- `intent-backend-full-working/Dockerfile` – FastAPI unified engine
- `intent-frontend-full-working/Dockerfile` – Vite build + Nginx
- `intent-frontend-full-working/deploy/nginx-unified.conf` – Nginx config (proxy `/v1` to backend)
