# 💞 Kita Makin Kenal (MVP)

Game web berdua untuk saling mengenal pasangan. Satu pasangan = satu level bersama.

## Menjalankan
```bash
cd kita-makin-kenal
node server.js          # butuh Node 18+, tanpa npm install
# buka http://localhost:3000
```
Buka di dua browser/HP: satu orang "Buat ruang", yang lain "Gabung" pakai kode 6 huruf.

Tes (semua tanpa dependensi): `for f in tests/*.js; do node $f; done`
— `smoke.js` alur 2 pemain via API, `kitten.js` logika kitten & keaktifan, `streak.js` streak, `cat.js` validitas SVG kucing, `questions.js` kualitas bank pertanyaan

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
Tiap level punya bank 36 pertanyaan (`bank` di `questions.js`; 108 total untuk Level 1–3: 20 tebak, 8 sepakat, 8 cerita per level).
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
- **Gerbang tumbuh**: naik level butuh kitten cukup besar (`needStage` di `questions.js`): selesai Level 2 → masuk Level 3 butuh
  tahap **Anak** (120 poin); selesai Level 3 (tamat MVP) butuh **Remaja** (400 poin); Dewasa 900 poin. Level baru terbuka otomatis begitu
  skor, misi berdua, dan tahap kitten terpenuhi, termasuk kalau kitten baru cukup besar setelah misi selesai.
- **Keaktifan merawat**: tiap aksi perawatan yang berhasil memberi poin ke pemain yang melakukannya. Tab kitten menampilkan
  untuk kalian berdua: skala aktif 7 hari terakhir (Baru mulai 🌱 / Lumayan 🙂 / Rajin 💪 / Super rajin 🔥; 100 poin = bar penuh),
  jumlah aksi, kapan terakhir merawat, dan porsi kontribusi sejak awal. Aksi yang ditolak (mis. kitten masih kenyang) tidak dihitung.
  Ambang ada di `ACTIVITY_LEVELS` dan `WEEK_TARGET` di `kitten.js`.
- Tampilan kitten berupa **SVG beranimasi** (`public/cat.js` + animasi di `style.css`): napas, ekor, kedip, ekspresi per kondisi
  (senang, tidur, sakit, kotor, kebelet, lapar, ngantuk, bosan), dan penampilan per tahap (Anak pita, Remaja kalung lonceng,
  Dewasa mahkota). Kucing bereaksi saat diberi makan/diajak main dan bisa diusap. Menghormati `prefers-reduced-motion`.
- Kitten tidak pernah mati: kalau ditelantarkan ia jatuh sakit dan lemas, bisa dipulihkan di dokter.
- Konstanta laju turun/biaya ada di `kitten.js`. `KITTEN_SPEED=60 node server.js` mempercepat waktu (1 menit = 1 jam) untuk demo.

## Struktur
- `questions.js` — bank pertanyaan & misi per level (tambah pertanyaan/level di sini)
- `kitten.js` — logika kitten (murni fungsi, mudah dites)
- `streak.js` — streak berdua & penanda hari (murni fungsi)
- `server.js` — API + static server, data di `data/couples.json`
- `public/` — antarmuka (HTML/CSS/JS polos; `cat.js` = gambar kitten SVG)

## Catatan MVP
Penyimpanan berupa file JSON dan sinkronisasi lewat polling 4 detik, cukup untuk demo.
Untuk produksi: pindah ke database (Supabase/Postgres), auth yang layak, rate-limit, dan HTTPS.
