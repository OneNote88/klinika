#!/bin/sh
set -e
if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL is empty"
  exit 1
fi
exists=$(psql "$DATABASE_URL" -tAc "SELECT to_regclass('public.users')")
if [ "$exists" != "users" ]; then
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /app/baza/init/oblako.sql
fi
cd /app/backend
exec node server/server.js
