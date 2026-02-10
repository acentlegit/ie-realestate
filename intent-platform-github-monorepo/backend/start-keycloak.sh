#!/bin/bash
# Script to start Keycloak after Docker is running

echo "🔍 Checking Docker..."
if ! docker ps > /dev/null 2>&1; then
    echo "❌ Docker is not running!"
    echo "Please start Docker Desktop first, then run this script again."
    exit 1
fi

echo "✅ Docker is running"
echo ""
echo "🚀 Starting Keycloak..."
cd "$(dirname "$0")"
docker compose up -d keycloak

echo ""
echo "⏳ Waiting for Keycloak to be ready (this may take 30 seconds)..."
for i in {1..60}; do
    if curl -s http://localhost:8080/health/ready > /dev/null 2>&1; then
        echo ""
        echo "✅ Keycloak is ready!"
        echo "🌐 Access at: http://localhost:8080"
        echo "🔐 Admin console: http://localhost:8080 (admin/admin)"
        exit 0
    fi
    echo -n "."
    sleep 1
done

echo ""
echo "⚠️  Keycloak is taking longer than expected."
echo "Check status with: docker compose ps"
echo "Check logs with: docker compose logs keycloak"

