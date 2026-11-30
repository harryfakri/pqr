'use strict';
const app = document.getElementById('app');
const TOKEN_KEY = 'kmk_token';
let token = null;
try { token = localStorage.getItem(TOKEN_KEY); } catch {}
let state = null;       // state terakhir dari server
let view = { name: 'home' }; // home | main | question
let formDraft = null;   // isi form pertanyaan yang sedang dikerjakan
let pollTimer = null;
let modal = null;
let tab = 'level'; // 'level' | 'kitten'
let renaming = false; // formulir usul nama di tab kitten
let authNotice = ''; // pesan di layar masuk (mis. sesi berakhir)
let authMode = 'login'; // 'login' | 'register'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, body) {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { authNotice = data.error || 'Sesi berakhir. Silakan masuk lagi.'; localLogout(); }
  if (!res.ok) throw new Error(data.error || 'Ada masalah, coba lagi ya.');
  return data;
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}

function setToken(t) { token = t; try { localStorage.setItem(TOKEN_KEY, t); } catch {} }
// Hapus sesi di perangkat ini saja (dipakai juga saat server menolak token).
function localLogout() {
  token = null; state = null; view = { name: 'home' }; tab = 'level'; renaming = false; modal = null; clearInterval(pollTimer);
  authMode = 'login'; // setelah keluar, yang paling mungkin dibutuhkan adalah masuk lagi
  try { localStorage.removeItem(TOKEN_KEY); } catch {}
  render();
}
// Keluar dari akun: matikan sesi di server (best effort), lalu bersihkan di perangkat. Game tetap tersimpan di akun.
async function logout() {
  try { await api('/api/logout', {}); } catch { /* sesi sudah mati / jaringan putus: tetap keluar lokal */ }
  if (token) localLogout();
}

// ---------- sinkronisasi ----------
function applyState(next) {
  const prev = state;
  state = next;
  if (next.msg) toast(next.msg);
  if (prev && next.level > prev.level) {
    const done = prev.levels[prev.level - 1];
    modal = next.finished
      ? { emoji: '🏆', title: 'Kalian tamat!', text: `Semua ${next.totalLevels} level sudah kalian lewati. Kalian benar-benar makin kenal 💞` }
      : { emoji: '🎉', title: `Naik ke Level ${next.level}!`, text: `Level "${done.title}" selesai. Kalian makin kenal nih 💞` };
    view = { name: 'main' };
  }
}
async function refresh() {
  try {
    const next = await api('/api/state');
    const changed = JSON.stringify(next) !== JSON.stringify(state);
    if (changed) {
      applyState(next);
      // jangan merusak form yang sedang diisi
      const typing = document.activeElement && document.activeElement.matches('input, textarea');
      if (!(view.name === 'question' && view.editing) && !typing) render();
    }
  } catch { /* abaikan error jaringan sesaat */ }
}
function startPolling() { clearInterval(pollTimer); pollTimer = setInterval(refresh, 4000); }

// ---------- tampilan ----------
function render() {
  if (!token || !state) return renderAuth();
  if (state.noRoom) return renderLobby();
  if (!state.partner) return renderWaiting();
  if (view.name === 'question' && !state.finished) return renderQuestion();
  if (tab === 'kitten') return renderKitten();
  renderMain();
}

const inviteCode = () => (new URLSearchParams(location.search).get('kode') || '').toUpperCase().slice(0, 6);

async function enterGame(auth) {
  setToken(auth.token);
  state = await api('/api/state');
  view = { name: 'main' };
  startPolling();
  render();
}

function renderAuth(error = '') {
  const reg = authMode === 'register';
  const notice = error || authNotice;
  authNotice = '';
  app.innerHTML = `
    <div class="hero"><span class="logo">💞</span><h1>Kita Makin Kenal</h1>
      <p class="muted">Game santai buat berdua. Jawab, tebak, ketawa, lalu makin dekat.</p></div>
    ${inviteCode() ? `<div class="verdict yes" style="margin-bottom:12px">💌 Pasanganmu mengundangmu! Masuk atau daftar dulu, kodenya terisi otomatis.</div>` : ''}
    ${notice ? `<div class="error" role="alert">${esc(notice)}</div>` : ''}
    <div class="tabs" role="tablist" style="margin-bottom:14px">
      <button role="tab" type="button" aria-selected="${!reg}" data-mode="login">Masuk</button>
      <button role="tab" type="button" aria-selected="${reg}" data-mode="register">Daftar</button>
    </div>
    <form class="card" id="f-auth" novalidate>
      <h2>${reg ? 'Buat akun' : 'Masuk lagi'}</h2>
      ${reg ? `<label for="a-name">Nama panggilan</label>
      <input type="text" id="a-name" maxlength="24" autocomplete="nickname" placeholder="mis. Rani" required>` : ''}
      <label for="a-email">Email</label>
      <input type="email" id="a-email" maxlength="254" autocomplete="username" inputmode="email" placeholder="kamu@email.com" required>
      <label for="a-pass">Kata sandi</label>
      <input type="password" id="a-pass" maxlength="200" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="${reg ? 'minimal 8 karakter' : 'kata sandimu'}" required>
      <label class="check"><input type="checkbox" id="a-show"> Tampilkan kata sandi</label>
      <button class="btn" type="submit" id="a-submit">${reg ? 'Daftar 💌' : 'Masuk 💕'}</button>
      <p class="muted small" style="margin:12px 0 0">${reg ? 'Satu akun untuk satu orang. Pasanganmu mendaftar dengan akunnya sendiri; kalian dihubungkan lewat kode undangan.' : 'Game kalian tersimpan di akun, jadi bisa dilanjutkan dari HP atau browser mana pun.'}</p>
    </form>`;
  app.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { authMode = b.dataset.mode; renderAuth(); }; });
  document.getElementById('a-show').onchange = (e) => { document.getElementById('a-pass').type = e.target.checked ? 'text' : 'password'; };
  document.getElementById('f-auth').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('a-submit');
    const body = { email: document.getElementById('a-email').value, password: document.getElementById('a-pass').value };
    if (reg) body.name = document.getElementById('a-name').value;
    btn.disabled = true;
    try { await enterGame(await api(reg ? '/api/register' : '/api/login', body)); }
    catch (er) { renderAuth(er.message); }
  };
}

function renderLobby(error = '') {
  const code = inviteCode();
  app.innerHTML = `
    <div class="topbar"><div class="names">Hai, ${esc(state.account.name)} 👋</div><button class="link small" id="logout">Keluar</button></div>
    <p class="muted small" style="margin-top:-6px">Masuk sebagai ${esc(state.account.email)}</p>
    ${error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}
    <div class="hero" style="padding:8px 0"><span class="logo">🐱</span><h2>Mulai bareng pasanganmu</h2></div>
    <form class="card" id="f-join" ${code ? 'style="border-color:var(--rose)"' : ''}>
      <h2>Pasanganmu sudah bikin ruang?</h2>
      <label for="j-code">Kode undangan</label>
      <input type="text" id="j-code" class="code-input" maxlength="6" autocomplete="off" placeholder="ABC123" value="${esc(code)}" required>
      <button class="btn" type="submit">Gabung 💕</button>
    </form>
    <div class="card center">
      <h2>Belum ada yang bikin ruang?</h2>
      <p class="muted small">Kamu yang mulai, nanti dapat kode untuk dikirim ke pasanganmu.</p>
      <button class="btn ghost" id="create">Buat ruang berdua 💌</button>
    </div>`;
  bindLogout();
  const done = async (path, body) => {
    try { applyState(await api(path, body)); history.replaceState(null, '', location.pathname); view = { name: 'main' }; render(); }
    catch (e) { renderLobby(e.message); }
  };
  document.getElementById('f-join').onsubmit = (e) => { e.preventDefault(); done('/api/join', { code: document.getElementById('j-code').value }); };
  document.getElementById('create').onclick = () => done('/api/create', {});
}

function topbar() {
  return `<div class="topbar"><div class="names">${esc(state.me.name)} <span class="heart">♥</span> ${esc(state.partner ? state.partner.name : '…')}</div>
    <button class="link small" id="logout">Keluar</button></div>`;
}
function tabs() {
  const alert = state.kitten.mood !== 'senang' && state.kitten.mood !== 'tidur' ? ' <span class="dot" aria-label="perlu perhatian"></span>' : '';
  return `<nav class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'level'}" data-tab="level">💞 Level</button>
    <button role="tab" aria-selected="${tab === 'kitten'}" data-tab="kitten">🐱 ${esc(state.kitten.name || 'Kitten')}${alert}</button></nav>`;
}
function streakBar() {
  const st = state.streak;
  if (!st) return '';
  const p = esc(state.partner.name), me = esc(state.me.name);
  const who = `<span class="who ${st.me ? 'on' : ''}">${st.me ? '✓' : '⏳'} ${me}</span> <span class="who ${st.partner ? 'on' : ''}">${st.partner ? '✓' : '⏳'} ${p}</span>`;
  let head, hint;
  if (st.todayDone) { head = `🔥 <b>${st.current} hari</b> berturut-turut`; hint = 'Hari ini kalian berdua sudah hadir. Mantap!'; }
  else if (st.atRisk) { head = `⚠️ Streak <b>${st.current} hari</b> terancam putus`; hint = `${!st.me && !st.partner ? 'Kalian berdua' : !st.me ? me : p} belum hadir hari ini. Rawat kitten atau jawab pertanyaan ya.`; }
  else { head = '🔥 Mulai streak berdua!'; hint = 'Streak jalan kalau kalian berdua hadir tiap hari.'; }
  const next = st.next ? `Target ${st.next.days} hari: +${st.next.coins} 🐟` : 'Semua target streak tercapai 🏅';
  return `<div class="streak ${st.atRisk ? 'risk' : ''}"><div class="s-top"><span>${head}</span><span class="who-row">${who}</span></div>
    <p class="muted small" style="margin:4px 0 0">${hint} · ${next} · Rekor ${st.best} hari</p></div>`;
}
function bindTabs() {
  app.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; view = { name: 'main' }; render(); }; });
}
function bindLogout() {
  const b = document.getElementById('logout');
  if (b) b.onclick = () => { if (confirm('Keluar dari akun? Game kalian tetap tersimpan. Masuk lagi dengan email dan kata sandimu untuk melanjutkan.')) logout(); };
}

function renderWaiting() {
  const link = `${location.origin}/?kode=${state.code}`;
  app.innerHTML = `${topbar()}
    <div class="card center">
      <div style="font-size:2.5rem">🕰️</div>
      <h2>Tinggal nunggu doi nih</h2>
      <p class="muted">Kirim kode ini ke pasanganmu, lalu minta dia pilih "Gabung".</p>
      <div class="code-box" aria-label="Kode undangan">${esc(state.code)}</div>
      <div class="row">
        <button class="btn sm" id="copy-code">Salin kode</button>
        <button class="btn sm ghost" id="copy-link">Salin link</button>
      </div>
      <p class="muted small" style="margin-top:14px">Halaman ini otomatis lanjut begitu pasanganmu bergabung. Boleh keluar dulu, ruang ini tetap menunggu.</p>
      <button class="link small" id="leave">Batalkan ruang ini</button>
    </div>`;
  bindLogout();
  document.getElementById('leave').onclick = async () => {
    if (!confirm('Batalkan ruang ini? Kodenya tidak berlaku lagi dan kamu bisa membuat atau bergabung ke ruang lain.')) return;
    try { applyState(await api('/api/leave', {})); render(); } catch (e) { toast(e.message); }
  };
  const copy = async (txt, msg) => { try { await navigator.clipboard.writeText(txt); toast(msg); } catch { toast(txt); } };
  document.getElementById('copy-code').onclick = () => copy(state.code, 'Kode disalin ✔');
  document.getElementById('copy-link').onclick = () => copy(link, 'Link disalin ✔');
}

// Peta level bisa digeser menyamping; tampilkan level yang sedang dijalani di tengah.
function centerMap() {
  const map = app.querySelector('.map');
  const now = map && (map.querySelector('.node.now') || map.querySelector('.node.done:last-child'));
  if (now) map.scrollLeft = now.offsetLeft - map.clientWidth / 2 + now.clientWidth / 2;
}

function renderMain() {
  const s = state;
  const map = `<div class="map" role="list">${s.levels.map((l) => {
    const cls = s.finished || l.id < s.level ? 'done' : l.id === s.level ? 'now' : 'lock';
    return `<div class="node ${cls}" role="listitem"><span class="e">${cls === 'lock' ? '🔒' : cls === 'done' ? '✅' : l.emoji}</span>Lv ${l.id}<br>${esc(l.title)}</div>`;
  }).join('')}</div>`;

  if (s.finished) {
    const avg = s.history.length ? Math.round(s.history.reduce((t, h) => t + h.percent, 0) / s.history.length) : 0;
    const rows = s.history.map((h) => {
      const l = s.levels[h.level - 1];
      return `<li><span>${l.emoji} Level ${h.level} · ${esc(l.title)}</span><b>${h.percent}%</b></li>`;
    }).join('');
    app.innerHTML = `${topbar()}${tabs()}${streakBar()}${map}
      <div class="card center"><div style="font-size:3rem">🏆</div><h2>Kalian tamat semua ${s.totalLevels} level!</h2>
      <p>Rata-rata kecocokan kalian <b>${avg}%</b>. Dari selera sampai mimpi, kalian sudah saling kenal jauh lebih dalam 💞</p>
      <ul class="final">${rows}</ul>
      <p class="muted small" style="margin-top:12px">Mengenal pasangan itu nggak ada habisnya. Teruskan merawat kitten dan streak kalian 🐱🔥. Pertanyaan lanjutan setelah tamat belum tersedia.</p></div>${modalHtml()}`;
    bindLogout(); bindTabs(); bindModal(); centerMap(); return;
  }

  const c = s.current;
  const pct = Math.round((c.revealedCount / c.questions.length) * 100);
  const items = c.questions.map((q, i) => {
    const b = q.lockedToday ? '<span class="badge wait">🔒 Besok</span>' : q.status === 'revealed' ? '<span class="badge ok">Terbuka</span>' : q.status === 'waiting' ? `<span class="badge wait">Nunggu ${esc(s.partner.name)}</span>` : q.partnerAnswered ? '<span class="badge">Giliranmu!</span>' : '<span class="badge">Belum</span>';
    return `<button class="qitem" data-q="${q.id}"><span class="n">${i + 1}</span><span class="t">${esc(q.text)}</span>${b}</button>`;
  }).join('');

  let extra = '';
  if (c.phase === 'mission') {
    const m = c.mission;
    extra = `<div class="card"><h3>🎯 Misi Dunia Nyata</h3><p>${esc(m.text)}</p>
      ${m.meDone ? `<p class="muted">Kamu sudah centang. ${m.partnerDone ? '' : `Nunggu ${esc(s.partner.name)} juga ya…`}</p>`
        : `<button class="btn" id="mission">Sudah kami lakukan 💞</button>`}
      <p class="muted small" style="margin-top:8px">Level berikutnya terbuka kalau kalian berdua sudah melakukan misi ini${c.gate.required ? ' dan kitten sudah cukup besar' : ''}.</p></div>
      ${m.meDone && m.partnerDone && !c.gate.ok ? `<div class="card"><h3>🐱 Tinggal nunggu kitten tumbuh</h3>
        <p>Misi sudah beres! Level berikutnya butuh kitten tahap <b>${esc(c.gate.stage)}</b> (${c.gate.xp}/${c.gate.needXp} poin). Rawat bareng-bareng ya.</p>
        <button class="btn ghost" data-tab="kitten">Ke kitten 🐾</button></div>` : ''}`;
  } else if (c.phase === 'retry') {
    extra = `<div class="card"><h3>🔁 Belum nyambung banget nih</h3>
      <p>Skor kalian ${c.percent}%, sedangkan syarat naik level ${s.passScore}%. Baca dulu "Topik buat dibicarakan" di bawah, ngobrol, lalu ulang level ini.</p>
      <button class="btn" id="retry">Ulang dengan pertanyaan baru 🎲</button>
      <p class="muted small" style="margin:6px 0 12px">${c.freshEnough ? 'Semua pertanyaannya belum pernah muncul.' : 'Stok pertanyaan baru level ini menipis, sebagian bisa muncul lagi.'}</p>
      <button class="btn ghost" id="retry-same">Ulang dengan pertanyaan yang sama 🔁</button>
      <p class="muted small" style="margin-top:6px">Cocok kalau kalian merasa tadi masih salah paham atau belum tepat jawabnya.</p></div>`;
  }

  const talk = c.questions.filter((q) => q.status === 'revealed' && q.result.talk);
  const talkHtml = talk.length ? `<div class="card"><h3>💬 Topik buat dibicarakan</h3>
    <p class="muted small">Jawaban yang beda bukan salah, cuma peluang buat ngobrol.</p>
    <ul class="talk-list">${talk.map((q) => `<li>${esc(q.text)}</li>`).join('')}</ul></div>` : '';

  app.innerHTML = `${topbar()}${tabs()}${streakBar()}${map}
    <div class="card">
      <div class="score"><div class="ring" style="--p:${c.percent}"><span>${c.percent}%</span></div>
        <div><h2>${c.emoji} ${esc(c.title)}</h2><p class="muted" style="margin:0">${esc(c.desc)}</p></div></div>
      <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <p class="muted small">${c.revealedCount} dari ${c.questions.length} pertanyaan terbuka · skor kecocokan minimal ${s.passScore}% buat naik</p>
      <p class="small" style="margin:0 0 4px">📅 Pertanyaan baru hari ini: <b>${s.daily.used}/${s.daily.limit}</b> <span class="muted">${s.daily.remaining ? '' : '· jatah habis, lanjut besok'}</span></p>
      ${c.gate.required ? `<p class="small" style="margin:0">🐱 Syarat naik: kitten tahap <b>${esc(c.gate.stage)}</b> <span class="muted">(${Math.min(c.gate.xp, c.gate.needXp)}/${c.gate.needXp} poin)</span> ${c.gate.ok ? '✅' : ''}</p>` : ''}
    </div>
    <ul class="qlist" style="padding:0">${items}</ul>${extra}${talkHtml}${modalHtml()}`;
  bindLogout(); bindTabs(); bindModal(); centerMap();
  app.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { view = { name: 'question', id: b.dataset.q, step: 1, self: null, guess: null }; render(); }; });
  app.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; render(); }; });
  const m = document.getElementById('mission');
  if (m) m.onclick = async () => { m.disabled = true; try { applyState(await api('/api/mission', {})); render(); } catch (e) { toast(e.message); m.disabled = false; } };
  for (const [id, same] of [['retry', false], ['retry-same', true]]) {
    const r = document.getElementById(id);
    if (r) r.onclick = async () => { try { applyState(await api('/api/retry', { same })); view = { name: 'main' }; render(); } catch (e) { toast(e.message); } };
  }
}

const ACT_LABEL = { feed: 'kasih makan', play: 'ajak main', sleep: 'menidurkan', wake: 'membangunkan', toilet: 'antar ke toilet', clean: 'bersihkan', doctor: 'bawa ke dokter' };
// Perawatan kitten: pra-cek -> permainan kecil (kalau ada) -> panggil API yang sama seperti sebelumnya.
// Aturan dan hasilnya tetap diputuskan server; permainan hanya tampilan.
let caring = false;
async function performCare(action, food) {
  try { applyState(await api('/api/kitten/act', { action, food })); render(); reactCat(action); }
  catch (e) { toast(e.message); }
}
async function startCare(action, food) {
  if (caring) return;
  caring = true;
  try {
    const k = state.kitten;
    const why = window.KittenPlay && KittenPlay.blockedReason(action, k, state.coins, food);
    if (why) { toast(why); return; } // pasti ditolak server: jangan ajak main dulu
    if (window.KittenPlay && KittenPlay.has(action)) {
      const result = await KittenPlay.run(action, { name: k.name || 'Kitten', stage: k.stage.index, mood: k.mood, food });
      if (result === 'cancel') return;
    }
    await performCare(action, food);
  } finally { caring = false; }
}

// Putar animasi singkat pada kucing (makan, main, dll.). Aman dipanggil kapan saja.
function reactCat(action) {
  const art = app.querySelector('.cat-art');
  if (!art) return;
  const cls = action === 'pet' ? 'pet' : `do-${action}`;
  art.classList.remove('pet', 'do-feed', 'do-play', 'do-toilet', 'do-clean', 'do-doctor');
  void art.getBoundingClientRect(); // reset animasi
  art.classList.add(cls);
  setTimeout(() => art.classList.remove(cls), 2200);
}
function ago(ts) {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} jam lalu` : `${Math.round(h / 24)} hari lalu`;
}

function renderKitten() {
  const k = state.kitten;
  const bar = (label, icon, v, invert) => {
    const low = invert ? v >= 70 : v <= 30;
    return `<div class="stat${low ? ' low' : ''}"><span>${icon} ${label}</span><div class="bar" role="progressbar" aria-label="${label}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100"><i style="width:${v}%"></i></div><b>${v}</b></div>`;
  };
  const st = k.stats, sg = k.stage;
  const xpPct = sg.next ? Math.round(((k.xp - sg.min) / (sg.next - sg.min)) * 100) : 100;
  app.innerHTML = `${topbar()}${tabs()}${streakBar()}
    <div class="card center kitten-card">
      ${catSvg(k.mood, sg.index, `${k.name || 'Kitten'}, tahap ${sg.name}`)}
      <h2>${esc(k.name || 'Kitten tanpa nama')} ${k.named ? '<button class="link small" id="rename" aria-label="Usulkan nama baru">✏️</button>' : ''}</h2>
      <p class="say">“${esc(k.say)}”</p>
      <div class="badges"><span class="badge">${sg.name}</span><span class="badge ok">🐟 ${state.coins}</span>${k.sick ? '<span class="badge wait">Sakit</span>' : ''}${k.mess ? '<span class="badge wait">Kotor</span>' : ''}</div>
      <div class="bar" style="margin-top:12px" title="Pertumbuhan"><i style="width:${xpPct}%"></i></div>
      <p class="muted small">${sg.next ? `Tumbuh jadi tahap berikutnya: ${k.xp}/${sg.next} poin` : 'Sudah dewasa! 🎉'}</p>
      ${gateHint()}
    </div>
    ${namingCard(k)}
    <div class="card stats">
      ${bar('Kenyang', '🍗', st.kenyang)}${bar('Senang', '🎾', st.fun)}${bar('Energi', '⚡', st.energy)}${bar('Kebelet', '🚽', st.bladder, true)}${bar('Sehat', '❤️', st.health)}
    </div>
    <div class="card"><h3>Urus berdua</h3>
      <div class="acts">
        <button class="act" data-a="feed" data-food="kibble">🍽️<span>Kibble<small>gratis</small></span></button>
        <button class="act" data-a="feed" data-food="fish">🐟<span>Ikan enak<small>3 🐟</small></span></button>
        <button class="act" data-a="play">🧶<span>Main</span></button>
        <button class="act" data-a="${k.sleeping ? 'wake' : 'sleep'}">${k.sleeping ? '☀️' : '🌙'}<span>${k.sleeping ? 'Bangunkan' : 'Tidurkan'}</span></button>
        <button class="act" data-a="toilet">🚽<span>Toilet</span></button>
        <button class="act${k.mess ? ' need' : ''}" data-a="clean">🧹<span>Bersihkan</span></button>
        <button class="act${k.sick ? ' need' : ''}" data-a="doctor">🏥<span>Dokter<small>~5 🐟</small></span></button>
      </div>
      <p class="muted small" style="margin-top:10px">Main di waktu yang berdekatan dengan pasanganmu (15 menit) dapat bonus kompak. Jawab pertanyaan untuk dapat 🐟.</p>
    </div>
    ${activityCard(k)}
    ${k.log.length ? `<div class="card"><h3>Riwayat perawatan</h3><ul class="log">${k.log.map((l) => `<li><b>${esc(l.name)}</b> ${ACT_LABEL[l.act] || l.act} <span class="muted">· ${ago(l.at)}</span></li>`).join('')}</ul></div>` : ''}
    ${modalHtml()}`;
  bindLogout(); bindTabs(); bindModal();
  app.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => startCare(b.dataset.a, b.dataset.food); });
  const art = app.querySelector('.cat-art');
  if (art) art.onclick = () => { reactCat('pet'); if (Math.random() < .5) toast(k.sleeping ? 'Zzz… 💤' : k.mood === 'senang' ? 'Purr purr 💕' : 'Meong 🐾'); };
  const rn = document.getElementById('rename');
  if (rn) rn.onclick = () => { renaming = true; renderKitten(); };
  const nf = document.getElementById('name-form');
  if (nf) {
    nf.onsubmit = async (e) => {
      e.preventDefault();
      try { applyState(await api('/api/kitten/name', { name: document.getElementById('name-in').value })); renaming = !!state.kitten.naming.mine; render(); }
      catch (er) { toast(er.message); }
    };
    const ag = document.getElementById('name-agree');
    if (ag) ag.onclick = async () => { try { applyState(await api('/api/kitten/name', { agree: true })); renaming = false; render(); } catch (er) { toast(er.message); } };
    const cx = document.getElementById('name-cancel');
    if (cx) cx.onclick = () => { renaming = false; render(); };
  }
}

function namingCard(k) {
  const n = k.naming, p = esc(state.partner.name);
  if (k.named && !renaming && !n.partner && !n.mine) return ''; // ada usulan yang menggantung -> tetap tampil
  return `<div class="card"><h3>${k.named ? '✏️ Usul nama baru' : '🐾 Kasih nama kitten kalian'}</h3>
    <p class="muted small">Nama baru sah kalau <b>kalian berdua</b> sepakat: usulkan nama yang sama, atau setujui usulan pasanganmu.</p>
    ${n.partner ? `<div class="verdict talk" style="margin:0 0 10px">${p} mengusulkan <b>${esc(n.partner)}</b>
      <button class="btn sm" id="name-agree" type="button" style="margin-left:8px">Setuju 👍</button></div>` : `<p class="muted small">${p} belum mengusulkan nama.</p>`}
    ${n.mine ? `<p class="small">Usulanmu: <b>${esc(n.mine)}</b>. ${n.partner ? 'Beda dengan usulan pasanganmu, diskusikan dulu ya 💬' : `Nunggu ${p} setuju…`}</p>` : ''}
    <form id="name-form">
      <input type="text" id="name-in" maxlength="16" placeholder="mis. Mochi, Bola Bulu, Cimol" value="${esc(n.mine || '')}" required aria-label="Usulan nama">
      <div class="row"><button class="btn" type="submit">${n.mine ? 'Ganti usulanku' : 'Usulkan nama'}</button>${k.named && !n.mine ? '<button class="btn ghost" type="button" id="name-cancel">Batal</button>' : ''}</div>
    </form></div>`;
}

function activityCard(k) {
  const rows = k.activity.map((a) => `<div class="arow">
      <div class="top"><b>${esc(a.name)}${a.me ? ' (kamu)' : ''}</b><span class="badge ${a.level.label === 'Baru mulai' ? '' : 'ok'}">${a.level.emoji} ${a.level.label}</span></div>
      <div class="bar${a.me ? '' : ' alt'}" role="progressbar" aria-label="Keaktifan ${esc(a.name)} 7 hari" aria-valuenow="${a.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${a.pct}%"></i></div>
      <p class="muted small" style="margin:0">${a.week} poin minggu ini · ${a.actions} aksi total · ${a.last ? 'terakhir ' + ago(a.last) : 'belum pernah merawat'}</p>
    </div>`).join('');
  const [me, other] = [k.activity.find((a) => a.me), k.activity.find((a) => !a.me)];
  const share = me && other && me.share !== null
    ? `<div class="share" role="img" aria-label="Kontribusi ${esc(me.name)} ${me.share}%, ${esc(other.name)} ${other.share}%"><i style="width:${me.share}%"></i><i class="alt" style="width:${other.share}%"></i></div>
       <p class="small" style="display:flex;justify-content:space-between;margin:4px 0 0"><span>${esc(me.name)} ${me.share}%</span><span>${esc(other.name)} ${other.share}%</span></p>`
    : '<p class="muted small">Belum ada perawatan. Yuk mulai, kitten nungguin 🐾</p>';
  return `<div class="card"><h3>Keaktifan merawat</h3>
    <p class="muted small">Dihitung dari perawatan 7 hari terakhir. Bukan lomba, cuma cermin siapa yang sering turun tangan 🐾</p>
    ${rows}<h4 style="margin:14px 0 6px">Kontribusi berdua (sejak awal)</h4>${share}</div>`;
}

function gateHint() {
  const c = state.current;
  if (!c || state.finished || !c.gate.required) return '';
  return `<p class="small" style="margin:6px 0 0">🔒 Naik dari Level ${c.id} butuh kitten tahap <b>${esc(c.gate.stage)}</b>: ${c.gate.ok ? 'sudah tercapai ✅' : `${c.gate.xp}/${c.gate.needXp} poin`}</p>`;
}

function modalHtml() {
  return modal ? `<div class="modal" role="dialog" aria-modal="true"><div class="card"><div class="big">${modal.emoji}</div><h2>${esc(modal.title)}</h2><p>${esc(modal.text)}</p><button class="btn" id="modal-ok">Lanjut</button></div></div>` : '';
}
function bindModal() { const b = document.getElementById('modal-ok'); if (b) b.onclick = () => { modal = null; render(); }; }

function renderQuestion() {
  const q = state.current.questions.find((x) => x.id === view.id);
  if (!q) { view = { name: 'main' }; return render(); }
  const partner = esc(state.partner.name);
  const back = `<button class="link" id="back">← Kembali</button>`;
  const idx = state.current.questions.indexOf(q) + 1;
  const head = `<p class="step">Pertanyaan ${idx} dari ${state.current.questions.length}</p><p class="qtext">${esc(q.text)}</p>`;

  // sudah dijawab: tampilkan hasil / status menunggu
  if (q.status !== 'open') {
    view.editing = false;
    let body = '';
    if (q.status === 'waiting') {
      body = `<div class="card center"><div style="font-size:2rem">⏳</div><p>Jawabanmu sudah tersimpan. Nunggu <b>${partner}</b> menjawab, nanti kebuka bareng ya.</p>
        ${q.type === 'ceritakan' ? '' : `<p class="muted small">Jawabanmu: ${esc(q.mine.self)}${q.mine.guess ? ` · Tebakanmu: ${esc(q.mine.guess)}` : ''}</p>`}</div>`;
    } else if (q.type === 'ceritakan') {
      body = `<div class="cmp" style="grid-template-columns:1fr"><div><b>${esc(state.me.name)}</b><div class="story">${esc(q.mine.text)}</div></div>
        <div><b>${partner}</b><div class="story">${esc(q.theirs.text)}</div></div></div>
        <div class="verdict yes">Baca pelan-pelan, lalu bilang satu hal yang bikin kamu terkesan 💬</div>`;
    } else if (q.type === 'tebak') {
      body = `<div class="cmp"><div><b>${esc(state.me.name)} jawab</b>${esc(q.mine.self)}</div><div><b>${partner} menebak</b>${esc(q.theirs.guess)}</div>
        <div><b>${partner} jawab</b>${esc(q.theirs.self)}</div><div><b>${esc(state.me.name)} menebak</b>${esc(q.mine.guess)}</div></div>
        <div class="verdict ${q.result.talk ? 'talk' : 'yes'}">${q.result.got === 2 ? 'Dua-duanya benar! Kalian memang jodoh 🎯' : q.result.got === 1 ? 'Satu benar, satu meleset. Lumayan! 😄' : 'Dua-duanya meleset. Seru nih buat ngobrol 😅'}</div>`;
    } else {
      body = `<div class="cmp"><div><b>${esc(state.me.name)}</b>${esc(q.mine.self)}</div><div><b>${partner}</b>${esc(q.theirs.self)}</div></div>
        <div class="verdict ${q.result.match ? 'yes' : 'talk'}">${q.result.match ? 'Sepakat! Satu frekuensi 💞' : 'Beda pilihan. Coba ceritakan alasan masing-masing 💬'}</div>`;
    }
    app.innerHTML = `${back}${head}${body}`;
    document.getElementById('back').onclick = () => { view = { name: 'main' }; render(); };
    return;
  }

  // jatah harian habis: pertanyaan baru belum bisa dibuka
  if (q.lockedToday) {
    view.editing = false;
    app.innerHTML = `${back}${head}<div class="card center"><div style="font-size:2rem">🔒</div>
      <p>Jatah <b>${state.daily.limit} pertanyaan baru</b> hari ini sudah habis. Pertanyaan ini kebuka besok.</p>
      <p class="muted small">Sambil nunggu, rawat kitten bareng-bareng yuk 🐱</p>
      <button class="btn" id="to-kitten">Ke kitten 🐾</button></div>`;
    document.getElementById('back').onclick = () => { view = { name: 'main' }; render(); };
    document.getElementById('to-kitten').onclick = () => { tab = 'kitten'; view = { name: 'main' }; render(); };
    return;
  }

  // belum dijawab: form
  view.editing = true;
  const submit = async (payload) => {
    try { applyState(await api('/api/answer', { qid: q.id, ...payload })); view.editing = false; toast('Tersimpan ✔'); render(); }
    catch (e) { toast(e.message); }
  };
  if (q.type === 'ceritakan') {
    app.innerHTML = `${back}${head}<p class="muted small">Jawabanmu baru dibaca ${partner} setelah ${partner} juga menulis.</p>
      <textarea id="story" maxlength="600" placeholder="Tulis dengan jujur ya…">${esc(view.text || '')}</textarea>
      <button class="btn" id="send">Kirim cerita 💌</button>`;
    document.getElementById('story').oninput = (e) => { view.text = e.target.value; };
    document.getElementById('send').onclick = () => submit({ text: view.text || '' });
  } else {
    const isGuess = q.type === 'tebak' && view.step === 2;
    const pick = isGuess ? view.guess : view.self;
    const label = isGuess ? `Langkah 2: tebak, <b>${partner}</b> bakal jawab apa?` : q.type === 'tebak' ? 'Langkah 1: jawab tentang dirimu' : 'Pilih jawabanmu';
    app.innerHTML = `${back}${head}<p class="muted">${label}</p>
      <div class="opts">${q.options.map((o) => `<button class="opt" aria-pressed="${pick === o}" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>
      <button class="btn" id="next" ${pick ? '' : 'disabled'}>${q.type === 'tebak' && !isGuess ? 'Lanjut: tebak pasangan →' : 'Kunci jawaban 🔒'}</button>`;
    app.querySelectorAll('.opt').forEach((b) => { b.onclick = () => { if (isGuess) view.guess = b.dataset.o; else view.self = b.dataset.o; renderQuestion(); }; });
    document.getElementById('next').onclick = () => {
      if (q.type === 'tebak' && !isGuess) { view.step = 2; renderQuestion(); }
      else submit(q.type === 'tebak' ? { self: view.self, guess: view.guess } : { self: view.self });
    };
  }
  document.getElementById('back').onclick = () => { view = { name: 'main' }; render(); };
}

// ---------- mulai ----------
(async function init() {
  if (token) {
    try { state = await api('/api/state'); view = { name: 'main' }; startPolling(); } catch { /* sesi tidak valid -> api() sudah keluar lokal dengan pesan */ }
  }
  render();
})();
