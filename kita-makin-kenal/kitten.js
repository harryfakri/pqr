'use strict';
// Logika kitten ala Tamagotchi. Murni fungsi (tanpa I/O) supaya mudah dites.
// Status turun seiring waktu NYATA, dihitung "malas" (lazy) saat state diminta.
// KITTEN_SPEED mempercepat waktu (mis. 60 = 1 menit nyata terasa 1 jam) untuk demo/tes.

const SPEED = Number(process.env.KITTEN_SPEED) || 1;
const STEP_H = 5 / 60;        // simulasi per 5 menit game
const MAX_H = 72;             // maksimal waktu yang disimulasikan sekali tick (kitten tidak mati, hanya lemas)
const MIN_HEALTH = 5;
const FISH_COST = 3;
const DOCTOR_COST = 5;
const PLAY_BONUS_MS = 15 * 60 * 1000; // main bareng pasangan dalam 15 menit = bonus

const STAGES = [
  { name: 'Bayi', xp: 0 },
  { name: 'Anak', xp: 120 },
  { name: 'Remaja', xp: 400 },
  { name: 'Dewasa', xp: 900 },
];

// Keaktifan merawat: tiap aksi perawatan yang berhasil menambah poin ke pemain yang melakukannya.
// Skala dihitung dari poin 7 hari terakhir (bukan lomba, hanya cermin siapa yang sering turun tangan).
const WEEK_TARGET = 100; // poin 7 hari = bar penuh
const ACTIVITY_LEVELS = [
  { min: 0, label: 'Baru mulai', emoji: '🌱' },
  { min: 15, label: 'Lumayan', emoji: '🙂' },
  { min: 40, label: 'Rajin', emoji: '💪' },
  { min: 80, label: 'Super rajin', emoji: '🔥' },
];
const DAY_MS = 864e5;
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

function newKitten(now = Date.now()) {
  return { name: null, votes: {}, contrib: {}, xp: 0, kenyang: 80, fun: 80, energy: 90, bladder: 10, health: 100, sleeping: false, sick: false, mess: false, t: now, log: [] };
}

function step(k, dt) {
  if (k.sleeping) {
    k.kenyang -= 3 * dt; k.fun -= 2 * dt; k.energy += 18 * dt; k.bladder += 4 * dt;
    if (k.energy >= 100) { k.energy = 100; k.sleeping = false; }
  } else {
    k.kenyang -= 8 * dt; k.fun -= 6 * dt; k.energy -= 5 * dt; k.bladder += 9 * dt;
    if (k.energy <= 0) { k.energy = 0; k.sleeping = true; } // ketiduran karena kecapekan
  }
  if (k.bladder >= 100) { k.bladder = 30; k.mess = true; k.fun -= 15; } // "kecelakaan"
  k.kenyang = clamp(k.kenyang); k.fun = clamp(k.fun); k.energy = clamp(k.energy); k.bladder = clamp(k.bladder);

  const critical = k.kenyang < 15 || k.fun < 10 || k.bladder >= 90 || k.mess || (!k.sleeping && k.energy < 10);
  if (k.sick) k.health -= 1 * dt;
  else k.health += (critical ? -3 : 2) * dt;
  k.health = clamp(k.health, MIN_HEALTH, 100);
  if (!k.sick && k.health <= 30) k.sick = true;
}

// Majukan waktu kitten sampai `now`. Mengubah objek k (tidak menyimpan ke disk).
function tick(k, now = Date.now()) {
  let hours = ((now - k.t) / 36e5) * SPEED;
  if (!(hours > 0)) return k;
  const capped = hours > MAX_H;
  if (capped) hours = MAX_H;
  const steps = Math.floor(hours / STEP_H);
  for (let i = 0; i < steps; i++) step(k, STEP_H);
  k.t = capped ? now : k.t + (steps * STEP_H * 36e5) / SPEED;
  return k;
}

function record(k, id, points, now) {
  const c = ((k.contrib ||= {})[id] ||= { points: 0, actions: 0, last: null, daily: {} });
  c.points += points; c.actions += 1; c.last = now;
  const today = dayKey(now);
  c.daily[today] = (c.daily[today] || 0) + points;
  const oldest = dayKey(now - 30 * DAY_MS);
  for (const d of Object.keys(c.daily)) if (d < oldest) delete c.daily[d]; // simpan 30 hari saja
}

// people: [{ id, name, me }] -> ringkasan keaktifan tiap orang (tanpa membocorkan id)
function activity(k, people, now = Date.now()) {
  const weekKeys = new Set(Array.from({ length: 7 }, (_, i) => dayKey(now - i * DAY_MS)));
  const rows = people.map((p) => {
    const c = (k.contrib || {})[p.id] || { points: 0, actions: 0, last: null, daily: {} };
    const week = Object.entries(c.daily).reduce((sum, [d, v]) => sum + (weekKeys.has(d) ? v : 0), 0);
    const level = [...ACTIVITY_LEVELS].reverse().find((l) => week >= l.min);
    return { name: p.name, me: !!p.me, week, pct: Math.min(100, Math.round((week / WEEK_TARGET) * 100)), level: { label: level.label, emoji: level.emoji }, actions: c.actions, last: c.last, points: c.points };
  });
  const total = rows.reduce((s, r) => s + r.points, 0);
  return rows.map(({ points, ...r }) => ({ ...r, share: total ? Math.round((points / total) * 100) : null }));
}

function stageOf(xp) {
  let i = 0;
  while (i + 1 < STAGES.length && xp >= STAGES[i + 1].xp) i++;
  return { index: i, name: STAGES[i].name, min: STAGES[i].xp, next: STAGES[i + 1] ? STAGES[i + 1].xp : null };
}

function moodOf(k) {
  if (k.sleeping) return ['tidur', 'Zzz… zzz… 💤'];
  if (k.sick) return ['sakit', 'Meong… badanku nggak enak. Bawa ke dokter dong 🤒'];
  if (k.mess) return ['kotor', 'Ups, aku "kecelakaan". Tolong bersihin ya 🙈'];
  if (k.bladder >= 70) return ['toilet', 'Kebelet pipis! Anter ke toilet cepet 🚽'];
  if (k.kenyang < 30) return ['lapar', 'Laper banget… kasih makan dong 🍽️'];
  if (k.energy < 25) return ['ngantuk', 'Ngantuk… pengen tidur 🥱'];
  if (k.fun < 30) return ['bosan', 'Bosen nih… main yuk, berdua juga boleh 🎾'];
  if (!k.name) return ['senang', 'Aku belum punya nama… kalian berdua kasih aku nama yang disepakati ya 🥺'];
  return ['senang', 'Purr purr… kalian berdua baik banget 💕'];
}

// Nama harus disepakati berdua: tiap pemain mengusulkan, nama sah kalau usulan keduanya sama
// (tanpa memedulikan huruf besar/kecil & spasi ganda). Mengembalikan true kalau nama berubah.
const normName = (s) => String(s).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
function proposeName(k, playerId, partnerId, name) {
  k.votes ||= {};
  k.votes[playerId] = name;
  const other = k.votes[partnerId];
  if (other && normName(other) === normName(name)) {
    k.name = other; // pakai ejaan usulan yang lebih dulu masuk
    k.votes = {};
    return true;
  }
  return false;
}

// Tampilan aman untuk dikirim ke klien (angka dibulatkan, tanpa id pemain).
function view(k) {
  const [mood, say] = moodOf(k);
  return {
    name: k.name, named: !!k.name, xp: k.xp, stage: stageOf(k.xp), mood, say,
    sleeping: k.sleeping, sick: k.sick, mess: k.mess,
    stats: { kenyang: Math.round(k.kenyang), fun: Math.round(k.fun), energy: Math.round(k.energy), bladder: Math.round(k.bladder), health: Math.round(k.health) },
    log: k.log.slice(-8).reverse().map(({ name, act, at }) => ({ name, act, at })),
  };
}

// Jalankan aksi. ctx: { coins, id, name, now, food }
// Mengembalikan { error } atau { msg, coins } (perubahan koin). Pemanggil harus memanggil tick() lebih dulu.
function act(k, action, ctx) {
  const err = (error) => ({ error });
  const done = (msg, xp, coins = 0) => {
    k.xp += xp;
    record(k, ctx.id, xp, ctx.now);
    k.log.push({ id: ctx.id, name: ctx.name, act: action, at: ctx.now });
    if (k.log.length > 30) k.log.splice(0, k.log.length - 30);
    return { msg, coins };
  };
  switch (action) {
    case 'feed': {
      if (k.sleeping) return err('Ssst, kitten lagi tidur 😴');
      if (k.kenyang >= 90) return err('Perutnya masih penuh, nanti muntah 🙀');
      const fish = ctx.food === 'fish';
      if (fish && ctx.coins < FISH_COST) return err(`Ikan butuh ${FISH_COST} 🐟, kalian baru punya ${ctx.coins}. Jawab pertanyaan buat cari ikan ya!`);
      k.kenyang = clamp(k.kenyang + (fish ? 45 : 25));
      k.bladder = clamp(k.bladder + (fish ? 15 : 10));
      if (fish) k.fun = clamp(k.fun + 10);
      return done(fish ? 'Nyam! Ikan segar 🐟😋' : 'Krauk krauk, kibble habis 😋', 2, fish ? -FISH_COST : 0);
    }
    case 'play': {
      if (k.sleeping) return err('Jangan diganggu, lagi tidur 😴');
      if (k.sick) return err('Lagi sakit, ke dokter dulu ya 🤒');
      if (k.energy < 15) return err('Kitten kecapekan. Suruh tidur dulu 😮‍💨');
      if (k.fun >= 95) return err('Udah puas main, sekarang pengen rebahan 😸');
      const partnerPlayed = k.log.some((e) => e.act === 'play' && e.id !== ctx.id && ctx.now - e.at <= PLAY_BONUS_MS);
      k.fun = clamp(k.fun + 25 + (partnerPlayed ? 10 : 0));
      k.energy = clamp(k.energy - 12);
      k.kenyang = clamp(k.kenyang - 5);
      return done(partnerPlayed ? 'Main bareng! Bonus kompak +1 🐟 ❤️' : 'Hore, main bola benang 🧶', partnerPlayed ? 4 : 2, partnerPlayed ? 1 : 0);
    }
    case 'sleep': {
      if (k.sleeping) return err('Udah tidur kok 😴');
      if (k.energy >= 90) return err('Belum ngantuk, masih segar bugar 😼');
      k.sleeping = true;
      return done('Selamat tidur… 🌙', 1);
    }
    case 'wake': {
      if (!k.sleeping) return err('Kitten sudah bangun');
      k.sleeping = false;
      if (k.energy < 30) { k.fun = clamp(k.fun - 5); return done('Dibangunin… masih ngantuk 😾', 0); }
      return done('Bangun! ☀️', 0);
    }
    case 'toilet': {
      if (k.sleeping) return err('Lagi tidur, jangan diseret ke toilet 😴');
      if (k.bladder < 30) return err('Belum kebelet kok 😺');
      k.bladder = 0;
      return done('Plong! Pasir toilet sukses 🚽', 2);
    }
    case 'clean': {
      if (!k.mess) return err('Nggak ada yang perlu dibersihkan ✨');
      k.mess = false;
      return done('Kinclong lagi! 🧹', 2);
    }
    case 'doctor': {
      if (!k.sick) return err('Kitten sehat kok, nggak perlu dokter 😸');
      const cost = Math.min(DOCTOR_COST, ctx.coins); // bayar seikhlasnya kalau koin kurang
      k.sick = false; k.health = 70;
      return done(`Disuntik sedikit, sekarang lebih baik 💉 (biaya ${cost} 🐟)`, 3, -cost);
    }
    default:
      return err('Aksi tidak dikenal');
  }
}

module.exports = { newKitten, tick, view, act, proposeName, activity, stageOf, STAGES, FISH_COST, DOCTOR_COST };
