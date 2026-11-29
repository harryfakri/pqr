'use strict';
// Jalankan: node tests/http.js  (header keamanan, health check, penanganan alamat, penutupan bersih)
const assert = require('node:assert/strict');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

process.env.DATA_FILE = path.join(os.tmpdir(), `kmk-http-${process.pid}.json`);
const { server } = require('../server');

// fetch tidak bisa mengirim alamat mentah seperti "/../server.js", jadi pakai http.request langsung.
const raw = (port, p, method = 'GET') => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: p, method }, (res) => {
    let body = '';
    res.on('data', (c) => { body += c; });
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
  });
  req.on('error', reject);
  req.end();
});

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  try {
    // ---- header keamanan di semua jenis respons ----
    const must = ['x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'content-security-policy', 'cross-origin-opener-policy'];
    for (const p of ['/', '/app.js', '/style.css', '/api/health', '/tidak-ada.txt', '/api/tidak-ada']) {
      const r = await raw(port, p);
      for (const h of must) assert.ok(r.headers[h], `${p}: header ${h} hilang`);
    }
    const home = await raw(port, '/');
    assert.equal(home.status, 200);
    const csp = home.headers['content-security-policy'];
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /script-src 'self'(;|$)/, 'skrip hanya dari berkas sendiri (tanpa unsafe-inline/eval)');
    assert.doesNotMatch(csp, /script-src[^;]*unsafe/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.equal(home.headers['x-frame-options'], 'DENY');
    assert.match(home.body, /<script src="app\.js">/, 'halaman memakai skrip eksternal, cocok dengan CSP');
    assert.doesNotMatch(home.body, /<script>[^<]/, 'tidak ada skrip inline');

    // ---- health check ----
    const h = await raw(port, '/api/health');
    assert.equal(h.status, 200);
    assert.deepEqual(JSON.parse(h.body), { ok: true });
    assert.equal(h.headers['cache-control'], 'no-store');

    // ---- alamat berbahaya / aneh ----
    assert.equal((await raw(port, '/../server.js')).status, 404, 'path traversal ditolak');
    assert.equal((await raw(port, '/%2e%2e/server.js')).status, 404);
    assert.equal((await raw(port, '/..%2fserver.js')).status, 404);
    assert.equal((await raw(port, '/data/couples.json')).status, 404, 'berkas data tidak bisa diunduh');
    assert.equal((await raw(port, '/%E0%A4%A')).status, 400, 'encoding rusak -> 400, bukan 500');
    assert.equal((await raw(port, '/', 'POST')).status, 405);
    assert.equal((await raw(port, '/api/health', 'DELETE')).status, 404);

    // ---- penutupan bersih lewat SIGTERM (proses terpisah, seperti systemd/Docker) ----
    server.close();
    const file = path.join(os.tmpdir(), `kmk-term-${process.pid}.json`);
    const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(20000 + Math.floor(Math.random() * 20000)), HOST: '127.0.0.1', DATA_FILE: file }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (c) => { out += c; });
    await new Promise((r) => { const t = setInterval(() => { if (/jalan di/.test(out)) { clearInterval(t); r(); } }, 50); });
    assert.match(out, /http:\/\/127\.0\.0\.1:/, 'HOST dihormati');
    child.kill('SIGTERM');
    const code = await new Promise((r) => child.on('exit', r));
    assert.equal(code, 0, 'keluar dengan kode 0 setelah SIGTERM');
    assert.match(out, /SIGTERM diterima/);

    console.log('TES HTTP LULUS ✔');
    process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
});
