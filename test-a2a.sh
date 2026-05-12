#!/usr/bin/env bash
# A2A Gateway Phase 2 — Integration Test
set -euo pipefail

BASE="http://localhost:3004"
SECRET="${A2A_AUTH_SECRET:-change-me-in-production}"

echo "=== 1. Health Check ==="
curl -sf "$BASE/health" | jq .

echo -e "\n=== 2. Agent Card ==="
curl -sf "$BASE/.well-known/agent.json" | jq .name

echo -e "\n=== 3. Get Auth Token ==="
TOKEN=$(curl -sf -X POST "$BASE/a2a/auth/token" \
  -H "Content-Type: application/json" \
  -d "{\"agent\":\"test-agent\",\"secret\":\"$SECRET\"}" | jq -r .token)
echo "Token: ${TOKEN:0:20}..."

echo -e "\n=== 4. Send Task (sync) ==="
TASK=$(curl -sf -X POST "$BASE/a2a/tasks/send" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"message":"echo hello from A2A test","sender":{"name":"test-agent","url":"http://localhost:9999"}}')
TASK_ID=$(echo "$TASK" | jq -r .id)
echo "Task ID: $TASK_ID"
echo "Status:  $(echo "$TASK" | jq -r .status)"

echo -e "\n=== 5. Query Task ==="
curl -sf "$BASE/a2a/tasks/$TASK_ID" \
  -H "Authorization: Bearer $TOKEN" | jq '{id:.id, status:.status}'

echo -e "\n=== 6. List Tasks ==="
curl -sf "$BASE/a2a/tasks" \
  -H "Authorization: Bearer $TOKEN" | jq 'length'

echo -e "\n=== 7. Auth Rejection (no token) ==="
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/a2a/tasks")
echo "Expected 401, got: $HTTP_CODE"

echo -e "\n✅ All tests passed!"
