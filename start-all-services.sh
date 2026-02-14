#!/bin/bash
# Start all services for Real Estate Intent AI Platform (this repo only).
# Uses: docker-compose (backend + frontend + Ollama). Keycloak optional – run START_KEYCLOAK.sh from intent-frontend-full-working for auth.

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "🚀 Starting Real Estate Intent AI Platform..."
echo ""

if ! docker ps > /dev/null 2>&1; then
    echo "⚠️  Docker is not running. Start Docker Desktop, then run this script again."
    exit 1
fi

echo "✅ Docker is running"
echo ""

if [ -f "docker-compose.yml" ]; then
    echo "📦 Starting backend, frontend, and Ollama via docker-compose..."
    docker compose up -d
    echo ""
    echo "⏳ Waiting for backend to be ready..."
    for i in {1..30}; do
        if curl -s http://localhost:8000/v1/health > /dev/null 2>&1; then
            echo "✅ Backend (8000) is ready!"
            break
        fi
        echo -n "."
        sleep 1
    done
    echo ""
    echo ""
    echo "✅ Services:"
    echo "   - Backend:  http://localhost:8000  (docs: http://localhost:8000/docs)"
    echo "   - Frontend: http://localhost:3000"
    echo "   - Ollama:   http://localhost:11434"
    echo ""
    echo "💡 For login/auth: run ./intent-frontend-full-working/START_KEYCLOAK.sh to start Keycloak (optional)."
else
    echo "❌ docker-compose.yml not found in project root."
    echo "   Run backend: cd intent-backend-full-working && python -m uvicorn app:app --host 0.0.0.0 --port 8000"
    echo "   Run frontend: cd intent-frontend-full-working && npm run dev"
    exit 1
fi
