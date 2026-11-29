# 💞 Kita Makin Kenal (MVP)

Game web berdua untuk saling mengenal pasangan. Satu pasangan = satu level bersama.

## Menjalankan
```bash
cd kita-makin-kenal
node server.js          # butuh Node 18+, tanpa npm install
# buka http://localhost:3000
```
Buka di dua browser/HP: satu orang "Buat ruang", yang lain "Gabung" pakai kode 6 huruf.

Tes alur penuh (2 pemain, Level 1–3): `node tests/smoke.js`

## Cara main
1. Jawab pertanyaan kapan saja (mode async). Jawaban pasangan **tidak terlihat** sampai kalian berdua sudah menjawab.
2. Tipe pertanyaan: `tebak` (jawab diri sendiri + tebak pasangan), `sepakat` (pilihan sama?), `ceritakan` (teks bebas).
3. Level selesai kalau semua pertanyaan terbuka, skor kecocokan ≥ 50%, dan keduanya mencentang **Misi Dunia Nyata**.
4. Skor di bawah syarat → "Topik buat dibicarakan" lalu ulang level, pilih:
   - **pertanyaan baru** (ditarik acak dari bank, mengutamakan yang belum pernah muncul), atau
   - **pertanyaan yang sama** kalau merasa tadi belum tepat.

## Bank pertanyaan
Tiap level punya bank 18 pertanyaan (`bank` di `questions.js`). Tiap ronde ditarik 6: 4 tebak, 1 sepakat, 1 cerita
(kuota di `ROUND`). Kalau stok yang belum pernah muncul kurang, pertanyaan lama dipakai lagi.

## Struktur
- `questions.js` — bank pertanyaan & misi per level (tambah pertanyaan/level di sini)
- `server.js` — API + static server, data di `data/couples.json`
- `public/` — antarmuka (HTML/CSS/JS polos)

## Catatan MVP
Penyimpanan berupa file JSON dan sinkronisasi lewat polling 4 detik, cukup untuk demo.
Untuk produksi: pindah ke database (Supabase/Postgres), auth yang layak, rate-limit, dan HTTPS.
