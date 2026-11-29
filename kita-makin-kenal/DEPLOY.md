# Pasang di server sendiri

Dua jalur, pilih salah satu:

| | **Jalur A: Docker Compose** | **Jalur B: systemd (tanpa Docker)** |
|---|---|---|
| Cocok untuk | paling gampang, HTTPS otomatis | server yang sudah punya Nginx/Caddy, atau tidak mau Docker |
| Yang dipasang | Docker | Node.js 18+, Caddy atau Nginx |
| Perintah utama | `docker compose up -d --build` | `sudo bash deploy/install.sh` |

Kebutuhan umum: server Linux (VPS 1 vCPU / 512 MB RAM sudah cukup), **domain** yang diarahkan ke IP server, dan port **80 + 443** terbuka.
Aplikasi tidak butuh database dan tidak punya dependensi npm.

> ### Status pengujian (jujur)
> **Sudah dites** (di sandbox saat paket ini dibuat): seluruh tes otomatis; `install.sh` (mode `SKIP_SYSTEMD=1`); server berjalan sebagai user non-root
> yang hanya bisa menulis ke folder datanya; health check; penutupan bersih lewat SIGTERM; skrip cadangan (termasuk menolak salinan rusak dan
> membersihkan cadangan lama); alat reset sandi; header keamanan/CSP di browser; `docker-compose.yml` lolos validasi.
>
> **Belum bisa dites di sana** (tidak ada Docker daemon, systemd, atau domain): build image Docker sungguhan, menjalankan unit systemd,
> konfigurasi Caddy/Nginx, dan sertifikat HTTPS. Isinya mengikuti pola standar, tapi kalau ada galat saat pertama kali, lihat bagian
> **Kalau ada masalah** di bawah, atau kirim pesan galatnya ke aku.

---

## 0. Persiapan (dua jalur)

1. **DNS**: buat *A record* `kita.contohmu.com` → IP server (dan *AAAA* kalau pakai IPv6). Tunggu beberapa menit sampai aktif.
2. **Firewall** (Ubuntu/Debian, `ufw`). Izinkan SSH **dulu** supaya tidak terkunci:
   ```bash
   sudo ufw allow OpenSSH
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw enable
   ```
   Port 3000 (port aplikasi) **jangan** dibuka ke luar.
3. Unggah zip ke server lalu buka:
   ```bash
   unzip kita-makin-kenal.zip
   cd kita-makin-kenal
   ```

---

## Jalur A: Docker Compose

```bash
# 1) Pasang Docker (kalau belum): https://docs.docker.com/engine/install/
curl -fsSL https://get.docker.com | sudo sh

# 2) Isi domain
cp .env.example .env
nano .env                      # ganti DOMAIN=kita.contoh.com dengan domainmu

# 3) Jalankan
sudo docker compose up -d --build
sudo docker compose ps         # app harus "healthy", caddy "running"
sudo docker compose logs -f app
```
Buka `https://domainmu`. Caddy mengurus sertifikat HTTPS sendiri (butuh DNS sudah benar dan port 80/443 terbuka).

- Data ada di volume Docker `kita-data` (file `/data/data.json` di dalam kontainer). **Jangan** jalankan `docker compose down -v`, itu menghapus volume.
- Berhenti / mulai: `docker compose stop` / `docker compose start`. Restart otomatis saat server reboot sudah diatur (`restart: unless-stopped`).

**Cadangan (Docker)**
```bash
sudo docker compose cp app:/data/data.json ./cadangan-$(date +%F).json
```
Jadwalkan dengan `crontab -e`, mis. tiap hari 03:30 (ganti `/path/ke/kita-makin-kenal`):
```
30 3 * * * cd /path/ke/kita-makin-kenal && docker compose cp app:/data/data.json /var/backups/kita-$(date +\%F).json
```

**Pulihkan dari cadangan (Docker)**
```bash
sudo docker compose stop app
sudo docker compose run --rm --no-deps -u root -v "$PWD":/backup app sh -c \
  'cp /backup/cadangan-2026-01-01.json /data/data.json && chown node:node /data/data.json && chmod 600 /data/data.json'
sudo docker compose start app
```

**Reset kata sandi pengguna (Docker)**
```bash
sudo docker compose stop app
read -rsp "Sandi baru: " NEW_PASSWORD; echo; export NEW_PASSWORD
sudo -E docker compose run --rm --no-deps -e NEW_PASSWORD app node deploy/reset-password.js email@contoh.com
# lihat daftar akun:  sudo docker compose run --rm --no-deps app node deploy/reset-password.js --list
sudo docker compose start app
```

**Perbarui versi (Docker)**: ganti isi folder dengan zip baru (berkas `.env` dipertahankan), lalu `sudo docker compose up -d --build`. Data aman di volume; pengguna tetap login.

---

## Jalur B: systemd (tanpa Docker)

### B1. Pasang Node.js (versi 18 atau lebih baru)
```bash
node -v        # kalau sudah v18+ (mis. v22), lewati langkah ini
```
Cara termudah di Debian/Ubuntu: `sudo apt update && sudo apt install -y nodejs` (cukup kalau hasilnya v18+).
Kalau versinya lebih lama, pasang dari NodeSource: https://github.com/nodesource/distributions

### B2. Pasang aplikasi
```bash
sudo bash deploy/install.sh
```
Skrip ini: membuat user sistem `kita`, menyalin kode ke `/opt/kita-makin-kenal` (milik root, hanya-baca untuk aplikasi), menyiapkan
`/var/lib/kita` untuk data (izin 700), memasang layanan `kita` + timer cadangan harian, lalu menyalakannya dan mengecek `/api/health`.
Aplikasi mendengarkan di `127.0.0.1:3000` saja (tidak terlihat dari luar).

### B3. Pasang HTTPS (pilih satu)

**Caddy (paling ringkas, sertifikat otomatis)**: pasang Caddy mengikuti panduan resmi https://caddyserver.com/docs/install lalu:
```bash
sudo cp deploy/Caddyfile.host /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile          # ganti kita.contoh.com dengan domainmu
sudo systemctl reload caddy
```

**Nginx + Certbot**:
```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/kita
sudo nano /etc/nginx/sites-available/kita      # ganti kita.contoh.com
sudo ln -s /etc/nginx/sites-available/kita /etc/nginx/sites-enabled/kita
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d kita.contoh.com
```
> Di konfigurasi Nginx, baris `proxy_set_header X-Forwarded-For $remote_addr;` **jangan diubah** ke `$proxy_add_x_forwarded_for`.
> Kalau diubah, pengguna bisa memalsukan IP dan menghindari pembatas percobaan login.

### B4. Perintah sehari-hari
```bash
sudo systemctl status kita            # status
journalctl -u kita -f                 # log langsung
sudo systemctl restart kita
curl -s http://127.0.0.1:3000/api/health      # harus {"ok":true}
```

**Cadangan (systemd)**: timer harian sudah aktif (03:30, simpan 30 hari di `/var/backups/kita`, dikompres, izin 600).
```bash
sudo systemctl list-timers kita-backup.timer      # jadwal berikutnya
sudo systemctl start kita-backup.service          # cadangkan sekarang
ls -l /var/backups/kita
```
Cadangan masih di server yang sama. Salin juga ke tempat lain, mis. `rsync -a /var/backups/kita/ user@server-lain:/backup/kita/`.

**Pulihkan (systemd)**
```bash
sudo systemctl stop kita
sudo bash -c 'zcat /var/backups/kita/kita-XXXXXXXX-XXXXXX.json.gz > /var/lib/kita/data.json'
sudo chown kita:kita /var/lib/kita/data.json && sudo chmod 600 /var/lib/kita/data.json
sudo systemctl start kita
```

**Reset kata sandi pengguna (systemd)**
```bash
sudo systemctl stop kita
read -rsp "Sandi baru: " NEW_PASSWORD; echo
sudo -u kita env NEW_PASSWORD="$NEW_PASSWORD" DATA_FILE=/var/lib/kita/data.json node /opt/kita-makin-kenal/deploy/reset-password.js email@contoh.com
# lihat daftar akun:  sudo -u kita env DATA_FILE=/var/lib/kita/data.json node /opt/kita-makin-kenal/deploy/reset-password.js --list
sudo systemctl start kita
```

**Perbarui versi**: unzip versi baru di folder lain, masuk ke folder itu, lalu `sudo bash deploy/install.sh` lagi. Kode diganti, data tidak disentuh, layanan di-restart, pengguna tetap login.

---

## Pengaturan (environment)

| Variabel | Default | Fungsi |
|---|---|---|
| `HOST` | `0.0.0.0` (systemd: `127.0.0.1`) | alamat yang didengarkan |
| `PORT` | `3000` | port aplikasi |
| `DATA_FILE` | `data/couples.json` (systemd: `/var/lib/kita/data.json`) | lokasi berkas data |
| `TRUST_PROXY` | tidak aktif (**sudah `1`** di paket ini) | baca IP klien dari `X-Forwarded-For`. **Wajib `1` di belakang proxy**; tanpa itu semua pengguna terlihat dari IP proxy dan pembatas login/daftar mengunci semua orang sekaligus |
| `DAILY_QUESTION_LIMIT` | `6` | jatah pertanyaan baru per pasangan per hari |
| `TZ_OFFSET_MIN` | `420` (WIB) | zona waktu untuk "hari" dan streak (menit dari UTC) |
| `KITTEN_SPEED` | `1` | **jangan diubah di server sungguhan**; mempercepat waktu kitten, hanya untuk demo |

Jalur systemd: taruh pengaturan tambahan di `/etc/kita-makin-kenal.env` (format `NAMA=nilai` per baris), lalu `sudo systemctl restart kita`.
Jalur Docker: lewat `.env` (`DAILY_QUESTION_LIMIT`, `TZ_OFFSET_MIN`).

---

## Keamanan: daftar periksa

- [ ] Hanya port 80/443 (dan SSH) terbuka. Port 3000 tidak terjangkau dari internet.
- [ ] HTTPS aktif. Tanpa HTTPS, kata sandi dan token login lewat jaringan tanpa enkripsi.
- [ ] Login SSH memakai kunci (bukan kata sandi), sistem rutin diperbarui (`unattended-upgrades`).
- [ ] Cadangan ikut disalin ke tempat **lain**, dan dicoba dipulihkan sekali sebelum benar-benar dibutuhkan.
- [ ] Berkas data dan cadangan berisi **email, hash kata sandi, dan jawaban pribadi pengguna**. Jaga izin aksesnya, dan beri tahu pengguna bahwa data disimpan di servermu.
- [ ] Aplikasi dijalankan **hanya satu proses/satu salinan** (data disimpan di satu berkas; jangan dijalankan di beberapa mesin sekaligus).

Sudah dibawa aplikasi: kata sandi di-hash `scrypt`, token sesi hanya disimpan sebagai hash, pembatas percobaan login/daftar, header keamanan (CSP ketat, anti-iframe, `nosniff`), berkas data izin 600, proses non-root dengan sistem berkas hanya-baca kecuali folder data.

## Batasan yang perlu diketahui
- Tidak ada **reset sandi lewat email** (pakai alat admin di atas), **verifikasi email**, atau **hapus akun** lewat aplikasi.
- Penyimpanan berupa satu berkas JSON: cocok untuk puluhan sampai ratusan pasangan. Kalau jauh lebih ramai, pindahkan ke database.
- Ruang berdua belum bisa ditinggalkan sepihak (belum ada fitur putus/bubarkan ruang).

---

## Kalau ada masalah

| Gejala | Kemungkinan penyebab dan cara cek |
|---|---|
| Browser: **502 Bad Gateway** | aplikasi mati. Systemd: `journalctl -u kita -n 50`; Docker: `docker compose logs app`. Cek `curl http://127.0.0.1:3000/api/health` (systemd) |
| **HTTPS tidak jadi / sertifikat gagal** | DNS belum mengarah ke IP server, atau port 80/443 tertutup (cek `ufw status` dan firewall penyedia VPS). Log: `docker compose logs caddy` / `journalctl -u caddy` |
| **"Terlalu banyak percobaan"** muncul untuk semua orang | `TRUST_PROXY=1` tidak aktif, atau proxy tidak meneruskan `X-Forwarded-For`. Cek bagian Pengaturan |
| Systemd: `status=203/EXEC` | lokasi `node` salah di `/etc/systemd/system/kita.service`. Cek `which node`, ubah baris `ExecStart`, lalu `sudo systemctl daemon-reload && sudo systemctl restart kita` |
| Systemd: node dipasang via `nvm` di folder home | tidak akan jalan (`ProtectHome=true`). Pasang Node lewat apt/NodeSource atau salin biner ke `/usr/local` |
| `EADDRINUSE` (port dipakai) | ada proses lain di port 3000. Ubah `PORT` di `/etc/kita-makin-kenal.env` (dan konfigurasi proxy), atau hentikan proses itu |
| `EACCES` saat menyimpan data | folder/berkas data bukan milik user `kita`: `sudo chown -R kita:kita /var/lib/kita` |
| Pengguna lupa kata sandi | pakai alat reset sandi di atas |

## Isi paket
```
kita-makin-kenal/
├── server.js auth.js kitten.js questions.js streak.js levels/   kode server
├── public/                                                      antarmuka (HTML/CSS/JS)
├── tests/                                                       tes otomatis (npm test)
├── Dockerfile  docker-compose.yml  .env.example  .dockerignore  jalur Docker
├── deploy/
│   ├── install.sh  kita.service                                 jalur systemd
│   ├── kita-backup.service  kita-backup.timer  backup.sh        cadangan harian
│   ├── Caddyfile.docker  Caddyfile.host  nginx.conf.example     HTTPS / reverse proxy
│   └── reset-password.js                                        alat admin
├── DEPLOY.md  README.md
└── package.json
```
