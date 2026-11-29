'use strict';
// Jalankan: node tests/questions.js  (kualitas data bank pertanyaan)
const assert = require('node:assert/strict');
const { LEVELS, ROUND } = require('../questions');
const ids = new Set();
for (const l of LEVELS) {
  const count = { tebak: 0, sepakat: 0, ceritakan: 0 };
  const texts = new Set();
  for (const q of l.bank) {
    assert.ok(!ids.has(q.id), `id ganda: ${q.id}`); ids.add(q.id);
    assert.match(q.id, new RegExp(`^l${l.id}q\\d+$`), `id ${q.id} tidak sesuai level ${l.id}`);
    assert.ok(['tebak', 'sepakat', 'ceritakan'].includes(q.type), q.id);
    assert.ok(q.text.trim().length > 10, `teks terlalu pendek: ${q.id}`);
    assert.ok(!texts.has(q.text), `pertanyaan ganda: ${q.text}`); texts.add(q.text);
    if (q.type === 'ceritakan') assert.equal(q.options, undefined, q.id);
    else {
      assert.equal(q.options.length, 4, `${q.id} harus 4 pilihan`);
      assert.equal(new Set(q.options).size, 4, `${q.id} pilihan ganda`);
      assert.ok(q.options.every((o) => o.trim().length > 1), q.id);
    }
    count[q.type]++;
  }
  // bank minimal 2x kuota ronde per tipe, supaya ulang level masih dapat pertanyaan baru
  for (const [type, n] of Object.entries(ROUND)) assert.ok(count[type] >= n * 2, `level ${l.id}: bank ${type} (${count[type]}) < ${n * 2}`);
  console.log(`Level ${l.id} ${l.title}: bank ${l.bank.length} ->`, JSON.stringify(count));
}
console.log(`Total ${ids.size} pertanyaan, ronde ${Object.values(ROUND).reduce((a, b) => a + b)}/level`);
console.log('TES BANK PERTANYAAN LULUS ✔');
