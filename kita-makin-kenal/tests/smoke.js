'use strict';
// Jalankan: node tests/smoke.js
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_FILE = path.join(os.tmpdir(), `kmk-test-${process.pid}.json`);
const { server } = require('../server');
const { LEVELS } = require('../questions');

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, tok, body) => {
    const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: await r.json() };
  };
  try {
    const a = (await call('/api/create', null, { name: 'Rani' })).data.token;
    let sa = (await call('/api/state', a)).data;
    assert.equal(sa.partner, null);
    assert.equal((await call('/api/join', null, { code: 'ZZZZZZ', name: 'X' })).status, 404);
    const b = (await call('/api/join', null, { code: sa.code.toLowerCase(), name: 'Dimas' })).data.token;
    assert.equal((await call('/api/join', null, { code: sa.code, name: 'Orang3' })).status, 409);

    for (const def of LEVELS) {
      sa = (await call('/api/state', a)).data;
      assert.equal(sa.level, def.id);
      for (const q of def.questions) {
        const opt = q.options || [];
        const pa = q.type === 'ceritakan' ? { text: 'cerita A' } : { self: opt[0], guess: opt[1] };
        const pb = q.type === 'ceritakan' ? { text: 'cerita B' } : { self: opt[0], guess: opt[0] };
        if (q.type === 'tebak') { pa.guess = opt[0]; } // A menebak benar, B juga
        assert.equal((await call('/api/answer', a, { qid: q.id, ...pa })).status, 200);
        // privasi: jawaban A sudah masuk, B belum -> A tidak boleh melihat jawaban B, dan sebaliknya
        const mid = (await call('/api/state', b)).data.current.questions.find((x) => x.id === q.id);
        assert.equal(mid.status, 'open'); assert.equal(mid.theirs, undefined); assert.equal(mid.partnerAnswered, true);
        assert.equal((await call('/api/answer', a, { qid: q.id, ...pa })).status, 409); // tidak boleh menjawab ulang
        assert.equal((await call('/api/answer', b, { qid: q.id, ...pb })).status, 200);
      }
      let st = (await call('/api/state', a)).data;
      assert.equal(st.current.phase, 'mission'); assert.equal(st.current.percent, 100);
      await call('/api/mission', a, {});
      st = (await call('/api/state', a)).data;
      assert.equal(st.level, def.id, 'belum naik karena pasangan belum misi');
      await call('/api/mission', b, {});
    }
    sa = (await call('/api/state', a)).data;
    assert.equal(sa.finished, true); assert.equal(sa.history.length, LEVELS.length);

    // validasi input
    const c = (await call('/api/create', null, { name: 'C' })).data.token;
    assert.equal((await call('/api/state', 'token-ngawur')).status, 401);
    assert.equal((await call('/api/create', null, { name: '   ' })).status, 400);
    console.log('SEMUA TES LULUS ✔');
    server.close(); process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
});
