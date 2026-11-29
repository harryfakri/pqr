'use strict';
// Jalankan: node tests/kitten.js
const assert = require('node:assert/strict');
const K = require('../kitten');
const H = 36e5;
const ctx = (o = {}) => ({ coins: 20, id: 'a', name: 'Rani', now: 0, ...o });

// 1. Waktu berjalan: status turun, kitten tidak pernah "mati"
{
  const k = K.newKitten(0);
  K.tick(k, 6 * H);
  assert.ok(k.kenyang < 40 && k.fun < 50 && k.bladder > 55, 'status turun setelah 6 jam');
  K.tick(k, 24 * 7 * H);
  assert.ok(k.health >= 5, 'kesehatan tidak turun di bawah batas minimum');
  assert.ok(k.sick, 'kitten yang ditelantarkan jatuh sakit');
}
// 2. Tick tidak mengubah apa-apa kalau waktu tidak maju; dua kali tick = sekali tick
{
  const a = K.newKitten(0), b = K.newKitten(0);
  K.tick(a, 3 * H); K.tick(a, 3 * H);
  K.tick(b, 3 * H);
  assert.deepEqual(K.view(a).stats, K.view(b).stats);
  const c = K.newKitten(0); K.tick(c, 1.5 * H); K.tick(c, 3 * H);
  assert.deepEqual(K.view(c).stats, K.view(b).stats, 'tick bertahap sama dengan sekali jalan');
}
// 3. Makan
{
  const k = K.newKitten(0); k.kenyang = 20;
  let r = K.act(k, 'feed', ctx({ food: 'kibble' })); assert.equal(r.coins, 0); assert.equal(Math.round(k.kenyang), 45);
  r = K.act(k, 'feed', ctx({ food: 'fish' })); assert.equal(r.coins, -3); assert.ok(k.kenyang >= 90);
  assert.match(K.act(k, 'feed', ctx()).error, /penuh/);
  k.kenyang = 10;
  assert.match(K.act(k, 'feed', ctx({ food: 'fish', coins: 1 })).error, /butuh 3/);
}
// 4. Main: bonus kompak hanya jika PASANGAN main < 15 menit; diri sendiri tidak dihitung
{
  const k = K.newKitten(0); k.fun = 20;
  K.act(k, 'play', ctx({ id: 'a', now: 0 }));
  let r = K.act(k, 'play', ctx({ id: 'a', now: 1000 })); assert.equal(r.coins, 0, 'main sendiri tidak dapat bonus');
  k.fun = 20;
  r = K.act(k, 'play', ctx({ id: 'b', name: 'Dimas', now: 60_000 })); assert.equal(r.coins, 1, 'main bareng pasangan dapat bonus');
  k.fun = 20; k.energy = 80;
  r = K.act(k, 'play', ctx({ id: 'b', now: 20 * 60_000 })); assert.equal(r.coins, 0, 'lewat 15 menit tidak ada bonus');
}
// 5. Tidur, bangun, toilet, kotor, dokter
{
  const k = K.newKitten(0); k.energy = 30;
  K.act(k, 'sleep', ctx()); assert.ok(k.sleeping);
  assert.match(K.act(k, 'feed', ctx()).error, /tidur/);
  K.tick(k, 5 * H); assert.ok(!k.sleeping && k.energy > 90, 'bangun sendiri kalau energi penuh');
  const t = K.newKitten(0);
  assert.match(K.act(t, 'toilet', ctx()).error, /Belum kebelet/);
  t.bladder = 80; K.act(t, 'toilet', ctx()); assert.equal(t.bladder, 0);
  t.mess = true; K.act(t, 'clean', ctx()); assert.equal(t.mess, false);
  assert.match(K.act(t, 'doctor', ctx()).error, /sehat/);
  t.sick = true; t.health = 20;
  const r = K.act(t, 'doctor', ctx({ coins: 2 })); assert.equal(r.coins, -2, 'bayar seikhlasnya kalau koin kurang');
  assert.ok(!t.sick && t.health === 70);
  assert.match(K.act(t, 'main-sulap', ctx()).error, /tidak dikenal/);
}
// 6. Tahap pertumbuhan & view tidak membocorkan id pemain
{
  assert.equal(K.stageOf(0).name, 'Bayi'); assert.equal(K.stageOf(119).name, 'Bayi'); assert.equal(K.stageOf(120).name, 'Anak');
  assert.equal(K.stageOf(9999).name, 'Dewasa'); assert.equal(K.stageOf(9999).next, null);
  const k = K.newKitten(0); k.kenyang = 10; K.act(k, 'feed', ctx());
  assert.equal(K.view(k).log[0].id, undefined);
}
console.log('TES KITTEN LULUS ✔');

// 7. Keaktifan merawat per pemain
{
  const D = 864e5, t0 = Date.UTC(2026, 0, 10, 12);
  const k = K.newKitten(t0); k.kenyang = 10;
  const A = { id: 'a', name: 'Rani', me: true }, B = { id: 'b', name: 'Dimas' };
  let act = K.activity(k, [A, B], t0);
  assert.equal(act[0].level.label, 'Baru mulai'); assert.equal(act[0].share, null); assert.equal(act[0].last, null);
  K.act(k, 'feed', ctx({ id: 'a', now: t0 }));                       // Rani: +2
  k.fun = 20; K.act(k, 'play', ctx({ id: 'a', now: t0 + 1 }));       // Rani: +2
  k.fun = 20; K.act(k, 'play', ctx({ id: 'b', now: t0 + 2 }));       // Dimas: main bareng +4
  act = K.activity(k, [A, B], t0 + 3);
  assert.equal(act[0].week, 4); assert.equal(act[1].week, 4); assert.equal(act[0].actions, 2); assert.equal(act[1].actions, 1);
  assert.equal(act[0].share + act[1].share, 100); assert.equal(act[0].me, true);
  assert.equal(act[0].id, undefined, 'id tidak bocor');
  // poin lama (>7 hari) tidak dihitung di skala mingguan, tapi tetap di total kontribusi
  const old = K.newKitten(t0); old.kenyang = 10;
  K.act(old, 'feed', ctx({ id: 'a', now: t0 }));
  const later = K.activity(old, [A, B], t0 + 8 * D);
  assert.equal(later[0].week, 0); assert.equal(later[0].share, 100); assert.equal(later[0].level.label, 'Baru mulai');
  // tingkat keaktifan naik sesuai poin mingguan
  const busy = K.newKitten(t0);
  busy.contrib = { a: { points: 90, actions: 40, last: t0, daily: { '2026-01-10': 90 } } };
  assert.equal(K.activity(busy, [A], t0)[0].level.label, 'Super rajin');
  assert.equal(K.activity(busy, [A], t0)[0].pct, 90);
  // data lama tanpa contrib tidak error
  const legacy = K.newKitten(t0); delete legacy.contrib;
  assert.equal(K.activity(legacy, [A, B], t0).length, 2);
  console.log('TES KEAKTIFAN LULUS ✔');
}
