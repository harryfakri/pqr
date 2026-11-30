'use strict';
// Kitten SVG beranimasi. catSvg(mood, stageIndex, label) -> string SVG.
// mood: senang | tidur | sakit | kotor | toilet | lapar | ngantuk | bosan
//   pose khusus untuk permainan perawatan (play.js): makan (mulut terbuka lebar) | mandi (santai di bak) | aduh (disuntik)
// stageIndex: 0 Bayi, 1 Anak, 2 Remaja, 3 Dewasa
// Animasi (napas, ekor, kedip, melayang) ada di style.css; kelas .do-<aksi> dipasang app.js saat merawat.

(function (root) {
  const C = { base: '#f4a259', dark: '#c9722b', belly: '#fff1de', pink: '#ff9bb3', ear: '#ffc2cf', ink: '#3b2430', mouth: '#7a2e3f', gold: '#f5b942', blue: '#6c8cff' };

  const heart = (x, y, s, delay) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path class="kc-float" style="animation-delay:${delay}s" fill="#ff6f92" d="M0 7 C-14 -4 -7 -16 0 -8 C7 -16 14 -4 0 7Z"/></g>`;

  function eyes(mood) {
    const L = 102, R = 138, Y = 96;
    const dot = (x, r, hl) => `<ellipse cx="${x}" cy="${Y}" rx="${r}" ry="${r * 1.2}" fill="${C.ink}"/><circle cx="${x + 2.4}" cy="${Y - 3}" r="${hl}" fill="#fff"/>`;
    switch (mood) {
      case 'senang':
      case 'makan': // ^ ^
        return `<g fill="none" stroke="${C.ink}" stroke-width="4.5" stroke-linecap="round"><path d="M93 99 q9 -14 18 0"/><path d="M129 99 q9 -14 18 0"/></g>`;
      case 'tidur':
      case 'mandi': // ‿ ‿
        return `<g fill="none" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"><path d="M93 95 q9 9 18 0"/><path d="M129 95 q9 9 18 0"/></g>`;
      case 'sakit': // x x
        return `<g stroke="${C.ink}" stroke-width="4" stroke-linecap="round"><path d="M95 89 l14 14 M109 89 l-14 14"/><path d="M131 89 l14 14 M145 89 l-14 14"/></g>`;
      case 'kotor':
      case 'aduh': // > <
        return `<g fill="none" stroke="${C.ink}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="M94 88 l14 8 l-14 8"/><path d="M146 88 l-14 8 l14 8"/></g>`;
      case 'toilet': // mata melebar, panik
        return `<g class="kc-eyes"><ellipse cx="${L}" cy="${Y}" rx="9" ry="10.5" fill="#fff" stroke="${C.ink}" stroke-width="2.5"/><ellipse cx="${R}" cy="${Y}" rx="9" ry="10.5" fill="#fff" stroke="${C.ink}" stroke-width="2.5"/><circle cx="${L}" cy="${Y + 1}" r="3.4" fill="${C.ink}"/><circle cx="${R}" cy="${Y + 1}" r="3.4" fill="${C.ink}"/></g>`;
      case 'lapar': // mata besar memelas
        return `<g class="kc-eyes">${dot(L, 8.5, 3.2)}${dot(R, 8.5, 3.2)}<circle cx="${L - 3}" cy="${Y + 3}" r="1.6" fill="#fff"/><circle cx="${R - 3}" cy="${Y + 3}" r="1.6" fill="#fff"/></g>`;
      case 'ngantuk': // kelopak turun
        return `<g class="kc-eyes">${dot(L, 7, 2.4)}${dot(R, 7, 2.4)}<rect x="${L - 10}" y="${Y - 12}" width="20" height="12" fill="${C.base}"/><rect x="${R - 10}" y="${Y - 12}" width="20" height="12" fill="${C.base}"/><path d="M${L - 9} ${Y - 0.5} h18 M${R - 9} ${Y - 0.5} h18" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/></g>`;
      case 'bosan': // mata malas melirik
        return `<g class="kc-eyes"><ellipse cx="${L + 2}" cy="${Y + 1}" rx="6" ry="7" fill="${C.ink}"/><ellipse cx="${R + 2}" cy="${Y + 1}" rx="6" ry="7" fill="${C.ink}"/><rect x="${L - 10}" y="${Y - 12}" width="22" height="11" fill="${C.base}"/><rect x="${R - 10}" y="${Y - 12}" width="22" height="11" fill="${C.base}"/><path d="M${L - 9} ${Y - 1} h20 M${R - 9} ${Y - 1} h20" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/></g>`;
      default:
        return `<g class="kc-eyes">${dot(L, 7, 2.6)}${dot(R, 7, 2.6)}</g>`;
    }
  }

  function mouth(mood) {
    const line = (d) => `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    switch (mood) {
      case 'tidur': return `<ellipse cx="120" cy="120" rx="3" ry="2.4" fill="${C.mouth}"/>`;
      case 'makan': return `<ellipse cx="120" cy="121" rx="9" ry="9.5" fill="${C.mouth}"/><ellipse cx="120" cy="126" rx="6" ry="4" fill="${C.pink}"/>`;
      case 'sakit': return line('M109 122 q5.5 -6 11 0 q5.5 6 11 0');
      case 'lapar': return `<ellipse cx="120" cy="121" rx="5" ry="6.5" fill="${C.mouth}"/><ellipse cx="120" cy="124" rx="3" ry="2.5" fill="${C.pink}"/><path class="kc-float" fill="#7ec8ff" d="M127 127 q3 5 0 8 q-3 -3 0 -8z"/>`;
      case 'ngantuk': return `<ellipse cx="120" cy="122" rx="7" ry="8.5" fill="${C.mouth}"/><ellipse cx="120" cy="127" rx="4.5" ry="3.2" fill="${C.pink}"/>`;
      case 'kotor':
      case 'aduh':
      case 'toilet': return line('M108 124 q12 -10 24 0');
      case 'bosan': return line('M111 121 h18');
      default: return line('M120 113 v4') + line('M120 117 q-5 6 -11 1') + line('M120 117 q5 6 11 1');
    }
  }

  function accessory(mood) {
    switch (mood) {
      case 'senang':
        return heart(190, 62, 1.1, 0) + heart(206, 38, .8, .7) + heart(50, 50, .7, 1.2);
      case 'tidur':
        return `<g font-family="system-ui,sans-serif" font-weight="800" fill="${C.blue}"><text class="kc-z" x="176" y="70" font-size="26">Z</text><text class="kc-z" style="animation-delay:1s" x="194" y="46" font-size="20">z</text><text class="kc-z" style="animation-delay:2s" x="208" y="26" font-size="15">z</text></g>`;
      case 'ngantuk':
        return `<text class="kc-z" x="176" y="70" font-size="22" font-family="system-ui,sans-serif" font-weight="800" fill="${C.blue}">z</text>`;
      case 'sakit':
        return `<g transform="translate(182 120) rotate(28)"><rect x="-4" y="-30" width="8" height="44" rx="4" fill="#fff" stroke="${C.ink}" stroke-width="2"/><rect x="-1.8" y="-10" width="3.6" height="22" fill="#e5484d"/><circle cy="16" r="7" fill="#e5484d" stroke="${C.ink}" stroke-width="2"/></g>
          <path class="kc-float" fill="#7ec8ff" d="M160 58 q8 12 0 18 q-8 -6 0 -18z"/>`;
      case 'lapar':
        return `<g transform="translate(184 196)"><path d="M-24 -8 h48 q-4 20 -24 20 q-20 0 -24 -20z" fill="${C.blue}"/><ellipse cy="-8" rx="24" ry="5.5" fill="#9db4ff"/><path d="M-12 -9 l8 -3 l8 3 l8 -3 M-14 -9 l4 3 M14 -9 l-4 3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
      case 'toilet':
        return `<g transform="translate(184 196)"><rect x="-28" y="-16" width="56" height="28" rx="7" fill="#8b9bb4"/><rect x="-23" y="-13" width="46" height="12" rx="4" fill="#f1e0b8"/></g>
          <path class="kc-float" fill="#7ec8ff" d="M160 58 q8 12 0 18 q-8 -6 0 -18z"/><path class="kc-float" style="animation-delay:.6s" fill="#7ec8ff" d="M80 56 q-8 12 0 18 q8 -6 0 -18z"/>`;
      case 'kotor':
        return `<g transform="translate(56 196)"><ellipse cy="2" rx="17" ry="7" fill="#8a5a3c"/><ellipse cy="-6" rx="12" ry="6" fill="#9b6a47"/><ellipse cy="-13" rx="7" ry="5" fill="#a97852"/><circle cx="-4" cy="-6" r="1.4" fill="#fff"/><circle cx="4" cy="-6" r="1.4" fill="#fff"/></g>
          <g fill="none" stroke="#8fbf6a" stroke-width="2.5" stroke-linecap="round"><path class="kc-float" d="M44 168 q6 -6 0 -12 q-6 -6 0 -12"/><path class="kc-float" style="animation-delay:.5s" d="M62 168 q6 -6 0 -12 q-6 -6 0 -12"/></g>`;
      case 'bosan':
        return `<g transform="translate(54 192)"><g class="kc-roll"><circle r="14" fill="#ff6f92"/><path d="M-12 -4 q12 8 24 0 M-10 6 q10 -6 20 0 M-4 -13 q8 12 0 26" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/></g></g>`;
      default:
        return '';
    }
  }

  function stageExtras(stage) {
    const collar = `<path d="M92 146 q28 14 56 0" fill="none" stroke="#e5484d" stroke-width="7" stroke-linecap="round"/><circle cx="120" cy="155" r="6.5" fill="${C.gold}" stroke="#d89b1d" stroke-width="1.5"/><path d="M120 150 v9" stroke="#d89b1d" stroke-width="1.5"/>`;
    const ribbon = `<path d="M120 148 l-17 -9 v18 z M120 148 l17 -9 v18 z" fill="#ff6f92"/><circle cx="120" cy="148" r="5" fill="#e5484d"/>`;
    const crown = `<path d="M100 58 l6 -22 l14 14 l14 -14 l6 22 z" fill="${C.gold}" stroke="#d89b1d" stroke-width="2" stroke-linejoin="round"/><circle cx="106" cy="36" r="3" fill="#ff6f92"/><circle cx="134" cy="36" r="3" fill="#6c8cff"/><circle cx="120" cy="49" r="3" fill="#fff"/>`;
    return { neck: [ '', ribbon, collar, collar ][stage], head: stage === 3 ? crown : '' };
  }

  const SCALE = [0.78, 0.9, 1, 1.08];
  const HEAD_SCALE = [1.12, 1.06, 1, 1];

  function catSvg(mood, stage = 0, label = 'Kitten') {
    mood = ['senang', 'tidur', 'sakit', 'kotor', 'toilet', 'lapar', 'ngantuk', 'bosan', 'makan', 'mandi', 'aduh'].includes(mood) ? mood : 'senang';
    stage = Math.max(0, Math.min(3, stage | 0));
    const blush = mood === 'sakit' ? '#9bd36b' : C.pink;
    const ex = stageExtras(stage);
    const s = SCALE[stage], hs = HEAD_SCALE[stage];
    const urgent = mood === 'toilet' || mood === 'lapar' || mood === 'kotor' ? ' urgent' : '';
    return `<svg class="cat-art mood-${mood}${urgent}" viewBox="0 0 240 220" role="img" aria-label="${String(label).replace(/[&<>"']/g, '')}" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="120" cy="208" rx="62" ry="8" fill="rgba(0,0,0,.12)"/>
  ${accessory(mood)}
  <g transform="translate(120 208) scale(${s}) translate(-120 -208)"><g class="kc-wrap"${mood === 'sakit' ? ' style="filter:saturate(.8)"' : ''}>
    <g class="kc-tail"><path d="M168 178 C 214 176 222 126 198 102" fill="none" stroke="${C.base}" stroke-width="17" stroke-linecap="round"/><path d="M203 116 C 197 106 197 104 198 102" fill="none" stroke="${C.dark}" stroke-width="17" stroke-linecap="round"/><path d="M190 172 l8 -6 M198 152 l9 -3" stroke="${C.dark}" stroke-width="4" stroke-linecap="round"/></g>
    <g class="kc-body">
      <ellipse cx="120" cy="166" rx="53" ry="43" fill="${C.base}"/>
      <ellipse cx="120" cy="174" rx="31" ry="31" fill="${C.belly}"/>
      <path d="M72 150 l9 4 M70 166 l10 2 M168 150 l-9 4 M170 166 l-10 2" stroke="${C.dark}" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="98" cy="202" rx="15" ry="9" fill="${C.base}"/><ellipse cx="142" cy="202" rx="15" ry="9" fill="${C.base}"/>
      <path d="M92 204 v-4 M99 205 v-5 M106 204 v-4 M136 204 v-4 M143 205 v-5 M150 204 v-4" stroke="${C.dark}" stroke-width="1.8" stroke-linecap="round"/>
      ${ex.neck}
      <circle class="kc-chest" cx="120" cy="172" r="15" fill="none" pointer-events="none"/>
      <circle class="kc-spot" cx="80" cy="164" r="9" fill="none" pointer-events="none"/>
    </g>
    <g transform="translate(120 130) scale(${hs}) translate(-120 -130)"><g class="kc-head">
      <path d="M78 76 L68 34 L108 58 Z" fill="${C.base}" stroke="${C.base}" stroke-width="6" stroke-linejoin="round"/><path d="M162 76 L172 34 L132 58 Z" fill="${C.base}" stroke="${C.base}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M80 68 L75 46 L98 58 Z" fill="${C.ear}"/><path d="M160 68 L165 46 L142 58 Z" fill="${C.ear}"/>
      <ellipse cx="120" cy="100" rx="53" ry="45" fill="${C.base}"/>
      <path d="M120 57 v15 M107 59 l3 12 M133 59 l-3 12" stroke="${C.dark}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M69 96 l11 2 M70 108 l11 -2 M171 96 l-11 2 M170 108 l-11 -2" stroke="${C.dark}" stroke-width="3.5" stroke-linecap="round"/>
      <ellipse cx="120" cy="116" rx="22" ry="15" fill="${C.belly}"/>
      <circle cx="90" cy="117" r="8" fill="${blush}" opacity=".55"/><circle cx="150" cy="117" r="8" fill="${blush}" opacity=".55"/>
      ${eyes(mood)}
      <path d="M114 106 h12 l-6 7 z" fill="${C.pink}" stroke="${C.pink}" stroke-width="2" stroke-linejoin="round"/>
      ${mouth(mood)}
      <circle class="kc-mouth" cx="120" cy="119" r="11" fill="none" pointer-events="none"/>
      <g stroke="#8a6a5a" stroke-width="1.6" stroke-linecap="round" opacity=".7"><path d="M92 114 L58 106 M92 119 L58 122 M148 114 L182 106 M148 119 L182 122"/></g>
      ${ex.head}
    </g></g>
  </g></g>
</svg>`;
  }

  root.catSvg = catSvg;
  if (typeof module !== 'undefined' && module.exports) module.exports = { catSvg };
})(typeof window !== 'undefined' ? window : globalThis);
