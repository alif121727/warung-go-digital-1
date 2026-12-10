#!/usr/bin/env bash
# Cadangkan data sinkron. Jalankan dari folder sinkron/.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
TUJUAN="${1:-$DIR/cadangan}"
mkdir -p "$TUJUAN"
NAMA="data-$(date +%F-%H%M).tgz"
if docker compose -f "$DIR/docker-compose.yml" exec -T server true >/dev/null 2>&1; then
  docker compose -f "$DIR/docker-compose.yml" exec -T server tar czf - -C /app data > "$TUJUAN/$NAMA"
else
  tar czf "$TUJUAN/$NAMA" -C "$DIR" data
fi
echo "Cadangan: $TUJUAN/$NAMA"
find "$TUJUAN" -name 'data-*.tgz' -mtime +14 -delete
