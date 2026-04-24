#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

echo "[1/4] prepare fixture files"
mkdir -p data/private/icon/2026-04-16/asset_pending_001
mkdir -p data/public/icon/2026-04-16/asset_published_001
mkdir -p data/private/icon/2026-04-16/asset_rejected_001

cat > data/private/icon/2026-04-16/asset_pending_001/preview.svg <<'EOF'
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#fde68a"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" font-size="24">PENDING</text></svg>
EOF
cat > data/public/icon/2026-04-16/asset_published_001/preview.svg <<'EOF'
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#93c5fd"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" font-size="24">PUBLISHED</text></svg>
EOF
cat > data/private/icon/2026-04-16/asset_rejected_001/preview.svg <<'EOF'
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#fca5a5"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" font-size="24">REJECTED</text></svg>
EOF

echo "AI-MOCK" > data/private/icon/2026-04-16/asset_pending_001/source.ai
echo "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><circle cx='16' cy='16' r='12' fill='black'/></svg>" > data/private/icon/2026-04-16/asset_pending_001/source.svg
echo "PNG-MOCK" > data/private/icon/2026-04-16/asset_pending_001/source.png
echo "AI-MOCK" > data/public/icon/2026-04-16/asset_published_001/source.ai
echo "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><rect width='24' height='24' x='4' y='4' fill='black'/></svg>" > data/public/icon/2026-04-16/asset_published_001/source.svg
echo "PNG-MOCK" > data/public/icon/2026-04-16/asset_published_001/source.png
echo "AI-MOCK" > data/private/icon/2026-04-16/asset_rejected_001/source.ai
echo "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><path d='M4 4 L28 28 M28 4 L4 28' stroke='black'/></svg>" > data/private/icon/2026-04-16/asset_rejected_001/source.svg
echo "PNG-MOCK" > data/private/icon/2026-04-16/asset_rejected_001/source.png

echo "[2/4] apply seed SQL"
npx prisma db execute --file scripts/reset-and-seed.sql --schema prisma/schema.prisma

echo "[3/4] print quick counts"
sqlite3 prisma/dev.db "select 'users', count(*) from User union all select 'assets', count(*) from Asset union all select 'favorites', count(*) from Favorite;"

echo "[4/4] done"
