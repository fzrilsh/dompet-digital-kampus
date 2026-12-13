#!/bin/sh
set -e

if [ "$MIGRATE_ON_STARTUP" = "true" ]; then
  if ! npx prisma migrate deploy; then
    echo "Gagal menjalankan migration. Cek DATABASE_URL di .env: host harus db, lalu user, password, dan nama database harus sama dengan POSTGRES_USER, POSTGRES_PASSWORD, dan POSTGRES_DB." >&2
    exit 1
  fi
fi

if [ "$SEED_ON_STARTUP" = "true" ]; then
  if ! npx prisma db seed; then
    echo "Gagal menjalankan seed. Pastikan migration berhasil dan DATABASE_URL di .env benar." >&2
    exit 1
  fi
fi

exec node dist/server.js
