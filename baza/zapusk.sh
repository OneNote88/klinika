#!/bin/sh
set -e
if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL is empty"
  exit 1
fi
count=$(psql "$DATABASE_URL" -tAc "SELECT count(*) FROM users" 2>/dev/null || echo missing)
count=$(echo "$count" | tr -d '[:space:]')
if [ "$count" = "missing" ] || [ "$count" = "0" ]; then
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /app/baza/init/oblako.sql
fi
cd /app/backend
exec node server/server.js
