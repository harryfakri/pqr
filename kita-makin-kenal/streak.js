'use strict';
// Streak berdua + penanda hari. Murni fungsi (tanpa I/O).
// "Hari" mengikuti zona waktu TZ_OFFSET_MIN (default 420 = WIB, UTC+7).
// days: { 'YYYY-MM-DD': [playerId, ...] } -> siapa saja yang hadir (merawat kitten / menjawab / misi) pada hari itu.
// Satu hari dianggap lengkap kalau KEDUA pemain hadir; streak = jumlah hari lengkap berturut-turut.

const TZ_OFFSET_MIN = Number(process.env.TZ_OFFSET_MIN ?? 420);
const DAY_MS = 864e5;
const KEEP_DAYS = 400;
const MILESTONES = [
  { days: 3, coins: 10 },
  { days: 7, coins: 25 },
  { days: 14, coins: 50 },
  { days: 30, coins: 100 },
];

const dayKey = (ms) => new Date(ms + TZ_OFFSET_MIN * 60000).toISOString().slice(0, 10);
const prevDay = (key) => new Date(Date.parse(key + 'T00:00:00Z') - DAY_MS).toISOString().slice(0, 10);
const complete = (days, key, ids) => !!days[key] && ids.every((id) => days[key].includes(id));

// Catat kehadiran `id` pada hari `now`.
function markPresent(days, id, now) {
  const key = dayKey(now);
  const list = (days[key] ||= []);
  if (!list.includes(id)) list.push(id);
  const oldest = dayKey(now - KEEP_DAYS * DAY_MS);
  for (const d of Object.keys(days)) if (d < oldest) delete days[d];
}

// Streak saat ini. Hari ini belum lengkap tidak langsung memutus streak: baru putus kalau kemarin pun tidak lengkap.
function streakInfo(days, ids, now) {
  const today = dayKey(now);
  const todayDone = complete(days, today, ids);
  let cursor = todayDone ? today : prevDay(today);
  let current = 0, start = null;
  while (complete(days, cursor, ids) && current < 3650) { current++; start = cursor; cursor = prevDay(cursor); }
  return {
    today, current, start, todayDone,
    atRisk: current > 0 && !todayDone,
    next: MILESTONES.find((m) => m.days > current) || null,
  };
}

module.exports = { dayKey, prevDay, markPresent, streakInfo, MILESTONES, TZ_OFFSET_MIN };
