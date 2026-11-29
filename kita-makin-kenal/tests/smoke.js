'use strict';
// Jalankan: node tests/smoke.js
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_FILE = path.join(os.tmpdir(), `kmk-test-${process.pid}.json`);
const { server, couples, config } = require('../server');
const Streak = require('../streak');
const Kitten = require('../kitten');
assert.equal(config.dailyLimit, 6, 'jatah harian default = 6 pertanyaan baru');
config.dailyLimit = 1e6; // alur panjang: jatah harian diuji terpisah di bawah
config.registerMax = 1e6; // tes membuat banyak akun dari satu IP; pembatas diuji di tests/accounts.js
const { LEVELS } = require('../questions');

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, tok, body) => {
    const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: await r.json() };
  };
  // Semua pemain sekarang punya akun: daftar dulu, baru buat/gabung ruang.
  let seq = 0;
  const user = async (name) => (await call('/api/register', null, { email: `u${++seq}@tes.id`, password: 'rahasia123', name })).data.token;
  const create = async (name) => { const tok = await user(name); assert.equal((await call('/api/create', tok, {})).status, 200); return tok; };
  const joinAs = async (code, name) => { const tok = await user(name); const r = await call('/api/join', tok, { code }); assert.equal(r.status, 200, r.data.error); return tok; };
  try {
    const a = await create('Rani');
    let sa = (await call('/api/state', a)).data;
    assert.equal(sa.partner, null);
    assert.equal((await call('/api/join', await user('X'), { code: 'ZZZZZZ' })).status, 404);
    const b = await joinAs(sa.code.toLowerCase(), 'Dimas');
    assert.equal((await call('/api/join', await user('Orang3'), { code: sa.code })).status, 409);

    let heldCount = 0;
    for (const def of LEVELS) {
      sa = (await call('/api/state', a)).data;
      assert.equal(sa.level, def.id);
      for (const q of sa.current.questions) {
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
      // Gerbang tumbuh: kalau kitten sudah cukup besar, level langsung terbuka; kalau belum, tertahan sampai poin cukup.
      const gateXp = Kitten.STAGES[def.needStage].xp;
      const held = couples[sa.code].kitten.xp < gateXp;
      heldCount += held ? 1 : 0;
      await call('/api/mission', b, {});
      st = (await call('/api/state', a)).data;
      if (!held) {
        assert.equal(st.level, def.id + 1, `level ${def.id}: gerbang kitten sudah terpenuhi -> langsung naik`);
      } else {
        assert.equal(st.level, def.id, `level ${def.id}: tertahan gerbang kitten`);
        assert.equal(st.current.gate.ok, false); assert.equal(st.current.gate.required, true);
        const k = couples[st.code].kitten;
        k.xp = gateXp - 1;
        await call('/api/mission', a, {}); // kurang 1 poin -> tetap tertahan
        assert.equal((await call('/api/state', a)).data.level, def.id);
        k.xp = gateXp; // gerbang terpenuhi
        if (def.id % 2 === 0) await call('/api/mission', a, {}); // dipicu ulang lewat centang misi
        else { // dipicu lewat merawat kitten (poin tumbuh dari perawatan)
          k.fun = 20; k.energy = 80; k.sleeping = false; k.sick = false;
          assert.equal((await call('/api/kitten/act', a, { action: 'play' })).status, 200);
        }
        assert.equal((await call('/api/state', a)).data.level, def.id + 1, `level ${def.id}: naik setelah kitten cukup besar`);
      }
    }
    assert.ok(heldCount >= 3, 'beberapa level harus benar-benar tertahan gerbang kitten (bukan lolos semua)');
    sa = (await call('/api/state', a)).data;
    assert.equal(sa.finished, true); assert.equal(sa.history.length, LEVELS.length);
    assert.equal(sa.level, LEVELS.length + 1);
    assert.ok(sa.streak && typeof sa.streak.current === 'number', 'pasangan yang sudah tamat tetap punya data streak');
    assert.ok(sa.kitten && sa.coins >= 0);

    // ---- bank pertanyaan & ulang level ----
    const d = await create('P');
    const code2 = (await call('/api/state', d)).data.code;
    const e = await joinAs(code2, 'Q');
    const ids = async () => (await call('/api/state', d)).data.current.questions.map((q) => q.id);
    const answerAllMismatch = async () => {
      for (const q of (await call('/api/state', d)).data.current.questions) {
        const o = q.options || [];
        await call('/api/answer', d, { qid: q.id, self: o[0], guess: o[0], text: 'aaa' });
        await call('/api/answer', e, { qid: q.id, self: o[1], guess: o[1], text: 'bbb' }); // sengaja beda semua
      }
    };
    const types = (await call('/api/state', d)).data.current.questions.map((q) => q.type);
    assert.deepEqual(types, [...Array(8).fill('tebak'), 'sepakat', 'sepakat', 'ceritakan', 'ceritakan'], '12 pertanyaan: 8 tebak, 2 sepakat, 2 cerita');
    const round1 = await ids();
    assert.equal(new Set(round1).size, 12);
    await answerAllMismatch();
    let s2 = (await call('/api/state', d)).data;
    assert.equal(s2.current.phase, 'retry');
    // ulang dengan pertanyaan yang sama -> id sama, jawaban kosong
    await call('/api/retry', d, { same: true });
    s2 = (await call('/api/state', d)).data;
    assert.deepEqual(s2.current.questions.map((q) => q.id), round1);
    assert.ok(s2.current.questions.every((q) => q.status === 'open'));
    // ulang dengan pertanyaan baru -> tebak tidak boleh ada yang sama dengan ronde 1 (bank tebak 10, ronde 4)
    await answerAllMismatch();
    await call('/api/retry', d, { same: false });
    const round2 = await ids();
    assert.equal(round2.slice(0, 8).filter((id) => round1.slice(0, 8).includes(id)).length, 0, 'delapan tebak harus baru semua');
    // habiskan stok: tetap selalu 12 pertanyaan, jawaban lama bersih
    for (let i = 0; i < 6; i++) {
      await answerAllMismatch();
      await call('/api/retry', d, { same: false });
      const cur = (await call('/api/state', d)).data.current;
      assert.equal(cur.questions.length, 12);
      assert.ok(cur.questions.every((q) => q.status === 'open'), 'pertanyaan hasil tarik ulang harus bersih');
    }

    // ---- kitten lewat API ----
    const k0 = (await call('/api/state', d)).data;
    assert.equal(k0.kitten.name, null); assert.equal(k0.kitten.named, false); assert.ok(k0.coins >= 20);
    assert.equal(k0.kitten.log.length, 0);
    const before = k0.coins;
    let r = await call('/api/kitten/act', d, { action: 'feed', food: 'fish' });
    assert.equal(r.status, 200); assert.equal(r.data.coins, before - 3);
    assert.equal(r.data.kitten.log[0].name, 'P'); assert.equal(r.data.kitten.log[0].id, undefined);
    assert.equal((await call('/api/kitten/act', e, { action: 'feed', food: 'fish' })).status, 409, 'sudah kenyang');
    assert.equal((await call('/api/kitten/act', e, { action: 'terbang' })).status, 409);
    // ---- jatah harian pertanyaan + streak ----
    config.dailyLimit = 6; // = default; ditulis eksplisit agar tes tidak bergantung env
    const f1 = await create('U');
    const f2 = await joinAs((await call('/api/state', f1)).data.code, 'V');
    const fc = (await call('/api/state', f1)).data.code;
    const qs = (await call('/api/state', f1)).data.current.questions;
    const ans = (tok, q) => call('/api/answer', tok, { qid: q.id, self: q.options?.[0], guess: q.options?.[0], text: 'halo' });
    assert.deepEqual((await call('/api/state', f1)).data.daily, { limit: 6, used: 0, remaining: 6 });
    for (let i = 0; i < 6; i++) assert.equal((await ans(f1, qs[i])).status, 200);
    assert.equal((await ans(f1, qs[6])).status, 429, 'jatah pertanyaan baru habis');
    assert.match((await ans(f1, qs[6])).data.error, /habis/);
    let ds = (await call('/api/state', f1)).data;
    assert.equal(ds.daily.remaining, 0);
    assert.equal(ds.current.questions[6].lockedToday, true); assert.equal(ds.current.questions[0].lockedToday, false);
    // pasangan menjawab pertanyaan yang SUDAH dibuka tidak memakai jatah
    assert.equal((await ans(f2, qs[0])).status, 200);
    assert.equal((await ans(f2, qs[1])).status, 200);
    assert.equal((await ans(f2, qs[6])).status, 429, 'pertanyaan baru tetap terkunci utk pasangan');
    // ganti hari (geser tanggal 'dibuka' ke kemarin) -> jatah pulih
    for (const q of Object.keys(couples[fc].opened)) couples[fc].opened[q] = Streak.prevDay(Streak.dayKey(Date.now()));
    assert.equal((await call('/api/state', f1)).data.daily.remaining, 6);
    assert.equal((await ans(f1, qs[6])).status, 200);
    // streak: hari ini keduanya sudah hadir (menjawab) -> streak 1
    ds = (await call('/api/state', f1)).data;
    assert.equal(ds.streak.current, 1); assert.equal(ds.streak.todayDone, true); assert.equal(ds.streak.me, true); assert.equal(ds.streak.partner, true);
    assert.equal(ds.streak.next.days, 3);
    // simulasi 2 hari sebelumnya lengkap -> hari ini jadi hari ke-3 -> bonus milestone sekali saja
    const cp = couples[fc], ids2 = cp.players.map((p) => p.id), now0 = Date.now();
    for (const id of ids2) { Streak.markPresent(cp.days, id, now0 - 864e5); Streak.markPresent(cp.days, id, now0 - 2 * 864e5); }
    const coins0 = (await call('/api/state', f1)).data.coins;
    const feed = await call('/api/kitten/act', f1, { action: 'feed', food: 'kibble' }); // kitten kenyang 80 -> boleh (<90)
    assert.equal(feed.status, 200); assert.match(feed.data.msg, /Streak 3 hari! \+10/);
    assert.equal(feed.data.coins, coins0 + 10); assert.equal(feed.data.streak.current, 3); assert.equal(feed.data.streak.best, 3);
    const again = await call('/api/kitten/act', f2, { action: 'play' });
    assert.equal(again.status, 200); assert.doesNotMatch(again.data.msg || '', /Streak/, 'bonus milestone tidak dobel');
    // salah satu bolos kemarin -> streak putus
    delete cp.days[Streak.prevDay(Streak.dayKey(now0))];
    ds = (await call('/api/state', f1)).data;
    assert.equal(ds.streak.current, 1, 'bolos memutus streak (tersisa hari ini)'); assert.equal(ds.streak.best, 3, 'rekor tetap');
    // belum berpasangan: tidak ada streak
    const loner = await create('Z');
    assert.equal((await call('/api/state', loner)).data.streak, undefined);
    config.dailyLimit = 1e6;

    // ---- keaktifan merawat: tiap pemain melihat dirinya (me) dan pasangannya ----
    const actD = (await call('/api/state', d)).data.kitten.activity, actE = (await call('/api/state', e)).data.kitten.activity;
    assert.deepEqual(actD.map((a) => [a.name, a.me]), [['P', true], ['Q', false]]);
    assert.deepEqual(actE.map((a) => [a.name, a.me]), [['Q', true], ['P', false]]);
    assert.equal(actD[0].actions, 1); assert.equal(actD[1].actions, 0);
    assert.equal(actD[0].share, 100); assert.equal(actD[1].share, 0);
    assert.equal(actD[0].id, undefined);

    // ---- nama harus disepakati berdua ----
    const nm = async (tok, body) => call('/api/kitten/name', tok, body);
    assert.equal((await nm(e, { name: '  ' })).status, 400);
    assert.equal((await nm(d, { agree: true })).status, 409, 'belum ada usulan pasangan');
    let n1 = (await nm(d, { name: 'Bola Bulu' })).data.kitten;
    assert.equal(n1.named, false, 'satu usulan belum cukup');
    assert.equal(n1.naming.mine, 'Bola Bulu'); assert.equal(n1.naming.partner, null);
    let n2 = (await call('/api/state', e)).data.kitten;
    assert.equal(n2.naming.partner, 'Bola Bulu'); assert.equal(n2.naming.mine, null);
    n2 = (await nm(e, { name: 'Cimol' })).data.kitten;
    assert.equal(n2.named, false, 'usulan beda -> belum sah');
    // saling setuju lewat "agree": d menyetujui usulan e
    let n3 = (await nm(d, { agree: true })).data;
    assert.equal(n3.kitten.name, 'Cimol'); assert.equal(n3.kitten.named, true);
    assert.deepEqual(n3.kitten.naming, { mine: null, partner: null }, 'usulan dibersihkan setelah sepakat');
    // usulan sama (beda huruf besar & spasi) otomatis sah, memakai ejaan usulan yang lebih dulu
    await nm(d, { name: 'Mochi  Kecil' });
    const n4 = (await nm(e, { name: 'mochi kecil' })).data.kitten;
    assert.equal(n4.name, 'Mochi  Kecil', 'memakai ejaan usulan yang lebih dulu');
    assert.equal(n4.named, true);
    // ganti nama lagi harus disepakati berdua juga: usulan satu pihak tidak mengubah nama
    const n5 = (await nm(d, { name: 'Tuan Meong' })).data.kitten;
    assert.equal(n5.name, n4.name);

    // koin dari pertanyaan: pasangan baru, jawaban ke-2 membuka pertanyaan -> +5; ulang level tidak memberi lagi
    const x = await create('X');
    const y = await joinAs((await call('/api/state', x)).data.code, 'Y');
    const c1 = (await call('/api/state', x)).data;
    const nq = c1.current.questions[0];
    await call('/api/answer', x, { qid: nq.id, self: nq.options[0], guess: nq.options[0] });
    assert.equal((await call('/api/state', x)).data.coins, c1.coins, 'belum terbuka -> belum ada hadiah');
    const ra = await call('/api/answer', y, { qid: nq.id, self: nq.options[0], guess: nq.options[0] });
    assert.equal(ra.data.coins, c1.coins + 5); assert.match(ra.data.msg, /\+5/);
    // kitten tidak bisa diurus kalau belum berpasangan
    const solo = await create('Solo');
    assert.equal((await call('/api/kitten/act', solo, { action: 'play' })).status, 400);

    // validasi input
    const c = await create('C');
    assert.equal((await call('/api/state', 'token-ngawur')).status, 401);
    assert.equal((await call('/api/register', null, { email: 'kosong@tes.id', password: 'rahasia123', name: '   ' })).status, 400);
    console.log('SEMUA TES LULUS ✔');
    server.close(); process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
});
