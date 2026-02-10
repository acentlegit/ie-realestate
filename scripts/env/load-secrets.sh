#!/usr/bin/env bash
set -e
PROFILE=${1:-dev}
ENV_FILE=".env.$PROFILE"
if [ ! -f "$ENV_FILE" ]; then
  echo "Missing $ENV_FILE"; exit 1
fi
set -o allexport
source "$ENV_FILE"
set +o allexport
for k in DATABASE_URL KAFKA_BROKER OIDC_ISSUER OIDC_AUDIENCE OPA_URL; do
  if [ -z "${!k}" ]; then echo "Missing $k"; exit 1; fi
done
echo "Secrets loaded"
