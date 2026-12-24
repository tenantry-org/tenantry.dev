#!/usr/bin/env bash
# The database test the deploy job runs against the live project once it is migrated: that the schema still keeps
# customers apart (supabase/tests/database/access_boundaries.test.sql). It is the only test safe to run there. The
# others count rows, claim jobs and record real version numbers, so they fail on, or hold up, a database in use; CI has
# already run them all on a fresh database with the same migrations. Usage:
#
#   scripts/test-live-boundaries.sh --linked --project-ref <ref>    a hosted project (the password in SUPABASE_DB_PASSWORD)
#   scripts/test-live-boundaries.sh --local                         this project's local stack
set -euo pipefail

cd "$(dirname "$0")/.."
supabase test db "$@" supabase/tests/database/access_boundaries.test.sql
