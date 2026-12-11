#!/bin/sh
set -e
if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL is empty"
  exit 1
fi

ok=0
i=0
while [ "$i" -lt 10 ]; do
  if psql "$DATABASE_URL" -tAc "SELECT 1" >/dev/null 2>&1; then
    ok=1
    break
  fi
  i=$((i + 1))
  sleep 3
done
if [ "$ok" != "1" ]; then
  echo "База не отвечает, существующие данные не стираются"
  exit 1
fi

exists=$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -tAc "SELECT to_regclass('public.users')")
exists=$(echo "$exists" | tr -d '[:space:]')
if [ -z "$exists" ]; then
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /app/baza/init/oblako.sql
fi

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE TABLE IF NOT EXISTS rezervnye_kopii (imya text PRIMARY KEY, sozdano timestamptz NOT NULL DEFAULT now(), telo jsonb NOT NULL);"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /app/baza/skripty/uslugi-vrachi.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /app/baza/skripty/dorabotka.sql

cd /app/backend
exec node server/server.js
