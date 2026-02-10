#!/bin/bash
# Run FastAPI backend in development mode

echo "🚀 Starting Intent Platform Backend..."
echo ""
echo "Prerequisites:"
echo "  - Ensure Keycloak is running (docker compose up -d keycloak)"
echo "  - Ensure Kafka/Postgres are running (docker compose up)"
echo ""

uvicorn app:app --reload --port 8000 --host 0.0.0.0

