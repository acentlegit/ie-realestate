# Deploy Real Estate Intent AI Platform – Step by Step

## Prerequisites

- **Docker** and **Docker Compose** on the server (or your Mac for local deploy).
- For **EC2**: an Ubuntu 22.04 instance, **t3.large** or larger (8 GB+ RAM for Ollama + llama3), and a **.pem** key to SSH.

---

## Option 1: Deploy on your current machine (Mac)

Good for testing the same setup as production.

```bash
cd "/Users/bhanukiran/Downloads/ACENTLE/UiP/URIP/Updated Code/RealEstate Intent AI Platform"

# Build and start all services (Ollama, backend, frontend)
docker compose up -d --build

# Pull the model (first time only; takes a few minutes)
docker exec intent-ollama ollama pull llama3
```

- **App:** http://localhost:3000  
- **Backend health:** http://localhost:8000/v1/health  

To use **Keycloak** (e.g. already running on 8080), create a **.env** in this folder:

```env
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=intent-platform
VITE_KEYCLOAK_CLIENT_ID=intent-frontend
```

Then run `docker compose up -d --build` again so the frontend is rebuilt with these values.

---

## Option 2: Deploy to AWS EC2

### Step 1: Launch EC2

1. **AWS Console** → EC2 → **Launch instance**.
2. **AMI:** Ubuntu 22.04 LTS.
3. **Instance type:** **t3.large** (or larger; t3.small may run out of memory with Ollama).
4. **Key pair:** Create or select one; download the **.pem** file.
5. **Security group:** Allow **SSH (22)**, **HTTP (80)**, and **3000** (Custom TCP).
6. Launch and note the **Public IP** (e.g. `44.202.189.78`).

### Step 2: Install Docker on EC2

SSH in (replace IP and key path):

```bash
ssh -i /path/to/your-key.pem ubuntu@YOUR_EC2_IP
```

On the EC2 instance:

```bash
sudo apt update && sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update && sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
```

Log out and SSH in again (or run `newgrp docker`).

### Step 3: Deploy from your Mac

From the **platform root** on your Mac (folder with `docker-compose.yml`):

```bash
cd "/Users/bhanukiran/Downloads/ACENTLE/UiP/URIP/Updated Code/RealEstate Intent AI Platform"

# Put your .pem in this folder or pass its path
chmod +x deploy_ec2_docker.sh
./deploy_ec2_docker.sh YOUR_EC2_IP /path/to/your-key.pem
```

Example:

```bash
./deploy_ec2_docker.sh 44.202.189.78 ~/Downloads/my-key.pem
```

The script will sync the project to EC2, run `docker compose up -d --build`, and pull `llama3`.

### Step 4: Open the app

- **URL:** http://YOUR_EC2_IP:3000  
  (The frontend container maps port 3000 on the host to Nginx port 80.)

If you get **connection timed out**, open port **3000** in the EC2 security group (Inbound rules → Add rule → Custom TCP, port 3000, Source 0.0.0.0/0).

### Step 5 (optional): Keycloak on EC2

If Keycloak runs on the same EC2 (e.g. port 8080), on EC2 create `.env` in the project folder:

```env
VITE_KEYCLOAK_URL=http://YOUR_EC2_IP:8080
VITE_KEYCLOAK_REALM=intent-platform
VITE_KEYCLOAK_CLIENT_ID=intent-frontend
```

Then on EC2:

```bash
cd /home/ubuntu/intent-platform
docker compose up -d --build
```

---

## Option 3: Deploy manually (no script)

1. Copy the whole **platform folder** to the server (rsync, scp, or git clone).
2. On the server:
   ```bash
   cd /path/to/RealEstate\ Intent\ AI\ Platform
   docker compose up -d --build
   docker exec intent-ollama ollama pull llama3
   ```
3. Open **http://SERVER_IP:3000**.

---

## After deploy

- **Logs:** `docker compose logs -f`
- **Stop:** `docker compose down`
- **Health:** `curl http://localhost:8000/v1/health` (or replace with server IP)

For more (HTTPS, smaller model on low RAM, troubleshooting), see **DEPLOYMENT.md**.
