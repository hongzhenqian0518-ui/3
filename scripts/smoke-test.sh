#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:3000}"

echo "[smoke] health check homepage"
curl -fsS "$BASE_URL/" >/dev/null

echo "[smoke] public assets endpoint"
curl -fsS "$BASE_URL/api/assets?page=1&pageSize=5" >/dev/null

echo "[smoke] non-admin should not access admin list without auth"
status_code="$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/admin/assets/pending")"
if [[ "$status_code" != "401" && "$status_code" != "403" ]]; then
  echo "unexpected status code for admin endpoint: $status_code"
  exit 1
fi

echo "[smoke] passed"
