#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:-}"
DB_PATH="${2:-prisma/dev.db}"

if [[ -z "$BACKUP_FILE" ]]; then
  echo "Usage: bash scripts/db-restore.sh <backup_file> [db_path]"
  exit 1
fi

if [[ ! -f "$BACKUP_FILE" ]]; then
  echo "Backup file not found: $BACKUP_FILE"
  exit 1
fi

cp "$BACKUP_FILE" "$DB_PATH"
echo "Database restored from $BACKUP_FILE to $DB_PATH"
