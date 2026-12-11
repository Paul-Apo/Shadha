#!/usr/bin/env bash
# Runs the database tests against the local Supabase started with `pnpm db:start`.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

if ! status="$(pnpm exec supabase status -o env 2>/dev/null)"; then
  echo "Local Supabase isn't running. Start it with: pnpm db:start"
  exit 1
fi

read_var() {
  local line
  line="$(grep -E "^$1=" <<<"$status" | head -n 1)" || true
  line="${line#*=}"
  line="${line#\"}"
  echo "${line%\"}"
}

SUPABASE_URL="$(read_var API_URL)"
SUPABASE_ANON_KEY="$(read_var PUBLISHABLE_KEY)"
SUPABASE_SERVICE_ROLE_KEY="$(read_var SECRET_KEY)"
export SUPABASE_URL SUPABASE_ANON_KEY SUPABASE_SERVICE_ROLE_KEY

if [[ -z "$SUPABASE_URL" || -z "$SUPABASE_ANON_KEY" || -z "$SUPABASE_SERVICE_ROLE_KEY" ]]; then
  echo "Couldn't read the local Supabase URL and keys from 'supabase status'."
  exit 1
fi

# Build the packages the API depends on, so the tests run against current code.
pnpm exec turbo run build --filter=@shada/api^... --output-logs=errors-only
pnpm --filter @shada/api test:db
