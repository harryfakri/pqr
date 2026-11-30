'use strict';
// Permainan perawatan kitten (hanya tampilan; aturan, skor, dan data tetap diputuskan server).
//
// Alur: tombol aksi -> blockedReason() memeriksa apakah aksi pasti ditolak server (agar tidak main dulu lalu ditolak)
//       -> KittenPlay.run(aksi) membuka permainan -> kalau selesai ('done') atau dilewati ('skip'), app.js memanggil
//       POST /api/kitten/act seperti biasa. Dibatalkan ('cancel') = tidak ada yang terjadi.
//
// Berkas ini juga bisa di-require di Node (hanya mengekspor blockedReason) supaya aturannya bisa dites terhadap server.
(function (root) {
  const FISH_COST = 3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- aturan pra-cek ----------
  // Cermin ringan dari Kitten.act() di server. Hanya menolak kalau PASTI ditolak server: stat di state dibulatkan,
  // jadi kasus batas (mis. kenyang 90) sengaja dibiarkan lewat dan server yang memutuskan. Dites di tests/play.js.
  function blockedReason(action, k, coins = 0, food = 'kibble') {
    const s = k.stats;
    switch (action) {
      case 'feed':
        if (k.sleeping) return 'Ssst, kitten lagi tidur 😴';
        if (s.kenyang >= 91) return 'Perutnya masih penuh, nanti muntah 🙀';
        // kenyang tepat 90 = kasus batas: server memeriksa "perut penuh" lebih dulu, jadi alasannya diserahkan ke server
        if (food === 'fish' && coins < FISH_COST && s.kenyang !== 90) return `Ikan butuh ${FISH_COST} 🐟, kalian baru punya ${coins}. Jawab pertanyaan buat cari ikan ya!`;
        return null;
      case 'play':
        if (k.sleeping) return 'Jangan diganggu, lagi tidur 😴';
        if (k.sick) return 'Lagi sakit, ke dokter dulu ya 🤒';
        if (s.energy <= 14) return 'Kitten kecapekan. Suruh tidur dulu 😮‍💨';
        if (s.energy === 15) return null; // kasus batas: server memeriksa energi lebih dulu
        if (s.fun >= 96) return 'Udah puas main, sekarang pengen rebahan 😸';
        return null;
      case 'sleep':
        if (k.sleeping) return 'Udah tidur kok 😴';
        if (s.energy >= 91) return 'Belum ngantuk, masih segar bugar 😼';
        return null;
      case 'toilet':
        if (k.sleeping) return 'Lagi tidur, jangan diseret ke toilet 😴';
        if (s.bladder <= 29) return 'Belum kebelet kok 😺';
        return null;
      case 'clean':
        return k.mess ? null : 'Nggak ada yang perlu dibersihkan ✨';
      case 'doctor':
        return k.sick ? null : 'Kitten sehat kok, nggak perlu dokter 😸';
      default:
        return null;
    }
  }

  if (typeof document === 'undefined') { // Node: hanya aturan
    module.exports = { blockedReason, FISH_COST };
    return;
  }

  // ---------- util DOM ----------
  const GAMES = {};
  const register = (action, def) => { GAMES[action] = def; };
  const has = (action) => !!GAMES[action];
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const pt = (e, scene) => { const r = scene.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const rectOf = (el, scene) => {
    const r = el.getBoundingClientRect(), s = scene.getBoundingClientRect();
    return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height, cx: r.left - s.left + r.width / 2, cy: r.top - s.top + r.height / 2 };
  };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- kerangka: overlay layar penuh ----------
  let current = null;

  function run(action, ctx) {
    const def = GAMES[action];
    if (!def || current) return Promise.resolve(def ? 'cancel' : 'skip');
    return new Promise((resolve) => {
      const prevFocus = document.activeElement;
      const el = h('div', 'mg', `
        <div class="mg-top"><button type="button" class="mg-x" aria-label="Batal">✕</button><h2 class="mg-title"></h2></div>
        <p class="mg-hint" aria-live="polite"></p>
        <div class="mg-bar" role="progressbar" aria-label="Kemajuan" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
        <div class="mg-extra"></div>
        <div class="mg-scene" data-game="${action}"></div>
        <div class="mg-foot"><button type="button" class="link" data-skip>Lewati permainan</button></div>`);
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      const cleanups = [];
      let finished = false;
      let closed = false;

      const g = {
        el, ctx,
        scene: el.querySelector('.mg-scene'),
        extra: el.querySelector('.mg-extra'),
        value: 0,
        get finished() { return finished; },
        hint(t) { el.querySelector('.mg-hint').textContent = t; },
        progress(p) {
          const v = Math.round(clamp(p, 0, 1) * 100);
          const bar = el.querySelector('.mg-bar');
          bar.firstElementChild.style.width = `${v}%`;
          bar.setAttribute('aria-valuenow', String(v));
          g.value = v;
        },
        on(target, type, fn, opts) { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); },
        later(fn, ms) { const id = setTimeout(() => { if (!closed) fn(); }, ms); cleanups.push(() => clearTimeout(id)); return id; },
        loop(fn) {
          let last = performance.now(), id;
          const tick = (t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; if (!closed) fn(dt, t); id = requestAnimationFrame(tick); };
          id = requestAnimationFrame(tick);
          cleanups.push(() => cancelAnimationFrame(id));
        },
        fx(x, y, text, ms = 1000, cls = '') {
          const e = h('div', cls ? `mg-fx ${cls}` : 'mg-fx');
          e.textContent = text;
          e.style.left = `${x}px`; e.style.top = `${y}px`;
          g.scene.appendChild(e);
          g.later(() => e.remove(), ms);
        },
        finish(msg) {
          if (finished) return;
          finished = true;
          el.classList.add('mg-win');
          g.hint(msg || 'Selesai! 🎉');
          g.progress(1);
          const R = g.scene.getBoundingClientRect();
          ['💖', '✨', '⭐', '💕', '🎉', '✨', '💖', '⭐'].forEach((c, i) => g.later(() => g.fx(rnd(20, R.width - 20), rnd(R.height * 0.3, R.height * 0.8), c, 1300), i * 90));
          g.later(() => close('done'), 1500);
        },
      };

      function close(result) {
        if (closed) return;
        closed = true;
        cleanups.forEach((fn) => { try { fn(); } catch { /* abaikan */ } });
        el.remove();
        document.body.classList.remove('mg-open');
        current = null;
        if (prevFocus && prevFocus.focus && document.contains(prevFocus)) { try { prevFocus.focus({ preventScroll: true }); } catch { /* abaikan */ } }
        resolve(result);
      }
      g.close = close;

      el.querySelector('.mg-title').textContent = def.title(ctx);
      el.setAttribute('aria-label', def.title(ctx));
      // Setelah menang, tombol batal/lewati tetap dianggap "selesai": aksinya memang sudah dimainkan sampai tamat.
      g.on(el.querySelector('.mg-x'), 'click', () => close(finished ? 'done' : 'cancel'));
      g.on(el.querySelector('[data-skip]'), 'click', () => close(finished ? 'done' : 'skip'));
      g.on(document, 'keydown', (e) => { if (e.key === 'Escape') close(finished ? 'done' : 'cancel'); });

      document.body.appendChild(el);
      document.body.classList.add('mg-open');
      current = g;
      el.querySelector('.mg-x').focus({ preventScroll: true });
      try { def.init(g); } catch (err) { console.error(err); close('skip'); } // permainan gagal -> tetap jalankan aksinya
    });
  }

  // ---------- kucing di dalam adegan ----------
  // Titik (x, y) = telapak kaki (tengah bawah). s = skala kedalaman, f = hadap (1/-1).
  function mkCat(g, { w, mood }) {
    const el = h('div', 'mg-cat');
    const inner = h('div', 'mg-cat-in');
    inner.style.width = `${w}px`;
    el.appendChild(inner);
    g.scene.appendChild(el);
    const cat = {
      el, inner, w, mood, x: 0, y: 0, s: 1, f: 1,
      draw(m) { cat.mood = m; inner.innerHTML = root.catSvg(m, g.ctx.stage, g.ctx.name); if (m === 'tidur') cat.face(1); },
      place(x, y, s = cat.s) { cat.x = x; cat.y = y; cat.s = s; el.style.transform = `translate(${x}px, ${y}px)`; el.style.zIndex = String(Math.round(y)); inner.style.setProperty('--s', String(s)); },
      face(dir) { if (dir !== cat.f) { cat.f = dir; inner.style.setProperty('--f', String(dir)); } },
      walking(on) { el.classList.toggle('walking', on); },
      pulse(cls, ms) { inner.classList.remove(cls); void inner.offsetWidth; inner.classList.add(cls); g.later(() => inner.classList.remove(cls), ms); },
      part(sel) { return inner.querySelector(sel); },
      center(sel) { const p = inner.querySelector(sel); if (!p) return { x: cat.x, y: cat.y - w * 0.45 }; const r = rectOf(p, g.scene); return { x: r.cx, y: r.cy }; },
    };
    cat.draw(mood);
    return cat;
  }

  // ---------- benda yang bisa diseret ----------
  function mkItem(g, svg, w, hgt, cls = '') {
    const e = h('div', `mg-item ${cls}`, svg);
    e.style.width = `${w}px`; e.style.height = `${hgt}px`;
    g.scene.appendChild(e);
    return e;
  }
  function setPos(e, cx, cy) { e._cx = cx; e._cy = cy; e.style.transform = `translate(${cx - e.offsetWidth / 2}px, ${cy - e.offsetHeight / 2}px)`; }
  function sendHome(e) { e.classList.add('mg-back'); setPos(e, e._hx, e._hy); setTimeout(() => e.classList.remove('mg-back'), 360); }

  // lift = jarak benda di atas jari, supaya tidak tertutup jari di layar sentuh
  function drag(g, e, { lift = 34, enabled = () => true, onStart, onMove, onEnd }) {
    let on = false, pid = null;
    g.on(e, 'pointerdown', (ev) => {
      if (!enabled() || on) return;
      ev.preventDefault();
      on = true; pid = ev.pointerId;
      try { e.setPointerCapture(pid); } catch { /* abaikan */ }
      e.classList.add('drag'); e.classList.remove('mg-back');
      const p = pt(ev, g.scene);
      setPos(e, p.x, p.y - lift);
      if (onStart) onStart(e, ev);
      if (onMove) onMove(e, ev);
    });
    g.on(e, 'pointermove', (ev) => {
      if (!on || ev.pointerId !== pid) return;
      const p = pt(ev, g.scene), R = g.scene.getBoundingClientRect();
      setPos(e, clamp(p.x, 0, R.width), clamp(p.y - lift, 0, R.height));
      if (onMove) onMove(e, ev);
    });
    const up = (ev) => {
      if (!on || ev.pointerId !== pid) return;
      on = false; e.classList.remove('drag');
      if (onEnd) onEnd(e, ev);
    };
    g.on(e, 'pointerup', up);
    g.on(e, 'pointercancel', up);
  }

  // ---------- gambar ----------
  const SVG = {
    kibble: '<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="22" rx="14" ry="11" fill="#b7793f"/><ellipse cx="16" cy="18" rx="6" ry="3.5" fill="#d79b5d" opacity=".8"/><circle cx="24" cy="25" r="2" fill="#8a5628"/><circle cx="15" cy="26" r="1.6" fill="#8a5628"/></svg>',
    fish: '<svg viewBox="0 0 80 44" aria-hidden="true"><path d="M8 22 Q28 2 52 14 L70 4 Q66 22 70 40 L52 30 Q28 42 8 22Z" fill="#6ec1ff"/><path d="M14 22 Q30 10 48 16" stroke="#fff" stroke-width="2.5" fill="none" opacity=".55" stroke-linecap="round"/><circle cx="20" cy="19" r="3.2" fill="#3b2430"/><circle cx="21" cy="18" r="1" fill="#fff"/><path d="M34 14 q4 8 0 16 M42 15 q3 7 0 14" stroke="#3a8fd1" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    bowl: '<svg viewBox="0 0 160 70" aria-hidden="true"><ellipse cx="80" cy="30" rx="70" ry="22" fill="#9db4ff"/><path d="M10 30 q4 38 70 38 q66 0 70 -38 z" fill="#6c8cff"/><ellipse cx="80" cy="30" rx="58" ry="15" fill="#4a64c9" opacity=".35"/><path d="M40 52 q40 10 80 0" stroke="#fff" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/></svg>',
    ball: '<svg viewBox="0 0 56 56" aria-hidden="true"><ellipse cx="28" cy="50" rx="17" ry="4.5" fill="rgba(0,0,0,.18)"/><circle cx="28" cy="28" r="20" fill="#ff6f92"/><path d="M12 22 q16 12 32 0 M10 33 q18 -9 36 0 M20 11 q12 16 0 34 M34 10 q-10 17 2 36" stroke="#fff" stroke-width="2.4" fill="none" opacity=".75" stroke-linecap="round"/><path d="M44 36 q10 6 8 14" stroke="#ff6f92" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
    bed: '<svg viewBox="0 0 150 90" aria-hidden="true"><ellipse cx="75" cy="66" rx="68" ry="22" fill="#a6607f"/><path d="M8 62 q-2 16 14 20 h106 q16 -4 14 -20z" fill="#b0708c"/><ellipse cx="75" cy="58" rx="62" ry="20" fill="#f5c6d9"/><ellipse cx="75" cy="56" rx="48" ry="13" fill="#ffe3ee"/><ellipse cx="106" cy="42" rx="22" ry="11" fill="#fff" stroke="#e7b4c9" stroke-width="2"/><path d="M92 40 q14 -6 28 0" stroke="#f3c6d6" stroke-width="2" fill="none"/></svg>',
    litter: '<svg viewBox="0 0 160 100" aria-hidden="true"><rect x="8" y="46" width="144" height="48" rx="16" fill="#8b9bb4"/><rect x="8" y="46" width="144" height="12" rx="6" fill="#a3b1c8"/><rect x="18" y="40" width="124" height="26" rx="12" fill="#f1e0b8"/><circle cx="40" cy="52" r="2" fill="#d9c391"/><circle cx="70" cy="56" r="2.2" fill="#d9c391"/><circle cx="104" cy="50" r="2" fill="#d9c391"/><circle cx="126" cy="57" r="1.8" fill="#d9c391"/><path d="M30 76 h100" stroke="#fff" stroke-width="3" opacity=".25" stroke-linecap="round"/></svg>',
    hood: '<svg viewBox="0 0 170 130" aria-hidden="true"><path d="M8 118 Q8 12 85 12 Q162 12 162 118Z" fill="#9fb0cc"/><path d="M26 112 Q26 28 85 28 Q144 28 144 112Z" fill="#b8c6de"/><rect x="62" y="64" width="46" height="48" rx="23" fill="#7b8ca8"/></svg>',
    moon: '<svg viewBox="0 0 90 90" aria-hidden="true"><path d="M45.3 13.0 A34 34 0 1 0 75.1 62.7 A29 29 0 0 1 45.3 13.0Z" fill="#ffe99a" stroke="#f3cf63" stroke-width="2" stroke-linejoin="round"/><circle cx="70" cy="22" r="2.2" fill="#fff"/><circle cx="80" cy="40" r="1.6" fill="#fff"/><circle cx="58" cy="10" r="1.4" fill="#fff"/></svg>',
    plant: '<svg viewBox="0 0 70 100" aria-hidden="true"><path d="M20 62 h30 l-4 34 h-22z" fill="#d98c5f"/><path d="M35 62 q-26 -10 -18 -42 q18 8 18 42 M35 62 q0 -34 10 -52 q14 22 -10 52 M35 62 q26 -6 24 -36 q-22 6 -24 36" fill="#5fb878"/></svg>',
  };

  const needFloor = (g) => { const W = g.scene.clientWidth, H = g.scene.clientHeight; return { W, H }; };

  // ====================== 1. MAKAN: seret makanan ke mulut ======================
  register('feed', {
    title: (c) => `Kasih makan ${c.name}`,
    init(g) {
      const S = g.scene, fish = g.ctx.food === 'fish';
      S.classList.add('bg-kitchen');
      const { W, H } = needFloor(g);
      const cat = mkCat(g, { w: Math.min(300, W * 0.8), mood: 'lapar' });
      cat.place(W / 2, H * 0.6, 1);

      const bowl = h('div', 'mg-bowl', SVG.bowl);
      bowl.style.width = `${Math.min(190, W * 0.5)}px`;
      S.appendChild(bowl);
      const bowlTop = H * 0.95 - bowl.offsetHeight;
      bowl.style.transform = `translate(${W / 2 - bowl.offsetWidth / 2}px, ${bowlTop}px)`;

      const total = fish ? 1 : 3;
      let eaten = 0, busy = false;
      const reach = Math.max(58, cat.w * 0.3);
      const near = (e) => dist({ x: e._cx, y: e._cy }, cat.center('.kc-mouth')) < reach;
      g.hint(fish ? `Seret ikannya ke mulut ${g.ctx.name} 🐟` : `Seret kibble satu per satu ke mulut ${g.ctx.name} 🍽️`);

      for (let i = 0; i < total; i++) {
        const it = mkItem(g, fish ? SVG.fish : SVG.kibble, fish ? 88 : 46, fish ? 48 : 46, 'mg-food');
        it._hx = fish ? W / 2 : W / 2 + (i - 1) * 52;
        it._hy = bowlTop + (fish ? 8 : 16);
        setPos(it, it._hx, it._hy);
        drag(g, it, {
          enabled: () => !busy && !g.finished,
          onMove: (e) => { // mulut membuka saat makanan mendekat
            const n = near(e);
            if (n && cat.mood !== 'makan') cat.draw('makan');
            else if (!n && cat.mood === 'makan') cat.draw('lapar');
          },
          onEnd: (e) => {
            if (!near(e)) { if (cat.mood === 'makan') cat.draw('lapar'); sendHome(e); return; }
            busy = true;
            const m = cat.center('.kc-mouth');
            e.remove();
            eaten++;
            g.progress(eaten / total);
            // mengunyah: mulut buka-tutup
            const chews = fish ? 6 : 4;
            for (let k = 0; k < chews; k++) {
              g.later(() => { cat.draw(k % 2 === 0 ? 'senang' : 'makan'); cat.pulse('chew', 160); if (k % 2 === 0) g.fx(m.x + rnd(-24, 24), m.y + 8, fish ? '🐟' : '·', 700); }, 120 + k * 170);
            }
            g.later(() => {
              if (eaten >= total) { cat.draw('senang'); g.finish('Nyam nyam! Kenyang 😋'); }
              else { cat.draw('lapar'); busy = false; g.hint(`Enak! Tinggal ${total - eaten} lagi 🍽️`); }
            }, 160 + chews * 170);
          },
        });
      }
    },
  });

  // ====================== 2. MAIN: kejar bola benang ======================
  register('play', {
    title: (c) => `Main bareng ${c.name}`,
    init(g) {
      const S = g.scene;
      S.classList.add('bg-room');
      const { W, H } = needFloor(g);
      const top = H * 0.3, bottom = H - 26, NEED = 5;
      const depth = (y) => 0.72 + 0.4 * clamp((y - top) / (bottom - top), 0, 1);
      const cat = mkCat(g, { w: Math.min(170, W * 0.44), mood: 'senang' });
      cat.place(W * 0.5, H * 0.72, depth(H * 0.72));

      const ball = h('div', 'mg-ball', SVG.ball);
      S.appendChild(ball);
      const B = { x: W * 0.5, y: H * 0.42, vx: 0, vy: 0, hidden: false, lastMove: -1e9 };
      const drawBall = () => {
        const s = depth(B.y);
        ball.style.transform = `translate(${B.x - 28}px, ${B.y - 28}px) scale(${s})`;
        ball.style.zIndex = String(Math.round(B.y));
      };
      drawBall();

      let catches = 0, dragging = false, pid = null, last = null;
      const FRICTION = 1.6;
      const hintText = () => `Seret bola benang, atau ketuk lantai supaya bola menggelinding. ${g.ctx.name} akan mengejarnya! 🧶 (${catches}/${NEED})`;
      g.hint(hintText());

      g.on(S, 'pointerdown', (e) => {
        if (B.hidden || g.finished || dragging) return;
        e.preventDefault();
        const p = pt(e, S);
        if (dist(p, B) < 50 * depth(B.y)) { // pegang bola
          dragging = true; pid = e.pointerId; B.vx = B.vy = 0; last = { x: p.x, y: p.y, t: performance.now() };
          try { S.setPointerCapture(pid); } catch { /* abaikan */ }
        } else { // ketuk lantai: bola menggelinding sampai titik itu
          const tx = clamp(p.x, 28, W - 28), ty = clamp(p.y, top, bottom);
          B.vx = (tx - B.x) * FRICTION; B.vy = (ty - B.y) * FRICTION;
          B.lastMove = performance.now();
          g.fx(tx, ty, '🐾', 700);
        }
      });
      g.on(S, 'pointermove', (e) => {
        if (!dragging || e.pointerId !== pid) return;
        const p = pt(e, S), now = performance.now(), dt = Math.max(0.008, (now - last.t) / 1000);
        B.x = clamp(p.x, 28, W - 28); B.y = clamp(p.y, top, bottom);
        B.vx = B.vx * 0.5 + ((p.x - last.x) / dt) * 0.5; B.vy = B.vy * 0.5 + ((p.y - last.y) / dt) * 0.5; // kecepatan lemparan
        last = { x: p.x, y: p.y, t: now };
        B.lastMove = now;
        drawBall();
      });
      const release = (e) => { if (dragging && e.pointerId === pid) { dragging = false; const sp = Math.hypot(B.vx, B.vy); if (sp > 900) { B.vx *= 900 / sp; B.vy *= 900 / sp; } } };
      g.on(S, 'pointerup', release);
      g.on(S, 'pointercancel', release);

      const respawn = () => {
        let x, y, tries = 0;
        do { x = rnd(50, W - 50); y = rnd(top + 20, bottom - 10); tries++; } while (dist({ x, y }, cat) < 140 && tries < 20);
        Object.assign(B, { x, y, vx: 0, vy: 0, hidden: false, lastMove: -1e9 });
        ball.classList.remove('pop');
        drawBall();
        g.hint(hintText());
      };

      g.loop((dt, now) => {
        if (g.finished) return;
        if (!B.hidden) {
          if (!dragging) {
            B.x += B.vx * dt; B.y += B.vy * dt;
            const f = Math.exp(-FRICTION * dt); B.vx *= f; B.vy *= f;
            if (B.x < 28) { B.x = 28; B.vx = Math.abs(B.vx) * 0.8; } else if (B.x > W - 28) { B.x = W - 28; B.vx = -Math.abs(B.vx) * 0.8; }
            if (B.y < top) { B.y = top; B.vy = Math.abs(B.vy) * 0.8; } else if (B.y > bottom) { B.y = bottom; B.vy = -Math.abs(B.vy) * 0.8; }
            if (Math.hypot(B.vx, B.vy) > 25) B.lastMove = now;
          }
          drawBall();
        }
        // kucing hanya mengejar bola yang baru bergerak (seperti kucing sungguhan: yang diam tidak seru)
        const chase = !B.hidden && now - B.lastMove < 700;
        const s = depth(cat.y);
        let moving = false;
        if (chase) {
          const dx = B.x - cat.x, dy = B.y + 8 - cat.y, d = Math.hypot(dx, dy);
          if (d > 4) {
            const step = Math.min(d, 210 * s * dt);
            const nx = cat.x + (dx / d) * step, ny = clamp(cat.y + (dy / d) * step, top + 10, bottom);
            cat.place(nx, ny, depth(ny));
            cat.face(dx > 0 ? -1 : 1);
            moving = true;
          }
          if (dist(cat, { x: B.x, y: B.y + 8 }) < Math.max(30, cat.w * s * 0.26)) {
            catches++;
            g.progress(catches / NEED);
            B.hidden = true; ball.classList.add('pop');
            cat.pulse('pounce', 520);
            g.fx(B.x, B.y - 30, catches >= NEED ? '💖' : '✨', 900);
            if (catches >= NEED) { moving = false; g.finish('Seru banget! 🧶💕'); }
            else g.later(respawn, 750);
          }
        }
        cat.walking(moving);
      });
    },
  });

  // ====================== 3 & 4. TIDUR / TOILET: ketuk lantai, kitten berjalan ke tujuan ======================
  function walkGame(kind) {
    const sleep = kind === 'sleep';
    return {
      title: (c) => (sleep ? `Antar ${c.name} tidur` : `Antar ${c.name} ke toilet`),
      init(g) {
        const S = g.scene, name = g.ctx.name;
        S.classList.add(sleep ? 'bg-bedroom' : 'bg-bathroom');
        const { W, H } = needFloor(g);
        const top = H * 0.36, bottom = H - 22;
        const depth = (y) => 0.74 + 0.38 * clamp((y - top) / (bottom - top), 0, 1);

        // dekorasi
        if (sleep) { const m = h('div', 'mg-decor mg-moon', SVG.moon); S.appendChild(m); } else { const p = h('div', 'mg-decor mg-plant', SVG.plant); S.appendChild(p); }

        // tujuan: salah satu dari tiga tempat, jauh dari titik awal kucing
        const slots = [[0.25, 0.52], [0.75, 0.52], [0.5, 0.44]];
        const [sx, sy] = slots[Math.floor(Math.random() * slots.length)];
        const target = { x: W * sx, y: H * sy };
        const art = h('div', sleep ? 'mg-bed' : 'mg-litter', sleep ? SVG.bed : SVG.litter);
        art.style.width = `${Math.min(sleep ? 170 : 160, W * 0.4)}px`;
        S.appendChild(art);
        art.style.transform = `translate(${target.x - art.offsetWidth / 2}px, ${target.y - art.offsetHeight * 0.72}px)`;
        art.style.zIndex = String(Math.round(target.y) - 1);
        const ring = h('div', 'mg-pulse');
        ring.style.transform = `translate(${target.x - 46}px, ${target.y - 22}px)`;
        S.appendChild(ring);

        const startX = sx < 0.4 ? W * 0.78 : sx > 0.6 ? W * 0.22 : W * 0.5;
        const cat = mkCat(g, { w: Math.min(160, W * 0.42), mood: sleep ? 'ngantuk' : 'toilet' });
        cat.place(startX, H * 0.88, depth(H * 0.88));

        let dest = null, arrived = false;
        const reach = Math.max(44, cat.w * 0.34);
        g.hint(sleep ? `Ketuk lantai untuk menuntun ${name} ke bantalnya 🛏️` : `${name} kebelet! Ketuk lantai untuk menuntunnya ke litter box 🚽`);

        g.on(S, 'pointerdown', (e) => {
          if (arrived || g.finished) return;
          e.preventDefault();
          const p = pt(e, S);
          dest = { x: clamp(p.x, 30, W - 30), y: clamp(p.y, top, bottom) };
          g.fx(dest.x, dest.y, '🐾', 700);
        });

        const arrive = () => {
          arrived = true; dest = null; cat.walking(false);
          cat.place(target.x, target.y + 4, depth(target.y));
          ring.remove();
          if (sleep) {
            cat.draw('tidur');
            S.classList.add('night');
            g.hint('Selamat tidur… 🌙');
            g.later(() => g.finish('Zzz… tidur nyenyak 💤'), 1500);
          } else {
            g.hint('Sebentar ya, jangan diintip… 🙈');
            cat.el.style.visibility = 'hidden';
            const hood = h('div', 'mg-hood', SVG.hood);
            hood.style.width = `${Math.min(190, W * 0.46)}px`;
            S.appendChild(hood);
            hood.style.transform = `translate(${target.x - hood.offsetWidth / 2}px, ${target.y - hood.offsetHeight * 0.88}px)`;
            hood.style.zIndex = String(Math.round(target.y) + 5);
            g.later(() => hood.classList.add('shake'), 100);
            g.later(() => {
              hood.remove();
              cat.draw('senang'); cat.el.style.visibility = 'visible';
              g.fx(target.x, target.y - 70, 'Plong! ✨', 1100);
              g.later(() => g.finish('Lega! 🚽✨'), 500);
            }, 1700);
          }
        };

        g.loop((dt) => {
          if (arrived || g.finished) return;
          let moving = false;
          if (dest) {
            const dx = dest.x - cat.x, dy = dest.y - cat.y, d = Math.hypot(dx, dy);
            if (d < 4) dest = null;
            else {
              const step = Math.min(d, 190 * depth(cat.y) * dt);
              const ny = cat.y + (dy / d) * step;
              cat.place(cat.x + (dx / d) * step, ny, depth(ny));
              cat.face(dx > 0 ? -1 : 1);
              moving = true;
            }
          }
          cat.walking(moving);
          if (dist(cat, { x: target.x, y: target.y + 4 }) < reach) arrive();
        });
      },
    };
  }
  register('sleep', walkGame('sleep'));
  register('toilet', walkGame('toilet'));

  root.KittenPlay = { run, has, register, blockedReason, FISH_COST, util: { h, pt, rectOf, dist, rnd, clamp, mkCat, mkItem, setPos, sendHome, drag, needFloor } };
})(typeof window !== 'undefined' ? window : globalThis);
