# 💞 Kita Makin Kenal (MVP)

Game web berdua untuk saling mengenal pasangan. Satu pasangan = satu level bersama.

## Menjalankan
```bash
cd kita-makin-kenal
node server.js          # butuh Node 18+, tanpa npm install
# buka http://localhost:3000
```
Buka di dua browser/HP: masing-masing **daftar akun** (email + kata sandi), lalu satu orang "Buat ruang berdua" dan yang lain "Gabung" pakai kode 6 huruf (atau link undangan `?kode=XXXXXX`).

Tes (semua tanpa dependensi): `npm test` (atau `node tests/run-all.js`; satu berkas: `node tests/smoke.js`)
— `smoke.js` alur 2 pemain via API, `accounts.js` daftar/masuk/keluar/sesi/pembatas, `auth.js` hash & validasi, `kitten.js` logika kitten & keaktifan, `streak.js` streak, `cat.js` validitas SVG kucing, `questions.js` kualitas bank pertanyaan, `http.js` header keamanan/health/SIGTERM, `reset-password.js` alat admin, `play.js` pra-cek permainan vs aturan server

## Pasang di server sendiri
Lihat **[DEPLOY.md](DEPLOY.md)**: dua jalur siap pakai, **Docker Compose** (HTTPS otomatis lewat Caddy) atau **systemd** (`sudo bash deploy/install.sh`),
lengkap dengan cadangan harian, alat reset kata sandi, dan daftar periksa keamanan. Server memakai `HOST`, `PORT`, `DATA_FILE`, `TRUST_PROXY`
(lihat tabel di DEPLOY.md), punya endpoint kesehatan `GET /api/health`, dan menutup diri dengan bersih saat menerima SIGTERM.

## Akun & login
- Tiap orang punya **akun sendiri** (email + kata sandi, minimal 8 karakter). Kode undangan hanya dipakai **sekali** untuk
  menghubungkan dua akun ke satu ruang; setelah itu masuk lagi cukup pakai email dan kata sandi, game langsung terbuka.
- **Keluar (logout) aman**: game, kitten, dan streak tetap tersimpan di akun. Bisa login dari beberapa perangkat sekaligus.
- Satu akun = satu ruang. "Batalkan ruang ini" hanya untuk ruang yang masih sendirian; ruang berdua belum bisa ditinggalkan sepihak
  (fitur putus/bubarkan ruang belum ada).
- Keamanan dasar: kata sandi di-hash `scrypt` (bawaan Node, per-akun salt), token sesi acak 256-bit dan **hanya hash-nya** yang disimpan,
  sesi kedaluwarsa setelah 60 hari tak dipakai (maks. 10 sesi per akun), pesan galat login sama untuk "email salah"/"sandi salah",
  pembatas percobaan (5 gagal per email per 15 menit; 10 pendaftaran per jam per IP), berkas data berizin `0600`.
  Di belakang reverse proxy set `TRUST_PROXY=1` agar IP klien dibaca dari `X-Forwarded-For`.
- **Belum ada**: reset kata sandi (butuh layanan email), verifikasi email, hapus akun, ganti nama/email/sandi.
- Format data v2 (`couples`, `accounts`, `sessions`). Berkas lama dari versi tanpa akun masih terbaca, tetapi ruangnya tidak
  bisa dibuka lagi karena belum ditautkan ke akun.

## 10 level
| Lv | Tema | Isi | Gerbang kitten |
|---|---|---|---|
| 1 🌱 | Kenalan Ulang | selera, makanan, film, kencan ideal | Bayi |
| 2 ⏰ | Kebiasaan | rutinitas, kebiasaan kecil, hal yang bikin gemas | Anak |
| 3 📸 | Masa Lalu | masa kecil, sekolah, nostalgia | Anak |
| 4 🧩 | Karakter | cara menghadapi marah, stres, senang | Anak |
| 5 💬 | Komunikasi | bahasa kasih, minta maaf, cara bertengkar yang sehat | Remaja |
| 6 🧭 | Nilai Hidup | uang, keluarga, prinsip, batasan | Remaja |
| 7 🤗 | Kedekatan | rasa aman, perhatian, kasih sayang (sopan, menghormati batasan) | Remaja |
| 8 🌅 | Mimpi Bersama | karier, tempat tinggal, keluarga, gaya hidup | Remaja |
| 9 🌪️ | Skenario Sulit | krisis, uang menipis, saling menguatkan | Remaja |
| 10 💍 | Soulmate | ujian akhir: gabungan semua tema | Dewasa |

Tiap level punya **misi dunia nyata** (mis. Level 5: latihan kalimat "Aku merasa … karena … aku butuh …"; Level 10: surat untuk kita 5 tahun lagi).
Tempo minimal: 12 pertanyaan per level dengan jatah 6/hari = 2 hari/level, jadi ≥ 20 hari untuk tamat, ditambah gerbang kitten.

## Cara main
1. Jawab pertanyaan kapan saja (mode async). Jawaban pasangan **tidak terlihat** sampai kalian berdua sudah menjawab.
2. Tipe pertanyaan: `tebak` (jawab diri sendiri + tebak pasangan), `sepakat` (pilihan sama?), `ceritakan` (teks bebas).
3. Level selesai kalau semua pertanyaan terbuka, skor kecocokan ≥ 50%, dan keduanya mencentang **Misi Dunia Nyata**.
4. Skor di bawah syarat → "Topik buat dibicarakan" lalu ulang level, pilih:
   - **pertanyaan baru** (ditarik acak dari bank, mengutamakan yang belum pernah muncul), atau
   - **pertanyaan yang sama** kalau merasa tadi belum tepat.

## Batas harian & streak berdua
- **Jatah harian**: pasangan boleh *membuka* maksimal 6 pertanyaan baru per hari (dibuka = salah satu sudah menjawab).
  Pasangan yang menjawab pertanyaan yang sudah dibuka tidak memakai jatah, jadi kalian selalu menjawab pertanyaan yang sama.
  Pertanyaan yang belum terbuka tampil 🔒 sampai besok. Satu level 12 pertanyaan = sekitar 2 hari. Ubah dengan `DAILY_QUESTION_LIMIT=8 node server.js`.
- **Hari** mengikuti WIB (`TZ_OFFSET_MIN`, default 420).
- **Streak**: satu hari dihitung kalau KEDUA pemain hadir (merawat kitten, menjawab pertanyaan, atau mencentang misi).
  Salah satu bolos sehari penuh = streak putus (rekor tetap tersimpan). Hari ini belum lengkap tidak langsung memutus streak,
  hanya ditandai "terancam".
- **Bonus streak** (sekali per milestone): 3 hari +10 🐟, 7 hari +25, 14 hari +50, 30 hari +100 (`MILESTONES` di `streak.js`).

## Bank pertanyaan
Tiap level punya bank 36 pertanyaan (20 tebak, 8 sepakat, 8 cerita), total 360 untuk 10 level. Level 1–3 ada di `questions.js`, Level 4–10 di folder `levels/` (satu berkas per level).
Tiap ronde ditarik 12: 8 tebak, 2 sepakat, 2 cerita (kuota di `ROUND`). Pertanyaan yang belum pernah muncul diutamakan, jadi
ulang level dua kali masih dapat pertanyaan baru; kalau stok baru kurang, pertanyaan lama dipakai lagi.
Menambah pertanyaan: tambahkan objek ke `bank` lalu jalankan `node tests/questions.js` (cek id/teks ganda, 4 pilihan unik, ukuran bank).

## 🐱 Kitten bersama (ala Tamagotchi)
Tiap pasangan punya satu kitten (tab "Kitten"). Status turun seiring waktu nyata: kenyang, senang, energi, kebelet, sehat.
- Aksi: kasih makan (kibble gratis / ikan 3 🐟), main, tidur/bangun, toilet, bersihkan, dokter kalau sakit.
- Main di waktu berdekatan dengan pasangan (15 menit) = bonus kompak.
- 🐟 didapat dari pertanyaan yang terbuka (+5, sekali per pertanyaan) dan naik level (+30). Mulai dengan 20 🐟. Naik level memberi 30 poin tumbuh; sisanya dari perawatan (±2 poin per aksi).
- Kitten tumbuh (Bayi → Anak → Remaja → Dewasa) lewat poin dari perawatan dan naik level.
- **Satu kitten per pasangan**, dirawat berdua. Ia lahir tanpa nama; nama baru sah kalau kalian berdua sepakat
  (usulkan nama yang sama, atau tekan "Setuju" pada usulan pasangan). Ganti nama juga harus disepakati berdua.
- **Gerbang tumbuh**: menyelesaikan level butuh kitten cukup besar (`needStage` di tiap level): Level 1 bebas; Level 2–4 butuh tahap
  **Anak** (120 poin, jadi masuk Level 3 butuh Anak); Level 5–9 butuh **Remaja** (400 poin); Level 10 (tamat) butuh **Dewasa** (900 poin). Level baru terbuka otomatis begitu
  skor, misi berdua, dan tahap kitten terpenuhi, termasuk kalau kitten baru cukup besar setelah misi selesai.
- **Keaktifan merawat**: tiap aksi perawatan yang berhasil memberi poin ke pemain yang melakukannya. Tab kitten menampilkan
  untuk kalian berdua: skala aktif 7 hari terakhir (Baru mulai 🌱 / Lumayan 🙂 / Rajin 💪 / Super rajin 🔥; 100 poin = bar penuh),
  jumlah aksi, kapan terakhir merawat, dan porsi kontribusi sejak awal. Aksi yang ditolak (mis. kitten masih kenyang) tidak dihitung.
  Ambang ada di `ACTIVITY_LEVELS` dan `WEEK_TARGET` di `kitten.js`.
- Tampilan kitten berupa **SVG beranimasi** (`public/cat.js` + animasi di `style.css`): napas, ekor, kedip, ekspresi per kondisi
  (senang, tidur, sakit, kotor, kebelet, lapar, ngantuk, bosan), dan penampilan per tahap (Anak pita, Remaja kalung lonceng,
  Dewasa mahkota). Kucing bereaksi saat diberi makan/diajak main dan bisa diusap. Menghormati `prefers-reduced-motion`.
- **Permainan perawatan** (`public/play.js`, `public/play-care.js`): tiap aksi punya permainan sentuh, bukan sekadar klik:
  makan (seret kibble/ikan ke mulut, mulut membuka saat makanan mendekat), main (kejar bola benang: geser atau ketuk lantai),
  tidur dan toilet (ketuk lantai menuntun kitten ke bantal / litter box), bersihkan (sabun, gosok sampai berbusa, bilas dengan shower,
  handuk, pengering), dokter (drh. Ayu: stetoskop lalu suntik). Ini **hanya tampilan**: setelah selesai (atau "Lewati permainan")
  aplikasi memanggil `POST /api/kitten/act` yang sama seperti sebelumnya, jadi aturan, hasil, dan data tidak berubah. Pra-cek
  `blockedReason` mencegah pemain main dulu lalu ditolak server; kesesuaiannya dengan aturan server dites di `tests/play.js`
  (42.000 kombinasi acak). "Bangunkan" tetap satu klik.
- Kitten tidak pernah mati: kalau ditelantarkan ia jatuh sakit dan lemas, bisa dipulihkan di dokter.
- Konstanta laju turun/biaya ada di `kitten.js`. `KITTEN_SPEED=60 node server.js` mempercepat waktu (1 menit = 1 jam) untuk demo.

## Struktur
- `questions.js` — bank pertanyaan & misi per level (tambah pertanyaan/level di sini)
- `kitten.js` — logika kitten (murni fungsi, mudah dites)
- `streak.js` — streak berdua & penanda hari (murni fungsi)
- `auth.js` — hash kata sandi, validasi, token sesi, pembatas percobaan
- `server.js` — API + static server, data di `data/couples.json`
- `public/` — antarmuka (HTML/CSS/JS polos; `cat.js` = gambar kitten SVG)

## Catatan MVP
Penyimpanan berupa file JSON dan sinkronisasi lewat polling 4 detik, cukup untuk demo.
Untuk produksi: pindah ke database (Supabase/Postgres), auth yang layak, rate-limit, dan HTTPS.
