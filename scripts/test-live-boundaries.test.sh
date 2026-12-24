#!/usr/bin/env bash
# Checks that the deploy job's database test (test-live-boundaries.sh) passes on a project with customers, payments,
# waiting jobs and releases in it: a test that needs an empty database would fail every deploy after the first sale,
# with the migrations already applied. Resets the local database before and after. Run from anywhere with this project's
# local stack running (`supabase db start`).
set -euo pipefail

cd "$(dirname "$0")/.."
trap 'supabase db reset --local >/dev/null' EXIT
supabase db reset --local >/dev/null
supabase test db --local supabase/live-tests/rows.sql
bash scripts/test-live-boundaries.sh --local
