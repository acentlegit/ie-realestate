#!/usr/bin/env bash
docker info >/dev/null || exit 1
python - <<EOF
import app
print("Backend OK")
EOF
python openapi/export.py || exit 1
curl -s $OPA_URL >/dev/null || exit 1
