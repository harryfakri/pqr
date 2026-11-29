#!/usr/bin/env bash
# Pasang / perbarui Kita Makin Kenal sebagai layanan systemd. Jalankan sebagai root dari folder hasil unzip:
#
#   sudo bash deploy/install.sh
#
# Aman dijalankan ulang untuk memperbarui versi: kode diganti, data di /var/lib/kita tidak disentuh.
# Opsi:  SKIP_SYSTEMD=1  hanya salin berkas ke /opt (mis. kalau mau pakai pm2 atau pengelola proses lain)
set -euo pipefail

APP_DIR=/opt/kita-makin-kenal
DATA_DIR=/var/lib/kita
APP_USER=kita

say() { printf '\n==> %s\n' "$*"; }
die() { printf 'GAGAL: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "jalankan sebagai root (pakai sudo)."
command -v node >/dev/null 2>&1 || die "Node.js belum terpasang. Lihat DEPLOY.md bagian 'Pasang Node.js'."
NODE_BIN="$(command -v node)"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 18 ] || die "Node.js $(node -v) terlalu lama, butuh versi 18 atau lebih baru."

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[ -f "$SRC/server.js" ] || die "server.js tidak ditemukan di $SRC (jalankan dari folder hasil unzip)."

say "Membuat user sistem '$APP_USER' (jika belum ada)"
if ! id "$APP_USER" >/dev/null 2>&1; then
  NOLOGIN="$(command -v nologin || echo /usr/sbin/nologin)"
  useradd --system --no-create-home --shell "$NOLOGIN" "$APP_USER"
fi

say "Menyalin kode ke $APP_DIR (data tidak disentuh)"
mkdir -p "$APP_DIR"
# Kode lama dibersihkan dulu supaya berkas yang sudah dihapus di versi baru tidak tertinggal.
for item in server.js auth.js kitten.js questions.js streak.js package.json levels public deploy; do
  rm -rf -- "${APP_DIR:?}/$item"
done
for item in server.js auth.js kitten.js questions.js streak.js package.json levels public deploy; do
  [ -e "$SRC/$item" ] && cp -R -- "$SRC/$item" "$APP_DIR/$item"
done
chown -R root:root "$APP_DIR"
chmod -R go-w "$APP_DIR"

say "Menyiapkan folder data $DATA_DIR (hanya bisa dibaca user $APP_USER)"
install -d -o "$APP_USER" -g "$APP_USER" -m 0700 "$DATA_DIR"

if [ "${SKIP_SYSTEMD:-0}" = "1" ]; then
  say "SKIP_SYSTEMD=1: berkas sudah disalin. Jalankan sendiri, mis.:"
  echo "  sudo -u $APP_USER env HOST=127.0.0.1 PORT=3000 DATA_FILE=$DATA_DIR/data.json TRUST_PROXY=1 $NODE_BIN $APP_DIR/server.js"
  exit 0
fi

command -v systemctl >/dev/null 2>&1 || die "systemctl tidak ada. Pakai SKIP_SYSTEMD=1 untuk hanya menyalin berkas."

say "Memasang layanan systemd (node: $NODE_BIN)"
sed "s#^ExecStart=/usr/bin/node #ExecStart=$NODE_BIN #" "$APP_DIR/deploy/kita.service" > /etc/systemd/system/kita.service
install -m 0644 "$APP_DIR/deploy/kita-backup.service" /etc/systemd/system/kita-backup.service
install -m 0644 "$APP_DIR/deploy/kita-backup.timer" /etc/systemd/system/kita-backup.timer
systemctl daemon-reload
systemctl enable kita.service kita-backup.timer
systemctl restart kita.service
systemctl start kita-backup.timer

say "Menunggu server siap"
for _ in $(seq 1 20); do
  if "$NODE_BIN" -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
    echo "Server hidup di 127.0.0.1:3000"
    echo
    echo "Berikutnya: pasang Caddy atau Nginx untuk HTTPS (lihat DEPLOY.md bagian 'Jalur B'), lalu buka domainmu."
    exit 0
  fi
  sleep 0.5
done
echo "Server belum menjawab. Cek log:  journalctl -u kita -n 50 --no-pager" >&2
exit 1
