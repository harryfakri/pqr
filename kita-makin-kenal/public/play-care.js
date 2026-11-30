'use strict';
// Permainan perawatan yang lebih panjang: MANDI (5 langkah) dan DOKTER HEWAN. Memakai kerangka dari play.js.
(function (root) {
  if (typeof document === 'undefined' || !root.KittenPlay) return;
  const KP = root.KittenPlay;
  const { h, rectOf, dist, rnd, clamp, mkCat, mkItem, setPos, sendHome, drag, needFloor } = KP.util;

  // ====================== gambar ======================
  const TOOL = {
    soap: ['<svg viewBox="0 0 64 44" aria-hidden="true"><rect x="4" y="10" width="56" height="30" rx="13" fill="#ff9bc2"/><rect x="11" y="14" width="30" height="8" rx="4" fill="#ffd0e3" opacity=".85"/><circle cx="50" cy="9" r="6" fill="#d6f0ff" stroke="#9fd3f5" stroke-width="1.5"/><circle cx="58" cy="3" r="3" fill="#d6f0ff" stroke="#9fd3f5" stroke-width="1.2"/></svg>', 66, 46],
    sponge: ['<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="4" y="8" width="56" height="34" rx="10" fill="#ffd45e"/><rect x="4" y="30" width="56" height="12" rx="6" fill="#58c78a"/><circle cx="18" cy="19" r="3" fill="#e8b73a"/><circle cx="34" cy="16" r="2.4" fill="#e8b73a"/><circle cx="46" cy="22" r="3" fill="#e8b73a"/><circle cx="26" cy="25" r="2" fill="#e8b73a"/></svg>', 66, 50],
    shower: ['<svg viewBox="0 0 90 90" aria-hidden="true"><rect x="38" y="0" width="14" height="30" rx="6" fill="#8e9bb0"/><path d="M8 38 Q45 18 82 38 L72 62 Q45 74 18 62Z" fill="#c9d3e2" stroke="#8e9bb0" stroke-width="3"/><g fill="#6f7d94"><circle cx="26" cy="52" r="2.4"/><circle cx="38" cy="56" r="2.4"/><circle cx="52" cy="56" r="2.4"/><circle cx="64" cy="52" r="2.4"/><circle cx="45" cy="47" r="2.4"/></g></svg>', 86, 86],
    towel: ['<svg viewBox="0 0 84 60" aria-hidden="true"><rect x="4" y="6" width="76" height="46" rx="9" fill="#6ec1ff"/><rect x="4" y="18" width="76" height="8" fill="#fff" opacity=".7"/><rect x="4" y="32" width="76" height="8" fill="#fff" opacity=".7"/><path d="M12 52 v6 M24 52 v6 M36 52 v6 M48 52 v6 M60 52 v6 M72 52 v6" stroke="#6ec1ff" stroke-width="3" stroke-linecap="round"/></svg>', 86, 62],
    dryer: ['<svg viewBox="0 0 96 64" aria-hidden="true"><rect x="6" y="8" width="56" height="32" rx="15" fill="#ff6f92"/><rect x="58" y="14" width="30" height="20" rx="7" fill="#e5484d"/><rect x="26" y="34" width="16" height="26" rx="7" fill="#c93b63" transform="rotate(10 34 47)"/><path d="M16 20 q10 -6 20 0" stroke="#fff" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/></svg>', 96, 66],
    stetho: ['<svg viewBox="0 0 80 100" aria-hidden="true"><path d="M40 56 Q40 22 20 8 M40 56 Q40 22 60 8" fill="none" stroke="#6b7a8f" stroke-width="5" stroke-linecap="round"/><circle cx="20" cy="8" r="5" fill="#6b7a8f"/><circle cx="60" cy="8" r="5" fill="#6b7a8f"/><circle cx="40" cy="68" r="19" fill="#c7d0de" stroke="#6b7a8f" stroke-width="5"/><circle cx="40" cy="68" r="8" fill="#fff"/></svg>', 76, 96],
    syringe: ['<svg viewBox="0 0 140 36" aria-hidden="true"><line x1="3" y1="18" x2="28" y2="18" stroke="#8e9bb0" stroke-width="2.6" stroke-linecap="round"/><rect x="28" y="11" width="10" height="14" rx="2" fill="#8e9bb0"/><rect x="38" y="8" width="64" height="20" rx="5" fill="#f4fbff" stroke="#8e9bb0" stroke-width="2.4"/><rect class="syr-liq" x="40" y="10.5" width="60" height="15" rx="3.5" fill="#62d1c1"/><path d="M52 8 v6 M64 8 v6 M76 8 v6 M88 8 v6" stroke="#8e9bb0" stroke-width="2"/><g class="syr-plunger"><rect x="100" y="14" width="22" height="8" fill="#8e9bb0"/><rect x="120" y="4" width="7" height="28" rx="3.5" fill="#c7d0de" stroke="#8e9bb0" stroke-width="2"/></g><rect x="96" y="6" width="5" height="24" rx="2" fill="#8e9bb0"/></svg>', 126, 33],
  };
  const TUB_BACK = '<svg viewBox="0 0 320 150" aria-hidden="true"><ellipse cx="160" cy="48" rx="150" ry="34" fill="#cfe9fb"/><ellipse cx="160" cy="54" rx="134" ry="25" fill="#79c2f0"/><ellipse cx="160" cy="52" rx="118" ry="17" fill="#a6dbfa" opacity=".75"/></svg>';
  const TUB_FRONT = '<svg viewBox="0 0 320 150" aria-hidden="true"><path d="M6 46 Q160 100 314 46 Q318 140 242 146 H78 Q2 140 6 46Z" fill="#f1f8ff" stroke="#cfe3f3" stroke-width="3"/><path d="M30 90 Q160 130 290 90" fill="none" stroke="#dcecf8" stroke-width="6" stroke-linecap="round"/><rect x="56" y="141" width="32" height="8" rx="4" fill="#9fb4c9"/><rect x="232" y="141" width="32" height="8" rx="4" fill="#9fb4c9"/></svg>';

  // ====================== 5. BERSIHKAN: mandi 5 langkah ======================
  const STEPS = [
    { id: 'soap', chip: 'Sabun', tool: 'soap', hint: (n) => `Ambil sabun 🧼 lalu seret ke ${n}` },
    { id: 'scrub', chip: 'Gosok', tool: 'sponge', need: 1100, hint: (n) => `Gosok-gosok badan ${n} sampai berbusa! Gerakkan jarimu bolak-balik 🧽` },
    { id: 'rinse', chip: 'Bilas', tool: 'shower', need: 2.2, hint: (n) => `Siram dengan air 🚿: tahan dan geser shower di atas ${n}` },
    { id: 'towel', chip: 'Handuk', tool: 'towel', need: 900, hint: () => 'Keringkan dengan handuk 🧺: gosok-gosok pelan' },
    { id: 'dry', chip: 'Kering', tool: 'dryer', need: 2.0, hint: (n) => `Terakhir, pakai pengering 💨: tahan di atas ${n}` },
  ];
  // posisi busa relatif terhadap kucing: [dx (x lebar), dy (x tinggi, negatif = ke atas dari kaki), radius (x lebar)]
  const FOAM = [[-0.32, -0.2, 0.13], [0.3, -0.2, 0.13], [-0.12, -0.17, 0.12], [0.14, -0.18, 0.12], [-0.4, -0.3, 0.1], [0.4, -0.3, 0.1], [0, -0.23, 0.11], [-0.24, -0.34, 0.08],
    [0.25, -0.34, 0.08], [0, -0.92, 0.1], [-0.12, -0.86, 0.08], [0.13, -0.85, 0.08], [-0.36, -0.55, 0.09], [0.37, -0.55, 0.09], [-0.3, -0.7, 0.07], [0.3, -0.7, 0.07]];

  KP.register('clean', {
    title: (c) => `Mandikan ${c.name}`,
    init(g) {
      const S = g.scene, name = g.ctx.name;
      S.classList.add('bg-bath');
      const { W, H } = needFloor(g);
      const tw = Math.min(W * 0.92, 330), k = tw / 320, tubLeft = (W - tw) / 2, tubTop = H * 0.45;

      const place = (el, w, hh, x, y, z) => { el.style.width = `${w}px`; el.style.height = `${hh}px`; el.style.transform = `translate(${x}px, ${y}px)`; el.style.zIndex = String(z); S.appendChild(el); };
      place(h('div', 'mg-tub', TUB_BACK), tw, 150 * k, tubLeft, tubTop, 1);
      const cw = Math.min(190, tw * 0.58), ch = cw * (220 / 240);
      const cat = mkCat(g, { w: cw, mood: 'mandi' });
      const feetY = tubTop + 98 * k;
      cat.place(W / 2, feetY, 1);
      cat.el.style.zIndex = '10';
      place(h('div', 'mg-tub', TUB_FRONT), tw, 150 * k, tubLeft, tubTop, 1200);

      // busa + tetesan air di badan kucing
      const foams = FOAM.map(([dx, dy, r]) => {
        const f = h('div', 'mg-foam');
        const d = r * cw * 2;
        f.style.width = `${d}px`; f.style.height = `${d}px`;
        f.style.transform = `translate(${W / 2 + dx * cw - d / 2}px, ${feetY + dy * ch - d / 2}px)`;
        S.appendChild(f);
        return f;
      });
      const N = foams.length;
      [[-0.22, -0.7], [0.2, -0.75], [-0.05, -0.55], [0.3, -0.45], [-0.3, -0.45]].forEach(([dx, dy]) => {
        const d = h('div', 'mg-wdrop');
        d.style.transform = `translate(${W / 2 + dx * cw}px, ${feetY + dy * ch}px)`;
        S.appendChild(d);
      });

      // daftar langkah
      const chips = STEPS.map((s, n) => h('li', 'mg-chip', `<b>${n + 1}</b> ${s.chip}`));
      const ol = h('ol', 'mg-steps');
      chips.forEach((c) => ol.appendChild(c));
      g.extra.appendChild(ol);

      let i = 0, sp = 0, foam = 0, wet = 0, held = false, tool = null, lastC = null, fxT = 0, switching = false;
      const catHit = () => { const r = rectOf(cat.inner, S); return { x: r.x + r.w * 0.14, y: r.y + r.h * 0.06, w: r.w * 0.72, h: r.h * 0.62 }; };
      const over = (e) => { const c = catHit(); return e._cx >= c.x && e._cx <= c.x + c.w && e._cy >= c.y && e._cy <= c.y + c.h; };
      const visuals = () => {
        foams.forEach((f, n) => f.classList.toggle('on', foam > n / N + 0.001));
        cat.inner.style.setProperty('--wet', wet.toFixed(2));
        S.style.setProperty('--wet', wet.toFixed(2));
      };
      const update = () => {
        const id = STEPS[i].id;
        if (id === 'scrub') { foam = 0.3 + 0.7 * sp; wet = 0.25; }
        else if (id === 'rinse') { foam = 1 - sp; wet = 0.25 + 0.75 * Math.min(1, sp * 4); }
        else if (id === 'towel') { foam = 0; wet = 1 - 0.6 * sp; }
        else if (id === 'dry') { foam = 0; wet = 0.4 * (1 - sp); }
        visuals();
        g.progress((i + sp) / STEPS.length);
      };

      const startStep = (n) => {
        i = n; sp = 0; held = false; lastC = null; switching = false;
        chips.forEach((c, m) => { c.classList.toggle('done', m < n); c.classList.toggle('now', m === n); });
        const def = STEPS[n], [svg, tw2, th2] = TOOL[def.tool];
        g.hint(def.hint(name));
        if (tool) tool.remove();
        tool = mkItem(g, svg, tw2, th2, `mg-tool tool-${def.tool}`);
        tool._hx = W / 2; tool._hy = H * 0.9;
        setPos(tool, tool._hx, tool._hy);
        drag(g, tool, {
          lift: 40,
          enabled: () => !switching && !g.finished,
          onStart: () => { held = true; lastC = null; tool.classList.add('active'); },
          onMove: (e) => {
            if (def.id === 'scrub' || def.id === 'towel') { // butuh gerakan bolak-balik di atas kucing
              if (over(e)) {
                if (lastC) { sp = clamp(sp + Math.min(40, dist(lastC, { x: e._cx, y: e._cy })) / def.need, 0, 1); update(); }
                lastC = { x: e._cx, y: e._cy };
              } else lastC = null;
              if (sp >= 1 && !switching) nextStep();
            }
          },
          onEnd: (e) => {
            held = false; tool.classList.remove('active'); lastC = null;
            if (def.id === 'soap' && over(e)) { // sabun dioleskan
              foam = 0.3; wet = 0.25; visuals();
              g.fx(e._cx, e._cy, '🫧', 900);
              e.remove(); tool = null;
              nextStep();
              return;
            }
            sendHome(e);
          },
        });
      };

      const nextStep = () => {
        switching = true;
        g.fx(W / 2, H * 0.4, '✔️', 800);
        if (i + 1 >= STEPS.length) { // selesai: bersih, kering, wangi
          if (tool) { tool.remove(); tool = null; }
          chips.forEach((c) => { c.classList.add('done'); c.classList.remove('now'); });
          foam = 0; wet = 0; visuals();
          cat.draw('senang');
          cat.pulse('fluff', 900);
          [[-.3, -.6], [.3, -.7], [0, -.95], [.4, -.4], [-.4, -.4]].forEach(([dx, dy], n) => g.later(() => g.fx(W / 2 + dx * cw, feetY + dy * ch, '✨', 1000), n * 120));
          g.later(() => g.finish('Wangi dan bersih! 🧼✨'), 400);
          return;
        }
        g.later(() => startStep(i + 1), 450);
      };

      g.loop((dt) => {
        if (g.finished || !tool || switching) return;
        const def = STEPS[i];
        const active = held && over(tool);
        if (active && (def.id === 'rinse' || def.id === 'dry')) { // ditahan di atas kucing (berbasis waktu)
          sp = clamp(sp + dt / def.need, 0, 1);
          update();
          if (sp >= 1) { nextStep(); return; }
        }
        fxT -= dt;
        if (active && fxT <= 0) {
          fxT = def.id === 'rinse' ? 0.07 : 0.16;
          if (def.id === 'rinse') g.fx(tool._cx + rnd(-26, 26), tool._cy + 30, '💧', 800, 'fall');
          else if (def.id === 'dry') g.fx(tool._cx + rnd(-40, -10), tool._cy + rnd(-8, 20), '💨', 700);
          else if (def.id === 'scrub') g.fx(tool._cx + rnd(-30, 30), tool._cy + rnd(-20, 10), '🫧', 800);
        }
      });
      startStep(0);
      update();
    },
  });

  // ====================== 6. DOKTER: drh. Ayu ======================
  const VET = `<svg viewBox="0 0 170 270" aria-hidden="true">
    <path d="M40 80 Q34 168 58 196 L112 196 Q136 168 130 80 Q128 20 85 18 Q42 20 40 80Z" fill="#5a3326"/>
    <circle cx="85" cy="14" r="15" fill="#5a3326"/><circle cx="85" cy="14" r="6" fill="#7a4a38"/><rect x="73" y="25" width="24" height="6" rx="3" fill="#ff9bb3"/>
    <rect x="74" y="98" width="22" height="24" rx="8" fill="#f2c4a2"/>
    <path d="M36 138 Q14 190 24 228" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round"/><path d="M36 138 Q14 190 24 228" fill="none" stroke="#dfe8f2" stroke-width="2" stroke-linecap="round" transform="translate(-13 0)"/>
    <path d="M134 138 Q156 190 146 228" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round"/>
    <circle cx="25" cy="238" r="11" fill="#f2c4a2"/><circle cx="145" cy="238" r="11" fill="#f2c4a2"/>
    <path d="M28 270 L32 142 Q36 118 72 112 L98 112 Q134 118 138 142 L142 270Z" fill="#fff" stroke="#dfe8f2" stroke-width="2"/>
    <path d="M70 112 L85 152 L100 112Z" fill="#3fb8af"/>
    <path d="M70 112 L58 142 L85 152Z M100 112 L112 142 L85 152Z" fill="#f3f8fd" stroke="#dfe8f2" stroke-width="2" stroke-linejoin="round"/>
    <path d="M66 118 Q58 164 85 174 Q112 164 104 118" fill="none" stroke="#6b7a8f" stroke-width="4" stroke-linecap="round"/><circle cx="85" cy="177" r="7" fill="#c7d0de" stroke="#6b7a8f" stroke-width="3"/>
    <rect x="104" y="180" width="26" height="30" rx="4" fill="#f3f8fd" stroke="#dfe8f2" stroke-width="2"/><rect x="111" y="173" width="4" height="18" rx="2" fill="#6c8cff"/><rect x="118" y="175" width="4" height="16" rx="2" fill="#ff6f92"/>
    <rect x="42" y="186" width="30" height="18" rx="4" fill="#ffd6e4"/><path d="M52 195 h10 M57 190 v10" stroke="#e5484d" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cx="85" cy="70" rx="33" ry="37" fill="#f2c4a2"/>
    <circle cx="52" cy="78" r="5.5" fill="#f2c4a2"/><circle cx="118" cy="78" r="5.5" fill="#f2c4a2"/><circle cx="52" cy="87" r="2.6" fill="#ffd166"/><circle cx="118" cy="87" r="2.6" fill="#ffd166"/>
    <path d="M51 70 Q50 28 86 28 Q121 28 120 70 Q108 46 90 46 Q70 46 51 70Z" fill="#5a3326"/>
    <path d="M46 76 Q38 126 52 158 Q47 116 56 86Z" fill="#5a3326"/><path d="M124 76 Q132 126 118 158 Q123 116 114 86Z" fill="#5a3326"/>
    <path d="M66 59 q8 -5 16 -1 M90 58 q8 -4 16 1" stroke="#4a2c22" stroke-width="3" stroke-linecap="round" fill="none"/>
    <g class="mg-vet-eyes"><ellipse cx="73" cy="71" rx="5" ry="6.5" fill="#3b2430"/><ellipse cx="99" cy="71" rx="5" ry="6.5" fill="#3b2430"/><circle cx="75" cy="68.5" r="1.9" fill="#fff"/><circle cx="101" cy="68.5" r="1.9" fill="#fff"/><path d="M67 67 l-4 -3 M69 64.5 l-2 -4 M105 67 l4 -3 M103 64.5 l2 -4" stroke="#3b2430" stroke-width="2" stroke-linecap="round"/></g>
    <circle cx="64" cy="85" r="6.5" fill="#ff9bb3" opacity=".5"/><circle cx="108" cy="85" r="6.5" fill="#ff9bb3" opacity=".5"/>
    <path d="M86 76 q-2.5 6 1 8" stroke="#d99a78" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path class="mg-vet-mouth" d="M75 91 Q86 103 97 91 Q86 97 75 91Z" fill="#c4415f"/>
    <path d="M104 40 l12 -7 l-2 13z M104 40 l-2 13 l-9 -8z" fill="#ff9bb3"/><circle cx="104" cy="40" r="3" fill="#e5484d"/>
  </svg>`;
  const PLASTER = '<svg viewBox="0 0 50 24" aria-hidden="true"><rect x="2" y="3" width="46" height="18" rx="9" fill="#ffd9b8" stroke="#e9b98f" stroke-width="2"/><rect x="17" y="3" width="16" height="18" fill="#f4c9a0"/><circle cx="10" cy="12" r="1.2" fill="#e9b98f"/><circle cx="40" cy="12" r="1.2" fill="#e9b98f"/><circle cx="10" cy="8" r="1.2" fill="#e9b98f"/><circle cx="40" cy="16" r="1.2" fill="#e9b98f"/></svg>';
  const ECG = '<svg viewBox="0 0 160 40" aria-hidden="true"><path class="ecg" d="M0 22 H40 L50 22 L56 6 L64 36 L72 14 L78 22 H120 L128 22 L134 8 L142 34 L148 22 H160" fill="none" stroke="#e5484d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  KP.register('doctor', {
    title: (c) => `${c.name} ke dokter`,
    init(g) {
      const S = g.scene, name = g.ctx.name;
      S.classList.add('bg-clinic');
      const { W, H } = needFloor(g);
      S.appendChild(h('div', 'mg-decor mg-cross', '<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="2" y="2" width="56" height="56" rx="14" fill="#fff" stroke="#bfe5dc" stroke-width="3"/><path d="M24 12 h12 v12 h12 v12 h-12 v12 h-12 v-12 h-12 v-12 h12z" fill="#3fb8af"/></svg>'));

      // meja periksa
      const table = h('div', 'mg-table');
      table.style.cssText = `left:${W * 0.36}px;top:${H * 0.74}px;width:${W * 0.62}px;height:${H * 0.24}px`;
      S.appendChild(table);

      // drh. Ayu
      const vetW = Math.min(165, W * 0.38);
      const vet = h('div', 'mg-vet', VET);
      vet.style.width = `${vetW}px`;
      S.appendChild(vet);
      vet.style.transform = `translate(${W * 0.015}px, ${H * 0.99 - vet.offsetHeight}px)`;
      const bubble = h('div', 'mg-say');
      S.appendChild(bubble);
      let talkTimer = null;
      const say = (t) => {
        bubble.textContent = t;
        bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
        vet.classList.add('talk');
        clearTimeout(talkTimer);
        talkTimer = setTimeout(() => vet.classList.remove('talk'), 1400);
      };

      const cat = mkCat(g, { w: Math.min(220, W * 0.52), mood: 'sakit' });
      const catX = W * 0.68, catY = H * 0.8;
      cat.place(catX, catY, 1);

      let step = 1, sp = 0, held = false, busy = false, hb = 0;
      const chestReach = Math.max(44, cat.w * 0.24), spotReach = Math.max(44, cat.w * 0.2);
      const near = (e, sel, r) => dist({ x: e._cx, y: e._cy }, cat.center(sel)) < r;

      say(`Halo ${name}! Aku drh. Ayu. Kita periksa dulu ya 🩺`);
      g.hint(`Seret stetoskop ke dada ${name} dan tahan sebentar 🩺`);

      // --- langkah 1: stetoskop ---
      const [stSvg, stW, stH] = TOOL.stetho;
      const steth = mkItem(g, stSvg, stW, stH, 'mg-tool tool-stetho');
      steth._hx = W * 0.7; steth._hy = H * 0.9; setPos(steth, steth._hx, steth._hy);
      const ecg = h('div', 'mg-ecg', ECG);
      ecg.style.cssText = `left:${catX - 80}px;top:${catY - cat.w * 0.85 - 14}px`;

      drag(g, steth, {
        lift: 38,
        enabled: () => step === 1 && !g.finished,
        onStart: () => { held = true; steth.classList.add('active'); },
        onEnd: (e) => { held = false; steth.classList.remove('active'); ecg.remove(); sendHome(e); },
      });

      // --- langkah 2: suntik ---
      const spotC = () => cat.center('.kc-spot');
      const glow = h('div', 'mg-spot');
      const [syrSvg, syrW, syrH] = TOOL.syringe;
      const syr = mkItem(g, `<div class="syr-rot">${syrSvg}</div>`, syrW, syrH, 'mg-tool tool-syringe');
      syr.style.display = 'none';

      const startInject = () => {
        step = 2; sp = 1; held = false; ecg.remove();
        steth.remove();
        say(`Detak jantungnya kuat! Sekarang disuntik vitamin ya, sebentar aja 💉`);
        g.hint(`Seret suntikan ke titik bercahaya di bahu ${name} 💉`);
        const s = spotC();
        glow.style.transform = `translate(${s.x - 26}px, ${s.y - 26}px)`;
        S.appendChild(glow);
        syr.style.display = '';
        syr._hx = W * 0.7; syr._hy = H * 0.9; setPos(syr, syr._hx, syr._hy);
        g.progress(0.5);
        drag(g, syr, {
          lift: 34,
          enabled: () => step === 2 && !busy && !g.finished,
          onEnd: (e) => {
            if (!near(e, '.kc-spot', spotReach)) { sendHome(e); return; }
            busy = true;
            const sc = spotC();
            e.classList.add('mg-back');
            setPos(e, sc.x - syrW * 0.46, sc.y - 10); // ujung jarum (kanan) tepat di titik suntik
            g.later(() => { // jarum masuk, cairan didorong
              e.classList.add('inject');
              cat.draw('aduh');
              g.fx(sc.x - 10, sc.y - cat.w * 0.5, 'Aduh! 😣', 1100);
            }, 450);
            g.later(() => { // jarum ditarik, plester ditempel
              e.classList.add('mg-leave');
              const pl = h('div', 'mg-plaster', PLASTER);
              pl.style.transform = `translate(${sc.x - 22}px, ${sc.y - 10}px) rotate(-18deg)`;
              S.appendChild(pl);
              glow.remove();
              cat.draw('senang');
              say('Pintar sekali! Cepat sembuh ya ✨');
              [[-30, -20], [24, -50], [-8, -80], [34, -10]].forEach(([dx, dy], n) => g.later(() => g.fx(cat.x + dx, cat.y + dy - cat.w * 0.3, n % 2 ? '💚' : '✨', 1000), n * 110));
            }, 450 + 1050);
            g.later(() => g.finish('Sudah disuntik, cepat sembuh! 💚'), 450 + 1050 + 900);
          },
        });
      };

      g.loop((dt) => {
        if (g.finished || step !== 1) return;
        const on = held && near(steth, '.kc-chest', chestReach);
        if (on) {
          sp = clamp(sp + dt / 1.5, 0, 1);
          g.progress(sp * 0.5);
          if (!ecg.isConnected) S.appendChild(ecg);
          hb -= dt;
          if (hb <= 0) { hb = 0.55; g.fx(cat.center('.kc-chest').x + rnd(-14, 14), cat.center('.kc-chest').y - 24, '💓', 800); }
          if (!bubble.dataset.beat) { bubble.dataset.beat = '1'; say('Tarik napas… dug-dug-dug 💓'); }
          if (sp >= 1) startInject();
        } else if (ecg.isConnected) ecg.remove();
      });
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
