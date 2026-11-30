'use strict';
// Jalankan: node tests/play.js
// Pra-cek di klien (public/play.js) harus SELALU sejalan dengan aturan server (kitten.js):
//  - kalau klien menolak, server juga menolak, dengan pesan yang sama persis (tidak ada pemain yang diajak main lalu ditolak);
//  - kalau server menolak tapi klien meloloskan, itu hanya boleh di kasus batas pembulatan (server tetap penentu akhir).
const assert = require('node:assert/strict');
const K = require('../kitten');
const { blockedReason, FISH_COST } = require('../public/play.js');

// PRNG deterministik supaya tes bisa diulang
let seed = 20261130;
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

const ACTIONS = [['feed', 'kibble'], ['feed', 'fish'], ['play'], ['sleep'], ['toilet'], ['clean'], ['doctor']];
let checked = 0, clientBlocked = 0, serverBlocked = 0, borderPass = 0;
for (let n = 0; n < 6000; n++) {
  const k = K.newKitten(0);
  Object.assign(k, {
    kenyang: rand() * 100, fun: rand() * 100, energy: rand() * 100, bladder: rand() * 100,
    sleeping: rand() < 0.2, sick: rand() < 0.2, mess: rand() < 0.3,
  });
  // sering uji dekat batas
  if (rand() < 0.4) { const pick = ['kenyang', 'fun', 'energy', 'bladder'][Math.floor(rand() * 4)]; k[pick] = [14.4, 14.6, 15.4, 29.4, 29.6, 30.4, 89.4, 89.6, 90.4, 94.6, 95.4, 95.6, 96.2][Math.floor(rand() * 13)]; }
  const coins = Math.floor(rand() * 7);
  const view = K.view(k);

  for (const [action, food] of ACTIONS) {
    const client = blockedReason(action, view, coins, food);
    const server = K.act(JSON.parse(JSON.stringify(k)), action, { coins, id: 'a', name: 'A', now: 0, food });
    checked++;
    if (client) {
      clientBlocked++;
      assert.ok(server.error, `klien menolak "${action}/${food}" padahal server mengizinkan: ${JSON.stringify(view.stats)} tidur=${view.sleeping} sakit=${view.sick} kotor=${view.mess} koin=${coins}`);
      assert.equal(client, server.error, `pesan penolakan "${action}" beda antara klien dan server`);
    }
    if (server.error) {
      serverBlocked++;
      if (!client) { // hanya boleh di batas pembulatan
        borderPass++;
        const s = view.stats;
        const ok = (action === 'feed' && s.kenyang === 90)
          || (action === 'play' && (s.energy === 15 || s.fun === 95))
          || (action === 'sleep' && s.energy === 90)
          || (action === 'toilet' && s.bladder === 30);
        assert.ok(ok, `server menolak "${action}" tapi klien meloloskan di luar kasus batas: ${JSON.stringify(s)} ${server.error}`);
      }
    }
  }
}
assert.ok(clientBlocked > 3000 && serverBlocked > 3000, 'sampel acak harus mencakup banyak kasus ditolak');
assert.ok(borderPass < serverBlocked * 0.1, 'kasus batas harus jarang (pra-cek masih berguna)');

// kasus pasti
const base = () => K.view(K.newKitten(0));
assert.equal(blockedReason('feed', { ...base(), sleeping: true }, 20), 'Ssst, kitten lagi tidur 😴');
assert.match(blockedReason('feed', base(), 1, 'fish'), new RegExp(`Ikan butuh ${FISH_COST}`));
assert.equal(blockedReason('feed', base(), 1, 'kibble'), null, 'kibble gratis walau koin 0');
assert.equal(blockedReason('doctor', base(), 20), 'Kitten sehat kok, nggak perlu dokter 😸');
assert.equal(blockedReason('doctor', { ...base(), sick: true }, 0), null, 'dokter selalu bisa kalau sakit (bayar seikhlasnya)');
assert.equal(blockedReason('clean', { ...base(), mess: true }, 0), null);
assert.equal(blockedReason('wake', base(), 0), null, 'aksi tanpa permainan tidak diblok klien');
assert.equal(blockedReason('terbang', base(), 0), null);

console.log(`TES PRA-CEK PERMAINAN LULUS ✔ (${checked} kombinasi; klien menolak ${clientBlocked}, server menolak ${serverBlocked}, hanya ${borderPass} kasus batas yang diserahkan ke server)`);
