'use strict';
// Jalankan: node tests/streak.js
process.env.TZ_OFFSET_MIN = '420';
const assert = require('node:assert/strict');
const S = require('../streak');
const ids = ['a', 'b'];
const D = 864e5;
const t = Date.UTC(2026, 2, 10, 5, 0); // 10 Mar 2026 12:00 WIB

// zona waktu WIB: 23:30 UTC tanggal 9 sudah tanggal 10 WIB
assert.equal(S.dayKey(Date.UTC(2026, 2, 9, 23, 30)), '2026-03-10');
assert.equal(S.dayKey(Date.UTC(2026, 2, 9, 16, 59)), '2026-03-09');
assert.equal(S.prevDay('2026-03-01'), '2026-02-28');
assert.equal(S.prevDay('2026-01-01'), '2025-12-31');

// kosong
let days = {};
let info = S.streakInfo(days, ids, t);
assert.equal(info.current, 0); assert.equal(info.atRisk, false); assert.equal(info.next.days, 3);

// satu orang saja -> hari belum lengkap
S.markPresent(days, 'a', t);
S.markPresent(days, 'a', t + 1000); // dobel tidak menambah
assert.deepEqual(days['2026-03-10'], ['a']);
assert.equal(S.streakInfo(days, ids, t).current, 0);
S.markPresent(days, 'b', t);
info = S.streakInfo(days, ids, t);
assert.equal(info.current, 1); assert.equal(info.todayDone, true); assert.equal(info.start, '2026-03-10');

// 4 hari berturut-turut
days = {};
for (let i = 3; i >= 0; i--) for (const id of ids) S.markPresent(days, id, t - i * D);
info = S.streakInfo(days, ids, t);
assert.equal(info.current, 4); assert.equal(info.start, '2026-03-07'); assert.equal(info.next.days, 7);

// hari ini belum lengkap -> streak masih hidup tapi "terancam"
days = {};
for (let i = 3; i >= 1; i--) for (const id of ids) S.markPresent(days, id, t - i * D);
S.markPresent(days, 'a', t);
info = S.streakInfo(days, ids, t);
assert.equal(info.current, 3); assert.equal(info.atRisk, true); assert.equal(info.todayDone, false);

// salah satu bolos kemarin -> streak putus
days = {};
for (const id of ids) { S.markPresent(days, id, t - 3 * D); S.markPresent(days, id, t - 2 * D); }
S.markPresent(days, 'a', t - D); // kemarin cuma A
info = S.streakInfo(days, ids, t);
assert.equal(info.current, 0, 'bolos sehari memutus streak');
for (const id of ids) S.markPresent(days, id, t);
assert.equal(S.streakInfo(days, ids, t).current, 1, 'mulai lagi dari 1');

// pemain asing tidak mengacaukan, dan data lama dipangkas
days = {};
S.markPresent(days, 'a', t - 500 * D);
S.markPresent(days, 'a', t);
assert.equal(Object.keys(days).length, 1);
assert.equal(S.MILESTONES.map((m) => m.days).join(), '3,7,14,30');
console.log('TES STREAK LULUS ✔');
