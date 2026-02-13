#!/bin/bash
# Create test users in Keycloak realm intent-platform: agent1, seller1, buyer1, lender1, inspector1, admin1
# All with password: password
# Requires: realm intent-platform exists; realm roles buyer, seller, agent, lender, inspector, admin exist.
# Run after keycloak-create-realm.sh (or create realm + roles in Admin UI first).

set -e
KEYCLOAK_URL="${KEYCLOAK_URL:-http://127.0.0.1:8080}"
REALM="${REALM:-intent-platform}"
ADMIN_USER="${ADMIN_USER:-admin}"
ADMIN_PASS="${ADMIN_PASS:-admin}"
TEST_PASSWORD="${TEST_PASSWORD:-password}"

# username:realm_role (one role per user)
USERS="agent1:agent seller1:seller buyer1:buyer lender1:lender inspector1:inspector admin1:admin"

echo "Keycloak: $KEYCLOAK_URL realm: $REALM"
echo "Getting admin token..."
TOKEN=$(curl -s -X POST "$KEYCLOAK_URL/realms/master/protocol/openid-connect/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=$ADMIN_USER" \
  -d "password=$ADMIN_PASS" \
  -d "grant_type=password" \
  -d "client_id=admin-cli" \
  | sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p')

if [ -z "$TOKEN" ]; then
  echo "Failed to get token. Is Keycloak running? admin credentials correct?"
  exit 1
fi

# Create realm if missing
if curl -s -o /dev/null -w "%{http_code}" -X GET "$KEYCLOAK_URL/admin/realms/$REALM" -H "Authorization: Bearer $TOKEN" | grep -q 404; then
  echo "Creating realm $REALM..."
  curl -s -o /dev/null -X POST "$KEYCLOAK_URL/admin/realms" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"realm\":\"$REALM\",\"enabled\":true,\"displayName\":\"Intent Platform\"}"
fi

# Create realm roles if missing (buyer, seller, agent, lender, inspector, admin)
for role in buyer seller agent lender inspector admin; do
  HTTP=$(curl -s -o /dev/null -w "%{http_code}" -X GET "$KEYCLOAK_URL/admin/realms/$REALM/roles/$role" -H "Authorization: Bearer $TOKEN")
  if [ "$HTTP" = "404" ]; then
    echo "Creating realm role: $role"
    curl -s -o /dev/null -X POST "$KEYCLOAK_URL/admin/realms/$REALM/roles" \
      -H "Authorization: Bearer $TOKEN" \
      -H "Content-Type: application/json" \
      -d "{\"name\":\"$role\"}"
  fi
done

echo "Creating test users (password: $TEST_PASSWORD)..."

for entry in $USERS; do
  username="${entry%%:*}"
  role="${entry##*:}"
  echo "  User: $username (role: $role)"

  # Create user (ignore 409 if already exists)
  HTTP=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$KEYCLOAK_URL/admin/realms/$REALM/users" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"$username\",\"enabled\":true,\"email\":\"$username@test.com\"}")

  if [ "$HTTP" != "201" ] && [ "$HTTP" != "409" ]; then
    echo "    Failed to create user (HTTP $HTTP). Ensure realm $REALM exists."
    continue
  fi
  if [ "$HTTP" = "409" ]; then
    echo "    (already exists)"
  fi

  # Get user id
  USER_ID=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM/users?username=$username&exact=true" \
    -H "Authorization: Bearer $TOKEN" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p' | head -1)
  if [ -z "$USER_ID" ]; then
    USER_ID=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM/users?username=$username" \
      -H "Authorization: Bearer $TOKEN" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
  fi
  if [ -z "$USER_ID" ]; then
    echo "    Could not get user id, skipping password/role."
    continue
  fi

  # Set password
  curl -s -o /dev/null -X PUT "$KEYCLOAK_URL/admin/realms/$REALM/users/$USER_ID/reset-password" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"type\":\"password\",\"value\":\"$TEST_PASSWORD\",\"temporary\":false}"

  # Get role id for realm role
  ROLE_ID=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM/roles/$role" \
    -H "Authorization: Bearer $TOKEN" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
  if [ -z "$ROLE_ID" ]; then
    echo "    Role $role not found. Create it in Keycloak: Realm roles → Create role → $role"
    continue
  fi

  # Assign realm role
  curl -s -o /dev/null -X POST "$KEYCLOAK_URL/admin/realms/$REALM/users/$USER_ID/role-mappings/realm" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "[{\"id\":\"$ROLE_ID\",\"name\":\"$role\"}]"
  echo "    OK: $username / $TEST_PASSWORD (role: $role)"
done

echo ""
echo "Done. Test logins (realm: $REALM):"
echo "  agent1 / $TEST_PASSWORD"
echo "  seller1 / $TEST_PASSWORD"
echo "  buyer1 / $TEST_PASSWORD"
echo "  lender1 / $TEST_PASSWORD"
echo "  inspector1 / $TEST_PASSWORD"
echo "  admin1 / $TEST_PASSWORD"
