#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

node scripts/check-node.js

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

run_supabase() {
  if ! command -v supabase >/dev/null 2>&1; then
    echo "Supabase CLI is not installed or not in PATH." >&2
    echo "Install it from https://supabase.com/docs/guides/local-development/cli/getting-started" >&2
    exit 1
  fi

  supabase "$@"
}

run_migrate() {
  run_supabase db push
}

run_ingest() {
  pnpm exec tsx --eval "import { ingestDatabase } from './src/lib/db/ingestion.ts'; void (async () => { await ingestDatabase(); })().catch((error) => { console.error(error); process.exit(1); });"
}

COMMAND="${1:-setup-and-ingest}"

case "$COMMAND" in
  migrate)
    run_migrate
    ;;
  ingest)
    run_ingest
    ;;
  setup | setup-and-ingest | reset)
    run_migrate
    run_ingest
    ;;
  status)
    run_supabase migration list
    ;;
  migration:new)
    if [[ -z "${2:-}" ]]; then
      echo "Usage: scripts/db.sh migration:new <name>" >&2
      exit 1
    fi
    run_supabase migration new "$2"
    ;;
  *)
    echo "Unknown command: $COMMAND" >&2
    echo "Expected one of: migrate | ingest | setup | setup-and-ingest | reset | status | migration:new" >&2
    exit 1
    ;;
esac
