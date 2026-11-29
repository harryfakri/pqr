#!/usr/bin/env bash
# Cadangkan berkas data (akun + game). Aman dijalankan saat server hidup: aplikasi menulis data
# dengan cara atomik (tulis berkas sementara lalu rename), jadi salinan selalu utuh.
#
#   DATA_FILE   berkas yang dicadangkan   (default /var/lib/kita/data.json)
#   BACKUP_DIR  tujuan cadangan           (default /var/backups/kita)
#   KEEP_DAYS   simpan berapa hari        (default 30)
set -euo pipefail

SRC="${DATA_FILE:-/var/lib/kita/data.json}"
DEST="${BACKUP_DIR:-/var/backups/kita}"
KEEP_DAYS="${KEEP_DAYS:-30}"

if [ ! -f "$SRC" ]; then
  echo "Berkas data tidak ditemukan: $SRC" >&2
  exit 1
fi

umask 077 # cadangan berisi hash kata sandi, jangan bisa dibaca user lain
mkdir -p -- "$DEST"
OUT="$DEST/kita-$(date +%Y%m%d-%H%M%S).json"

cp -- "$SRC" "$OUT"

# Pastikan salinan benar-benar JSON yang valid sebelum dianggap berhasil.
if ! node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$OUT" 2>/dev/null; then
  rm -f -- "$OUT"
  echo "Salinan tidak valid (bukan JSON utuh), cadangan dibatalkan." >&2
  exit 1
fi

gzip -9 -- "$OUT"
find "$DEST" -maxdepth 1 -type f -name 'kita-*.json.gz' -mtime +"$KEEP_DAYS" -delete
echo "Cadangan tersimpan: $OUT.gz"
