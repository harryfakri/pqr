'use strict';
// Jalankan: node tests/accounts.js  (daftar, masuk, keluar, lanjut game tersimpan, sesi, pembatas)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_FILE = path.join(os.tmpdir(), `kmk-acc-${process.pid}.json`);
const { server, accounts, sessions, couples, config, limiter, load } = require('../server');
const Auth = require('../auth');

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, tok, body) => {
    const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: await r.json() };
  };
  const reg = (email, name = 'Rani', password = 'rahasia123') => call('/api/register', null, { email, password, name });
  const login = (email, password = 'rahasia123') => call('/api/login', null, { email, password });

  try {
    // ---- validasi pendaftaran ----
    assert.equal((await reg('bukan-email')).status, 400);
    assert.equal((await reg('a@b.id', 'Rani', 'pendek')).status, 400);
    assert.equal((await reg('a@b.id', '   ')).status, 400);
    assert.equal((await call('/api/register', null, { email: 'a@b.id', password: 12345678, name: 'X' })).status, 400, 'sandi bukan string');

    const ra = await reg('Rani@Mail.com', 'Rani');
    assert.equal(ra.status, 200);
    assert.equal(ra.data.token.length, 64);
    assert.equal((await reg('rani@mail.com', 'Lain')).status, 409, 'email sama (beda huruf besar) = duplikat');
    const rb = await reg('dimas@mail.com', 'Dimas');
    let ta = ra.data.token, tb = rb.data.token;

    // ---- belum login / token palsu ----
    assert.equal((await call('/api/state')).status, 401);
    assert.equal((await call('/api/state', 'x'.repeat(64))).status, 401);
    assert.equal((await call('/api/state', 'bukan-token')).status, 401);
    assert.equal((await call('/api/create', null, {})).status, 401);

    // ---- sudah login, belum punya ruang ----
    let st = (await call('/api/state', ta)).data;
    assert.deepEqual(st, { noRoom: true, account: { name: 'Rani', email: 'rani@mail.com' } });
    assert.equal((await call('/api/answer', ta, { qid: 'l1q1', self: 'x' })).status, 409, 'aksi game tanpa ruang ditolak');
    assert.equal((await call('/api/leave', ta, {})).status, 409);

    // ---- buat & gabung ruang ----
    const created = await call('/api/create', ta, {});
    assert.equal(created.status, 200);
    const code = created.data.code;
    assert.equal(created.data.partner, null);
    assert.equal((await call('/api/create', ta, {})).status, 409, 'satu akun satu ruang');
    assert.equal((await call('/api/join', ta, { code })).status, 409);
    const joined = await call('/api/join', tb, { code: code.toLowerCase() });
    assert.equal(joined.status, 200);
    assert.equal(joined.data.partner.name, 'Rani');
    assert.equal(joined.data.me.name, 'Dimas');
    // privasi: email & id akun tidak pernah dikirim ke pasangan
    const raw = JSON.stringify((await call('/api/state', ta)).data) + JSON.stringify(joined.data);
    assert.ok(!raw.includes('@mail.com') && !raw.includes('accountId') && !raw.includes('"pass"') && !raw.includes('scrypt'), 'tidak ada data akun di state ruang');

    // ---- progres, lalu keluar & masuk lagi: game tersimpan ----
    const q = (await call('/api/state', ta)).data.current.questions[0];
    assert.equal((await call('/api/answer', ta, { qid: q.id, self: q.options[0], guess: q.options[1] })).status, 200);
    await call('/api/kitten/act', ta, { action: 'feed', food: 'kibble' });
    const before = (await call('/api/state', ta)).data;

    assert.equal((await call('/api/logout', ta, {})).status, 200);
    assert.equal((await call('/api/state', ta)).status, 401, 'token lama mati setelah logout');
    assert.equal((await login('rani@mail.com', 'salah-total')).status, 401);
    const re = await login('  RANI@mail.com ');
    assert.equal(re.status, 200, 'email dinormalisasi saat masuk');
    ta = re.data.token;
    const after = (await call('/api/state', ta)).data;
    assert.equal(after.code, code, 'kembali ke ruang yang sama');
    assert.equal(after.current.questions[0].status, 'waiting');
    assert.deepEqual(after.current.questions[0].mine, before.current.questions[0].mine, 'jawaban tersimpan');
    assert.equal(after.kitten.log.length, before.kitten.log.length, 'riwayat kitten tersimpan');
    assert.equal(after.partner.name, 'Dimas');

    // ---- pesan galat login tidak membocorkan apakah email terdaftar ----
    const wrongPw = await login('rani@mail.com', 'salah-total');
    const noUser = await login('tidak-ada@mail.com', 'salah-total');
    assert.equal(wrongPw.status, 401); assert.equal(noUser.status, 401);
    assert.equal(wrongPw.data.error, noUser.data.error);

    // ---- beberapa perangkat sekaligus ----
    const phone = (await login('dimas@mail.com')).data.token;
    assert.equal((await call('/api/state', tb)).status, 200);
    assert.equal((await call('/api/state', phone)).status, 200);
    await call('/api/logout', tb, {});
    assert.equal((await call('/api/state', phone)).status, 200, 'logout satu perangkat tidak mematikan perangkat lain');
    tb = phone;

    // ---- penyimpanan: sandi ter-hash, sesi hanya hash, izin berkas, bertahan setelah muat ulang ----
    const file = fs.readFileSync(process.env.DATA_FILE, 'utf8');
    assert.ok(!file.includes('rahasia123'), 'sandi tidak boleh polos di berkas');
    assert.ok(!file.includes(ta) && !file.includes(tb), 'token mentah tidak boleh ada di berkas');
    assert.match(file, /scrypt\$16384\$/);
    assert.equal(fs.statSync(process.env.DATA_FILE).mode & 0o777, 0o600, 'berkas data hanya bisa dibaca pemilik');
    load(); // simulasi server restart
    assert.equal((await call('/api/state', ta)).data.code, code, 'sesi & ruang bertahan setelah restart');
    assert.equal((await login('dimas@mail.com')).status, 200, 'akun bertahan setelah restart');

    // ---- sesi kedaluwarsa & batas jumlah sesi ----
    const old = Object.values(sessions).find((s) => accounts[s.accountId].email === 'dimas@mail.com');
    const key = Auth.hashToken(phone);
    sessions[key].lastSeen = Date.now() - (config.sessionDays + 1) * 864e5;
    assert.equal((await call('/api/state', phone)).status, 401, 'sesi 60 hari tak dipakai kedaluwarsa');
    assert.ok(old);
    for (let i = 0; i < 14; i++) await login('dimas@mail.com');
    const dimasId = [...Object.values(accounts)].find((a) => a.email === 'dimas@mail.com').id;
    assert.ok(Object.values(sessions).filter((s) => s.accountId === dimasId).length <= config.maxSessionsPerAccount, 'jumlah sesi per akun dibatasi');

    // ---- pembatas percobaan login ----
    limiter.reset();
    config.loginFailMax = 3;
    for (let i = 0; i < 3; i++) assert.equal((await login('rani@mail.com', 'sandi-salah')).status, 401);
    const blocked = await login('rani@mail.com', 'rahasia123');
    assert.equal(blocked.status, 429, 'setelah 3 gagal, bahkan sandi benar ditolak sementara');
    assert.match(blocked.data.error, /Terlalu banyak/);
    assert.equal((await login('dimas@mail.com')).status, 200, 'email lain tidak ikut terblokir');
    limiter.reset();
    assert.equal((await login('rani@mail.com')).status, 200, 'pulih setelah jendela habis');
    for (let i = 0; i < 2; i++) await login('rani@mail.com', 'salah');
    await login('rani@mail.com');
    for (let i = 0; i < 2; i++) assert.equal((await login('rani@mail.com', 'salah')).status, 401, 'login sukses mereset hitungan gagal');
    limiter.reset();
    config.loginFailMax = 5;

    // ---- pembatas pendaftaran ----
    config.registerMax = 2;
    assert.equal((await reg('r1@mail.com')).status, 200);
    assert.equal((await reg('r2@mail.com')).status, 200);
    assert.equal((await reg('r3@mail.com')).status, 429);
    limiter.reset();
    config.registerMax = 10;

    // ---- keluar dari ruang: hanya ruang yang masih sendirian ----
    const loner = (await reg('solo@mail.com', 'Solo')).data.token;
    const soloCode = (await call('/api/create', loner, {})).data.code;
    assert.equal((await call('/api/leave', loner, {})).status, 200);
    assert.equal(couples[soloCode], undefined, 'ruang kosong dihapus');
    assert.equal((await call('/api/state', loner)).data.noRoom, true);
    const other = (await reg('lain@mail.com', 'Lain')).data.token;
    assert.equal((await call('/api/join', other, { code: soloCode })).status, 404, 'kode ruang yang ditinggalkan tidak berlaku');
    assert.equal((await call('/api/leave', ta, {})).status, 409, 'ruang berdua tidak bisa ditinggalkan sepihak');
    assert.equal((await call('/api/state', ta)).data.code, code);

    console.log('TES AKUN LULUS ✔');
    server.close();
    process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
});
