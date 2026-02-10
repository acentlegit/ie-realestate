#!/usr/bin/env bash
GRAFANA_URL=${GRAFANA_URL:-http://localhost:3000}
curl -sf "$GRAFANA_URL/api/health" | grep ok >/dev/null || exit 1
echo "Grafana OK"
