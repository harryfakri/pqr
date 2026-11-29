'use strict';
// Server tanpa dependensi (Node 18+). Penyimpanan: file JSON. Cukup untuk MVP / demo.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { LEVELS, PASS_SCORE, ROUND } = require('./questions');
const Kitten = require('./kitten');
const Streak = require('./streak');

const START_COINS = 20;   // 🐟
const REWARD_QUESTION = 5; // per pertanyaan yang terbuka (sekali per pertanyaan)
const REWARD_LEVEL = 30;   // bonus naik level
const XP_LEVEL = 30;
// Jatah pertanyaan BARU yang boleh dibuka pasangan per hari (dibuka = salah satu sudah menjawab). Bisa diubah lewat env / tes.
const config = { dailyLimit: Number(process.env.DAILY_QUESTION_LIMIT) || 3 };

const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'couples.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I agar mudah dibaca

// ---------- penyimpanan ----------
let couples = {}; // code -> couple
const tokenIndex = new Map(); // token -> { couple, player }

function load() {
  try { couples = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { couples = {}; }
  tokenIndex.clear();
  for (const c of Object.values(couples)) { c.rounds ||= {}; c.seen ||= {}; c.rewarded ||= []; c.coins ??= START_COINS; c.kitten ||= Kitten.newKitten(); c.kitten.votes ||= {}; c.kitten.contrib ||= {}; c.opened ||= {}; c.days ||= {}; c.bestStreak ||= 0; c.streakRewards ||= []; }
  for (const c of Object.values(couples)) for (const p of c.players) tokenIndex.set(p.token, { couple: c, player: p });
}
function save() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(couples));
  fs.renameSync(tmp, DATA_FILE);
}

// ---------- util ----------
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
const cleanText = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const levelDef = (n) => LEVELS[n - 1];

function newCode() {
  for (;;) {
    let code = '';
    for (let i = 0; i < 6; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    if (!couples[code]) return code;
  }
}
function newPlayer(name) {
  return { id: crypto.randomUUID(), token: crypto.randomBytes(24).toString('hex'), name };
}
function auth(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  const hit = m && tokenIndex.get(m[1]);
  if (!hit) fail(401, 'Sesi tidak valid. Silakan masuk lagi.');
  return hit;
}

// ---------- logika game ----------
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Tarik pertanyaan baru dari bank level sesuai kuota ROUND.
// Mengutamakan yang belum pernah muncul; kalau stok baru kurang, pertanyaan lama dipakai lagi.
function drawRound(couple, def) {
  const seen = new Set(couple.seen[def.id] || []);
  const ids = [];
  for (const [type, n] of Object.entries(ROUND)) {
    const pool = def.bank.filter((q) => q.type === type);
    const fresh = shuffle(pool.filter((q) => !seen.has(q.id)));
    const old = shuffle(pool.filter((q) => seen.has(q.id)));
    ids.push(...fresh.concat(old).slice(0, n).map((q) => q.id));
  }
  for (const id of ids) { seen.add(id); delete couple.answers[id]; delete couple.opened[id]; }
  couple.seen[def.id] = [...seen];
  couple.rounds[def.id] = ids;
  return ids;
}

// Pertanyaan aktif untuk level pasangan saat ini (ditarik saat pertama kali dibutuhkan).
function roundQuestions(couple) {
  const def = levelDef(couple.level);
  if (!def) return null;
  const ids = couple.rounds[def.id] || drawRound(couple, def);
  return ids.map((id) => def.bank.find((q) => q.id === id));
}

// Apakah stok pertanyaan yang belum pernah muncul cukup untuk ronde berikutnya?
function freshEnough(couple, def) {
  const seen = new Set(couple.seen[def.id] || []);
  return Object.entries(ROUND).every(([type, n]) => def.bank.filter((q) => q.type === type && !seen.has(q.id)).length >= n);
}
function evaluate(q, mine, theirs) {
  if (q.type === 'tebak') {
    const iRight = mine.guess === theirs.self;
    const theyRight = theirs.guess === mine.self;
    return { got: Number(iRight) + Number(theyRight), possible: 2, talk: !(iRight && theyRight), iRight, theyRight };
  }
  if (q.type === 'sepakat') {
    const match = mine.self === theirs.self;
    return { got: match ? 2 : 0, possible: 2, talk: !match, match };
  }
  return { got: 0, possible: 0, talk: false };
}

function buildState(couple, me) {
  const partner = couple.players.find((p) => p.id !== me.id) || null;
  const finished = couple.level > LEVELS.length;
  const out = {
    code: couple.code,
    me: { name: me.name },
    partner: partner ? { name: partner.name } : null,
    level: couple.level,
    totalLevels: LEVELS.length,
    passScore: PASS_SCORE,
    levels: LEVELS.map((l) => ({ id: l.id, title: l.title, emoji: l.emoji, desc: l.desc })),
    history: couple.history,
    finished,
  };
  Kitten.tick(couple.kitten);
  out.coins = couple.coins;
  out.kitten = Kitten.view(couple.kitten);
  const votes = couple.kitten.votes || {};
  out.kitten.activity = Kitten.activity(couple.kitten, [{ id: me.id, name: me.name, me: true }, ...(partner ? [{ id: partner.id, name: partner.name }] : [])]);
  out.kitten.naming = { mine: votes[me.id] || null, partner: partner ? votes[partner.id] || null : null };
  if (!partner || finished) return out;

  const def = levelDef(couple.level);
  let got = 0, possible = 0, revealedCount = 0;
  const remaining = Math.max(0, config.dailyLimit - openedToday(couple));
  const questions = roundQuestions(couple).map((q) => {
    const a = couple.answers[q.id] || {};
    const mine = a[me.id] || null;
    const theirs = a[partner.id] || null;
    const item = { id: q.id, type: q.type, text: q.text, options: q.options || null, mine, partnerAnswered: !!theirs };
    item.lockedToday = !mine && couple.opened[q.id] === undefined && remaining === 0; // jatah harian habis & belum ada yang membukanya
    if (mine && theirs) {
      item.status = 'revealed';
      item.theirs = theirs; // baru dikirim setelah KEDUANYA menjawab
      item.result = evaluate(q, mine, theirs);
      got += item.result.got; possible += item.result.possible; revealedCount++;
    } else {
      item.status = mine ? 'waiting' : 'open';
    }
    return item;
  });
  const allRevealed = revealedCount === questions.length;
  const percent = possible ? Math.round((got / possible) * 100) : 0;
  const done = couple.missions[couple.level] || [];
  const sinfo = Streak.streakInfo(couple.days, couple.players.map((p) => p.id), Date.now());
  const todayList = couple.days[sinfo.today] || [];
  out.streak = {
    current: sinfo.current, best: Math.max(couple.bestStreak, sinfo.current), atRisk: sinfo.atRisk, todayDone: sinfo.todayDone,
    me: todayList.includes(me.id), partner: todayList.includes(partner.id), next: sinfo.next,
  };
  out.daily = { limit: config.dailyLimit, used: openedToday(couple), remaining };
  out.current = {
    id: def.id, title: def.title, emoji: def.emoji, desc: def.desc,
    questions, revealedCount, percent, freshEnough: freshEnough(couple, def),
    phase: !allRevealed ? 'questions' : percent < PASS_SCORE ? 'retry' : 'mission',
    mission: allRevealed && percent >= PASS_SCORE
      ? { text: def.mission, meDone: done.includes(me.id), partnerDone: done.includes(partner.id) }
      : null,
    gate: gateOf(couple, def),
  };
  return out;
}

// ---------- kehadiran, streak, jatah harian ----------
const openedToday = (couple, now = Date.now()) => {
  const today = Streak.dayKey(now);
  return Object.values(couple.opened).filter((d) => d === today).length;
};

// Catat bahwa `player` hadir hari ini (merawat kitten / menjawab / misi). Mengembalikan pesan bonus streak, kalau ada.
function presence(couple, player, now = Date.now()) {
  if (couple.players.length < 2) return null;
  Streak.markPresent(couple.days, player.id, now);
  const info = Streak.streakInfo(couple.days, couple.players.map((p) => p.id), now);
  couple.bestStreak = Math.max(couple.bestStreak, info.current);
  if (!info.todayDone) return null;
  const won = [];
  for (const m of Streak.MILESTONES) {
    const key = `${info.start}:${m.days}`;
    if (info.current >= m.days && !couple.streakRewards.includes(key)) {
      couple.streakRewards.push(key);
      couple.coins += m.coins;
      won.push(`Streak ${m.days} hari! +${m.coins} 🐟`);
    }
  }
  return won.length ? won.join(' · ') : null;
}
const joinMsg = (...parts) => parts.filter(Boolean).join(' · ') || undefined;

// Gerbang tumbuh: tahap kitten minimal agar level bisa diselesaikan.
function gateOf(couple, def) {
  const need = Kitten.STAGES[def.needStage || 0];
  const xp = couple.kitten.xp;
  return { stage: need.name, needXp: need.xp, xp, required: (def.needStage || 0) > 0, ok: xp >= need.xp };
}

// Naik level kalau: skor cukup + kedua pemain sudah menjalankan misi + kitten cukup besar.
// Dipanggil setelah misi dicentang DAN setelah kitten diurus (xp bisa baru memenuhi gerbang).
function tryAdvance(couple) {
  const def = levelDef(couple.level);
  if (!def || couple.players.length < 2) return false;
  const st = buildState(couple, couple.players[0]).current;
  const done = couple.missions[couple.level] || [];
  if (st.phase !== 'mission' || done.length < 2 || !st.gate.ok) return false;
  couple.history.push({ level: couple.level, percent: st.percent, at: Date.now() });
  couple.level += 1;
  couple.coins += REWARD_LEVEL;
  couple.kitten.xp += XP_LEVEL;
  return true;
}

// ---------- endpoint ----------
const routes = {
  'POST /api/create'(req, body) {
    const name = cleanText(body.name, 24) || fail(400, 'Nama wajib diisi ya.');
    const p = newPlayer(name);
    const couple = { code: newCode(), createdAt: Date.now(), level: 1, players: [p], answers: {}, missions: {}, history: [], rounds: {}, seen: {}, rewarded: [], coins: START_COINS, kitten: Kitten.newKitten(), opened: {}, days: {}, bestStreak: 0, streakRewards: [] };
    couples[couple.code] = couple;
    tokenIndex.set(p.token, { couple, player: p });
    save();
    return { token: p.token };
  },
  'POST /api/join'(req, body) {
    const name = cleanText(body.name, 24) || fail(400, 'Nama wajib diisi ya.');
    const couple = couples[cleanText(body.code, 12).toUpperCase()] || fail(404, 'Kode tidak ditemukan. Cek lagi ya.');
    if (couple.players.length >= 2) fail(409, 'Ruang ini sudah berisi dua orang.');
    const p = newPlayer(name);
    couple.players.push(p);
    couple.kitten.t = Date.now(); // kitten baru 'hidup' setelah berdua lengkap
    tokenIndex.set(p.token, { couple, player: p });
    save();
    return { token: p.token };
  },
  'GET /api/state'(req) {
    const { couple, player } = auth(req);
    return buildState(couple, player);
  },
  'POST /api/answer'(req, body) {
    const { couple, player } = auth(req);
    if (couple.players.length < 2) fail(400, 'Pasanganmu belum bergabung.');
    if (!levelDef(couple.level)) fail(400, 'Semua level sudah selesai.');
    const q = roundQuestions(couple).find((x) => x.id === body.qid) || fail(400, 'Pertanyaan tidak ditemukan di level ini.');
    const bucket = (couple.answers[q.id] ||= {});
    if (bucket[player.id]) fail(409, 'Kamu sudah menjawab pertanyaan ini.');
    const now = Date.now();
    const newlyOpened = couple.opened[q.id] === undefined;
    if (newlyOpened && openedToday(couple, now) >= config.dailyLimit) {
      fail(429, `Jatah ${config.dailyLimit} pertanyaan baru hari ini sudah habis. Lanjut besok ya, sambil rawat kitten 🐱`);
    }
    let rec;
    if (q.type === 'ceritakan') {
      const text = cleanText(body.text, 600);
      if (text.length < 2) fail(400, 'Ceritanya jangan kosong dong 🥺');
      rec = { text };
    } else {
      if (!q.options.includes(body.self)) fail(400, 'Pilihan jawabanmu tidak valid.');
      rec = { self: body.self };
      if (q.type === 'tebak') {
        if (!q.options.includes(body.guess)) fail(400, 'Pilihan tebakanmu tidak valid.');
        rec.guess = body.guess;
      }
    }
    bucket[player.id] = rec;
    if (newlyOpened) couple.opened[q.id] = Streak.dayKey(now);
    let msg;
    if (Object.keys(bucket).length === 2 && !couple.rewarded.includes(q.id)) { // pertanyaan baru terbuka berdua
      couple.rewarded.push(q.id);
      couple.coins += REWARD_QUESTION;
      msg = `Pertanyaan terbuka! +${REWARD_QUESTION} 🐟 buat kitten`;
    }
    msg = joinMsg(msg, presence(couple, player, now));
    save();
    return { ...buildState(couple, player), msg };
  },
  'POST /api/mission'(req) {
    const { couple, player } = auth(req);
    const st = buildState(couple, player);
    if (!st.current || st.current.phase !== 'mission') fail(400, 'Misi belum terbuka.');
    const done = (couple.missions[couple.level] ||= []);
    if (!done.includes(player.id)) done.push(player.id);
    const bonus = presence(couple, player);
    tryAdvance(couple);
    save();
    return { ...buildState(couple, player), msg: bonus || undefined };
  },
  'POST /api/kitten/act'(req, body) {
    const { couple, player } = auth(req);
    if (couple.players.length < 2) fail(400, 'Pasanganmu belum bergabung.');
    const now = Date.now();
    const k = Kitten.tick(couple.kitten, now);
    const r = Kitten.act(k, String(body.action), { coins: couple.coins, id: player.id, name: player.name, now, food: body.food });
    if (r.error) fail(409, r.error);
    couple.coins += r.coins;
    const bonus = presence(couple, player, now);
    tryAdvance(couple); // perawatan menambah xp -> mungkin gerbang tumbuh terpenuhi
    save();
    return { ...buildState(couple, player), msg: joinMsg(r.msg, bonus) };
  },
  'POST /api/kitten/name'(req, body) {
    const { couple, player } = auth(req);
    const partner = couple.players.find((p) => p.id !== player.id) || fail(400, 'Pasanganmu belum bergabung.');
    const k = couple.kitten;
    // body.agree: setuju dengan usulan pasangan; selain itu mengusulkan nama sendiri
    const name = body.agree === true
      ? ((k.votes || {})[partner.id] || fail(409, 'Pasanganmu belum mengusulkan nama.'))
      : (cleanText(body.name, 16) || fail(400, 'Namanya jangan kosong ya.'));
    const agreed = Kitten.proposeName(k, player.id, partner.id, name);
    save();
    return { ...buildState(couple, player), msg: agreed ? `Sepakat! Kitten kalian bernama ${k.name} 🎉` : 'Usulanmu tersimpan. Nunggu pasanganmu setuju…' };
  },
  'POST /api/retry'(req, body) {
    const { couple, player } = auth(req);
    const st = buildState(couple, player);
    if (!st.current || st.current.phase !== 'retry') fail(400, 'Level ini belum perlu diulang.');
    const def = levelDef(couple.level);
    // body.same === true -> ulang dengan pertanyaan yang sama; selain itu tarik pertanyaan baru
    if (body.same === true) for (const id of couple.rounds[def.id]) { delete couple.answers[id]; delete couple.opened[id]; }
    else drawRound(couple, def);
    delete couple.missions[couple.level];
    save();
    return buildState(couple, player);
  },
};

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 16 * 1024) { reject(new HttpError(413, 'Permintaan terlalu besar.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) || {}); } catch { reject(new HttpError(400, 'JSON tidak valid.')); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Tidak ditemukan');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://x').pathname;
    if (pathname.startsWith('/api/')) {
      const handler = routes[`${req.method} ${pathname}`] || fail(404, 'Endpoint tidak ada.');
      const body = req.method === 'POST' ? await readBody(req) : {};
      return sendJson(res, 200, handler(req, body));
    }
    if (req.method !== 'GET') fail(405, 'Metode tidak diizinkan.');
    serveStatic(req, res);
  } catch (e) {
    if (e instanceof HttpError) return sendJson(res, e.status, { error: e.message });
    console.error(e);
    sendJson(res, 500, { error: 'Ups, ada masalah di server.' });
  }
});

load();
if (require.main === module) {
  server.listen(PORT, () => console.log(`Kita Makin Kenal jalan di http://localhost:${PORT}`));
}
module.exports = { server, couples, config }; // couples diekspor hanya untuk tes
