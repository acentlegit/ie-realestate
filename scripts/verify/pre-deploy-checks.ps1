docker info | Out-Null
python - <<EOF
import app
print("Backend OK")
EOF
python openapi/export.py
