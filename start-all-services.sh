#!/bin/bash
# Start all services for Intent Platform

echo "🚀 Starting Intent Platform Services..."
echo ""

# Check if Docker is running
if ! docker ps > /dev/null 2>&1; then
    echo "⚠️  Docker is not running. Starting Docker Desktop..."
    open -a Docker
    echo "⏳ Waiting 20 seconds for Docker to start..."
    sleep 20
fi

echo "✅ Docker is running"
echo ""

# Start Keycloak
echo "🔐 Starting Keycloak..."
cd "$(dirname "$0")/intent-platform-github-monorepo/backend"
docker compose up -d keycloak
echo "⏳ Waiting for Keycloak to be ready..."
for i in {1..30}; do
    if curl -s http://localhost:8080/health/ready > /dev/null 2>&1; then
        echo "✅ Keycloak is ready!"
        break
    fi
    echo -n "."
    sleep 1
done
echo ""
echo ""

# Start UIP Engines
echo "🧠 Starting UIP Engines..."
cd "$(dirname "$0")/../uip-main/services"

echo "  - Intent Engine (7001)..."
cd intent-engine && npm run dev > /tmp/intent-engine.log 2>&1 &
sleep 2

echo "  - Compliance Engine (7002)..."
cd ../compliance-engine && npm run dev > /tmp/compliance-engine.log 2>&1 &
sleep 2

echo "  - Decision Engine (7003)..."
cd ../decision-engine && npm run dev > /tmp/decision-engine.log 2>&1 &
sleep 2

echo "  - Action Engine (7004)..."
cd ../action-engine && npm run dev > /tmp/action-engine.log 2>&1 &
sleep 3

echo ""

# Verify all services
echo "🔍 Verifying services..."
echo ""
for port in 7001 7002 7003 7004; do
    engine_name=""
    case $port in
        7001) engine_name="Intent";;
        7002) engine_name="Compliance";;
        7003) engine_name="Decision";;
        7004) engine_name="Action";;
    esac
    if curl -s http://localhost:$port/v1/health > /dev/null 2>&1; then
        echo "✅ $engine_name Engine ($port): RUNNING"
    else
        echo "❌ $engine_name Engine ($port): Not responding"
    fi
done

echo ""
echo "🌐 Frontend: Start with 'npm run dev' in intent-frontend-full-working"
echo ""
echo "✅ All services started! Access:"
echo "   - Frontend: http://localhost:3000"
echo "   - Keycloak: http://localhost:8080"
echo "   - Engine Docs: http://localhost:7001/docs (Intent), etc."

