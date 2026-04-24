#!/usr/bin/env bash
set -euo pipefail

DB_PATH="${1:-prisma/dev.db}"
BACKUP_DIR="${2:-backups}"
STAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"
cp "$DB_PATH" "$BACKUP_DIR/dev_${STAMP}.db"
echo "Backup created: $BACKUP_DIR/dev_${STAMP}.db"
