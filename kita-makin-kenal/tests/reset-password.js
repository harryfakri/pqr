'use strict';
// Jalankan: node tests/reset-password.js  (alat admin reset sandi + bukti login sungguhan sesudahnya)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Auth = require('../auth');

const FILE = path.join(os.tmpdir(), `kmk-reset-${process.pid}.json`);
const SCRIPT = path.join(__dirname, '..', 'deploy', 'reset-password.js');
const run = (args, env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, DATA_FILE: FILE, NEW_PASSWORD: '', ...env } });

(async () => {
  // data awal: dua akun, masing-masing punya satu sesi
  const [passA, passB] = await Promise.all([Auth.hashPassword('sandi-lama-A'), Auth.hashPassword('sandi-lama-B')]);
  const tokA = Auth.newSessionToken(), tokB = Auth.newSessionToken();
  const db = {
    version: 2, couples: {},
    accounts: {
      a1: { id: 'a1', email: 'rani@mail.com', name: 'Rani', pass: passA, coupleCode: null, createdAt: Date.now() },
      b1: { id: 'b1', email: 'dimas@mail.com', name: 'Dimas', pass: passB, coupleCode: null, createdAt: Date.now() },
    },
    sessions: { [Auth.hashToken(tokA)]: { accountId: 'a1', createdAt: 1, lastSeen: Date.now() }, [Auth.hashToken(tokB)]: { accountId: 'b1', createdAt: 1, lastSeen: Date.now() } },
  };
  fs.writeFileSync(FILE, JSON.stringify(db), { mode: 0o600 });

  // ---- --list ----
  let r = run(['--list']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /rani@mail\.com/); assert.match(r.stdout, /2 akun/);
  assert.doesNotMatch(r.stdout, /scrypt/, 'tidak menampilkan hash sandi');

  // ---- penolakan ----
  assert.notEqual(run([]).status, 0, 'tanpa email ditolak');
  r = run(['tidak-ada@mail.com'], { NEW_PASSWORD: 'sandi-baru-123' });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /tidak ditemukan/);
  r = run(['rani@mail.com'], { NEW_PASSWORD: 'pendek' });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /minimal 8/);
  r = run(['rani@mail.com'], { NEW_PASSWORD: '' });
  assert.notEqual(r.status, 0, 'tanpa NEW_PASSWORD ditolak');
  assert.deepEqual(JSON.parse(fs.readFileSync(FILE, 'utf8')).accounts.a1.pass, passA, 'penolakan tidak mengubah data');

  // ---- reset berhasil ----
  r = run(['  RANI@Mail.com '], { NEW_PASSWORD: 'sandi-baru-123' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /1 sesi login dihapus/);
  const after = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  assert.equal(await Auth.verifyPassword('sandi-baru-123', after.accounts.a1.pass), true);
  assert.equal(await Auth.verifyPassword('sandi-lama-A', after.accounts.a1.pass), false);
  assert.equal(after.accounts.b1.pass, passB, 'akun lain tidak berubah');
  assert.ok(!after.sessions[Auth.hashToken(tokA)], 'sesi lama akun yang direset dicabut');
  assert.ok(after.sessions[Auth.hashToken(tokB)], 'sesi akun lain tetap');
  assert.equal(fs.statSync(FILE).mode & 0o777, 0o600, 'izin berkas tetap 0600');
  const backups = fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith(path.basename(FILE) + '.bak-'));
  assert.equal(backups.length, 1, 'berkas lama dicadangkan');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(os.tmpdir(), backups[0]), 'utf8')).accounts.a1.pass, passA, 'cadangan berisi data sebelum reset');

  // ---- bukti sungguhan: server membaca berkas ini, sandi baru bisa masuk, sandi lama tidak, token lama mati ----
  process.env.DATA_FILE = FILE;
  const { server, limiter } = require('../server');
  server.listen(0, '127.0.0.1', async () => {
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = async (p, body, tok) => { const x = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); return x.status; };
    try {
      assert.equal(await post('/api/login', { email: 'rani@mail.com', password: 'sandi-lama-A' }), 401);
      limiter.reset();
      assert.equal(await post('/api/login', { email: 'rani@mail.com', password: 'sandi-baru-123' }), 200);
      const get = async (tok) => (await fetch(base + '/api/state', { headers: { Authorization: 'Bearer ' + tok } })).status;
      assert.equal(await get(tokA), 401, 'token lama Rani tidak berlaku');
      assert.equal(await get(tokB), 200, 'token Dimas tetap berlaku');
      for (const f of fs.readdirSync(os.tmpdir())) if (f.startsWith(path.basename(FILE))) fs.unlinkSync(path.join(os.tmpdir(), f));
      console.log('TES RESET SANDI LULUS ✔');
      process.exit(0);
    } catch (e) { console.error(e); process.exit(1); }
  });
})().catch((e) => { console.error(e); process.exit(1); });
