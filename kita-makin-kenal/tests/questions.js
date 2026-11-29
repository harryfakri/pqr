'use strict';
// Jalankan: node tests/questions.js  (kualitas data bank pertanyaan & struktur level)
const assert = require('node:assert/strict');
const { LEVELS, ROUND } = require('../questions');
const Kitten = require('../kitten');

assert.ok(LEVELS.length >= 3, 'minimal ada level');
const ids = new Set();
const textsAll = new Map(); // teks -> level (keunikan antar level)
let prevNeed = 0;

LEVELS.forEach((l, i) => {
  // ---- struktur level ----
  assert.equal(l.id, i + 1, `id level harus berurutan (index ${i} -> ${i + 1})`);
  for (const f of ['title', 'desc', 'mission']) assert.ok(typeof l[f] === 'string' && l[f].trim().length > 3, `level ${l.id}: ${f} kosong`);
  assert.ok(typeof l.emoji === 'string' && l.emoji.trim().length >= 1, `level ${l.id}: emoji kosong`);
  assert.ok(l.mission.length > 40, `level ${l.id}: misi terlalu singkat`);
  assert.ok(Number.isInteger(l.needStage) && l.needStage >= 0 && l.needStage < Kitten.STAGES.length, `level ${l.id}: needStage tidak valid`);
  assert.ok(l.needStage >= prevNeed, `level ${l.id}: gerbang kitten tidak boleh turun dari level sebelumnya`);
  prevNeed = l.needStage;

  // ---- isi bank ----
  const count = { tebak: 0, sepakat: 0, ceritakan: 0 };
  const texts = new Set();
  for (const q of l.bank) {
    assert.ok(!ids.has(q.id), `id ganda: ${q.id}`); ids.add(q.id);
    assert.match(q.id, new RegExp(`^l${l.id}q\\d+$`), `id ${q.id} tidak sesuai level ${l.id}`);
    assert.ok(['tebak', 'sepakat', 'ceritakan'].includes(q.type), q.id);
    assert.ok(q.text.trim().length > 10, `teks terlalu pendek: ${q.id}`);
    assert.ok(!texts.has(q.text), `pertanyaan ganda dalam level ${l.id}: ${q.text}`); texts.add(q.text);
    assert.ok(!textsAll.has(q.text), `pertanyaan sama di level ${textsAll.get(q.text)} dan ${l.id}: ${q.text}`); textsAll.set(q.text, l.id);
    assert.doesNotMatch(q.text, /\s{2,}|^\s|\s$/, `spasi aneh di ${q.id}`);
    if (q.type === 'ceritakan') assert.equal(q.options, undefined, q.id);
    else {
      assert.equal(q.options.length, 4, `${q.id} harus 4 pilihan`);
      assert.equal(new Set(q.options).size, 4, `${q.id} pilihan ganda`);
      assert.ok(q.options.every((o) => o.trim().length > 1 && o.length <= 60), `${q.id} pilihan kosong atau terlalu panjang`);
    }
    count[q.type]++;
  }
  // bank minimal 2x kuota ronde per tipe, supaya ulang level masih dapat pertanyaan baru
  for (const [type, n] of Object.entries(ROUND)) assert.ok(count[type] >= n * 2, `level ${l.id}: bank ${type} (${count[type]}) < ${n * 2}`);
  console.log(`Level ${String(l.id).padStart(2)} ${l.emoji} ${l.title.padEnd(14)} gerbang=${Kitten.STAGES[l.needStage].name.padEnd(6)} bank ${l.bank.length} ->`, JSON.stringify(count));
});

assert.equal(LEVELS[LEVELS.length - 1].needStage, Kitten.STAGES.length - 1, 'level terakhir (tamat) butuh kitten tahap tertinggi');
console.log(`Total ${LEVELS.length} level, ${ids.size} pertanyaan, ronde ${Object.values(ROUND).reduce((a, b) => a + b)}/level`);
console.log('TES BANK PERTANYAAN LULUS ✔');
