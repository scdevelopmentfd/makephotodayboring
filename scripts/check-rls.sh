#!/usr/bin/env bash
# Applies the migration to a throwaway database and checks Row Level Security.
# Usage: DATABASE_URL=postgres://postgres:postgres@localhost:5432/mpdb bash scripts/check-rls.sh
set -euo pipefail
if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required" >&2
  exit 1
fi
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/rls-harness.sql
echo "RLS smoke test passed"
