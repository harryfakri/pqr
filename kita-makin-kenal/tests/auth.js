'use strict';
// Jalankan: node tests/auth.js  (hash kata sandi, validasi, pembatas)
const assert = require('node:assert/strict');
const A = require('../auth');

(async () => {
  const h = await A.hashPassword('rahasia123');
  assert.match(h, /^scrypt\$16384\$/);
  assert.ok(!h.includes('rahasia123'), 'kata sandi tidak tersimpan polos');
  assert.equal(await A.verifyPassword('rahasia123', h), true);
  assert.equal(await A.verifyPassword('rahasia124', h), false);
  assert.equal(await A.verifyPassword('', h), false);
  assert.notEqual(h, await A.hashPassword('rahasia123'), 'salt acak: hash beda tiap kali');
  assert.equal(await A.verifyPassword('x', 'bukan-hash'), false);
  assert.equal(await A.verifyPassword('x', undefined), false);

  assert.equal(A.normalizeEmail('  Rani@Mail.COM '), 'rani@mail.com');
  for (const ok of ['a@b.co', 'rani.dimas+game@mail.example.com']) assert.equal(A.validEmail(ok), true, ok);
  const bad = ['', 'rani', 'rani@', '@mail.com', 'rani@mail', 'ra ni@mail.com', 'a@b.c', `${'a'.repeat(250)}@b.co`];
  for (const e of bad) assert.equal(A.validEmail(e), false, e);

  assert.match(A.passwordError('pendek'), /minimal 8/);
  assert.equal(A.passwordError('12345678'), null);
  assert.match(A.passwordError('x'.repeat(201)), /maksimal/);
  assert.match(A.passwordError(12345678), /minimal/, 'bukan string ditolak');

  const t1 = A.newSessionToken();
  const t2 = A.newSessionToken();
  assert.notEqual(t1, t2);
  assert.equal(t1.length, 64);
  assert.notEqual(A.hashToken(t1), t1);
  assert.equal(A.hashToken(t1), A.hashToken(t1));

  const L = new A.Limiter();
  const W = 1000;
  assert.equal(L.check('k', 3, W, 0), true);
  for (let i = 0; i < 3; i++) L.record('k', W, i);
  assert.equal(L.check('k', 3, W, 10), false, 'sudah 3 percobaan');
  assert.equal(L.check('lain', 3, W, 10), true, 'kunci lain tidak terpengaruh');
  assert.equal(L.check('k', 3, W, 1500), true, 'jendela waktu lewat -> pulih');
  L.record('k', W, 2000);
  L.clear('k');
  assert.equal(L.check('k', 1, W, 2001), true);
  console.log('TES AUTH LULUS ✔');
})().catch((e) => { console.error(e); process.exit(1); });
