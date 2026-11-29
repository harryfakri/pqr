'use strict';
// Alat admin: reset kata sandi akun, karena belum ada reset lewat email.
//
//   !! HENTIKAN SERVER DULU. Server menyimpan data di memori; kalau ia hidup saat berkas diubah,
//      perubahan ini bisa tertimpa dan sesi lama tetap hidup.
//
//   Lihat akun:   DATA_FILE=/var/lib/kita/data.json node deploy/reset-password.js --list
//   Reset sandi:  read -rsp "Sandi baru: " NEW_PASSWORD; export NEW_PASSWORD
//                 DATA_FILE=/var/lib/kita/data.json node deploy/reset-password.js email@contoh.com
//
// Sandi dibaca dari variabel NEW_PASSWORD (bukan argumen) agar tidak tersimpan di riwayat shell / daftar proses.
// Semua sesi login akun itu dihapus, dan berkas data lama dicadangkan dulu sebagai <berkas>.bak-<waktu>.
const fs = require('node:fs');
const path = require('node:path');
const Auth = require('../auth');

const FILE = process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'couples.json');
const die = (msg) => { console.error(`GAGAL: ${msg}`); process.exit(1); };

let db;
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { die(`tidak bisa membaca ${FILE} (${e.code || e.message})`); }
if (db.version !== 2 || !db.accounts) die('berkas data tidak berformat akun (v2).');

const arg = process.argv[2];
if (!arg) die('pakai: node deploy/reset-password.js <email>   atau   --list');

if (arg === '--list') {
  const rows = Object.values(db.accounts).map((a) => ({ nama: a.name, email: a.email, ruang: a.coupleCode || '-', daftar: new Date(a.createdAt).toISOString().slice(0, 10) }));
  console.table(rows);
  console.log(`${rows.length} akun`);
  process.exit(0);
}

(async () => {
  const email = Auth.normalizeEmail(arg);
  const account = Object.values(db.accounts).find((a) => a.email === email);
  if (!account) die(`akun dengan email ${email} tidak ditemukan. Cek dengan --list.`);

  const pw = process.env.NEW_PASSWORD;
  const err = Auth.passwordError(pw);
  if (err) die(`${err} (isi lewat variabel NEW_PASSWORD).`);

  const backup = `${FILE}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  fs.copyFileSync(FILE, backup, fs.constants.COPYFILE_EXCL);
  fs.chmodSync(backup, 0o600);

  account.pass = await Auth.hashPassword(pw);
  let revoked = 0;
  for (const [h, s] of Object.entries(db.sessions || {})) if (s.accountId === account.id) { delete db.sessions[h]; revoked++; }

  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
  console.log(`Kata sandi ${account.email} (${account.name}) sudah diganti. ${revoked} sesi login dihapus.`);
  console.log(`Cadangan berkas lama: ${backup}`);
  console.log('Nyalakan lagi servernya, lalu minta yang bersangkutan masuk dengan sandi baru.');
})().catch((e) => die(e.message));
