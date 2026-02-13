#!/bin/bash
# Deploy Intent AI Platform to EC2 using Docker (Option A – All in Docker, Ollama in Docker).
# Run from the **platform root** (folder containing docker-compose.yml).
#
# Usage:
#   ./deploy_ec2_docker.sh EC2_IP [KEY_FILE]
# Example:
#   ./deploy_ec2_docker.sh 44.202.189.78
#   ./deploy_ec2_docker.sh 44.202.189.78 ~/.ssh/intent-platform.pem
#
# On EC2: docker compose up -d --build, then ollama pull llama3. Open http://EC2_IP

set -e

EC2_IP="${1}"
KEY_FILE="${2}"
EC2_USER="${EC2_USER:-ubuntu}"
REMOTE_DIR="${REMOTE_DIR:-/home/ubuntu/intent-platform}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PLATFORM_ROOT="$(cd "$SCRIPT_DIR" && pwd)"

if [ ! -f "$PLATFORM_ROOT/docker-compose.yml" ]; then
  echo "❌ docker-compose.yml not found in $PLATFORM_ROOT"
  echo "   Run this script from the platform root (folder with docker-compose.yml)."
  exit 1
fi

if [ -z "$EC2_IP" ]; then
  echo "❌ EC2 IP required"
  echo ""
  echo "Usage: $0 EC2_IP [KEY_FILE]"
  echo "  EC2_IP   – Public IP of your EC2 instance"
  echo "  KEY_FILE – Path to .pem (default: intent-platform-key.pem in platform root)"
  echo ""
  echo "Example: $0 44.202.189.78"
  exit 1
fi

[ -z "$KEY_FILE" ] && KEY_FILE="$PLATFORM_ROOT/intent-platform-key.pem"
if [ ! -f "$KEY_FILE" ]; then
  echo "❌ Key file not found: $KEY_FILE"
  echo "   Use: $0 $EC2_IP /path/to/your-key.pem"
  exit 1
fi

REMOTE="$EC2_USER@$EC2_IP"

echo "🚀 Deploy Intent AI Platform (Docker) → $REMOTE"
echo "   Platform root: $PLATFORM_ROOT"
echo "   Remote dir:    $REMOTE_DIR"
echo ""

ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no "$REMOTE" "mkdir -p $REMOTE_DIR"

if command -v rsync >/dev/null 2>&1; then
  echo "📦 Syncing with rsync (excluding node_modules, .git, dist, __pycache__)..."
  rsync -avz -e "ssh -i \"$KEY_FILE\" -o StrictHostKeyChecking=no" \
    --exclude 'node_modules' \
    --exclude '__pycache__' \
    --exclude '.git' \
    --exclude 'dist' \
    --exclude '*.pyc' \
    --exclude '.DS_Store' \
    --exclude 'venv' \
    --exclude '**/venv' \
    --exclude '**/.venv' \
    --exclude 'speech-service/venv' \
    --exclude 'Archive' \
    --exclude 'Zip files' \
    --exclude 'intent-platform-enterprise-complete' \
    --exclude 'intent-platform-github-monorepo' \
    --exclude 'intent-ui-enterprise-complete' \
    "$PLATFORM_ROOT/" \
    "$REMOTE:$REMOTE_DIR/"
else
  echo "📦 Packaging with tar (rsync not found)..."
  TARBALL="/tmp/intent-platform-deploy.tar.gz"
  (cd "$PLATFORM_ROOT" && tar -czf "$TARBALL" \
    --exclude='node_modules' \
    --exclude='__pycache__' \
    --exclude='.git' \
    --exclude='dist' \
    --exclude='*.pyc' \
    --exclude='intent-frontend-full-working/node_modules' \
    --exclude='intent-frontend-full-working/video-service/node_modules' \
    --exclude='intent-frontend-full-working/email-service/node_modules' \
    docker-compose.yml \
    docker-compose.host-ollama.yml \
    DEPLOYMENT.md \
    intent-backend-full-working \
    intent-frontend-full-working 2>/dev/null) || \
  (cd "$PLATFORM_ROOT" && tar -czf "$TARBALL" \
    docker-compose.yml \
    intent-backend-full-working \
    intent-frontend-full-working)
  scp -i "$KEY_FILE" -o StrictHostKeyChecking=no "$TARBALL" "$REMOTE:/tmp/"
  ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no "$REMOTE" "cd $REMOTE_DIR && tar -xzf /tmp/intent-platform-deploy.tar.gz && rm /tmp/intent-platform-deploy.tar.gz"
  rm -f "$TARBALL"
fi

echo ""
echo "🐳 On EC2: docker compose up -d --build..."
ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no "$REMOTE" "cd $REMOTE_DIR && docker compose up -d --build"

echo ""
echo "Pulling Ollama model (llama3) - may take several minutes..."
ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no "$REMOTE" "docker exec intent-ollama ollama pull llama3"

echo ""
echo "✅ Deploy finished."
echo "   🌐 Open: http://$EC2_IP:3000"
echo ""
echo "   Health: curl http://$EC2_IP:3000/v1/health"
echo "   Logs:   ssh -i \"$KEY_FILE\" $REMOTE 'cd $REMOTE_DIR && docker compose logs -f'"
