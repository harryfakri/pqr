'use strict';
// Jalankan: node tests/cat.js  (SVG kitten harus well-formed untuk semua kondisi x tahap)
const assert = require('node:assert/strict');
const { catSvg } = require('../public/cat.js');
const MOODS = ['senang', 'tidur', 'sakit', 'kotor', 'toilet', 'lapar', 'ngantuk', 'bosan', 'makan', 'mandi', 'aduh'];

for (const mood of MOODS) {
  for (let stage = 0; stage < 4; stage++) {
    const svg = catSvg(mood, stage, 'Mochi');
    const stack = [];
    for (const t of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
      if (t[4] === '/') continue;
      if (t[1] === '/') assert.equal(stack.pop(), t[2], `tag tidak seimbang di ${mood}/${stage}`);
      else stack.push(t[2]);
    }
    assert.equal(stack.length, 0, `tag belum ditutup di ${mood}/${stage}`);
    assert.match(svg, new RegExp(`class="cat-art mood-${mood}`));
    assert.match(svg, /role="img"/);
  }
}
assert.equal(catSvg('tidak-ada', 99).includes('mood-senang'), true, 'mood/tahap tak dikenal jatuh ke default');
assert.equal(catSvg('senang', 3).includes('M100 58 l6 -22'), true, 'Dewasa memakai mahkota');
assert.equal(catSvg('senang', 0).includes('M100 58 l6 -22'), false, 'Bayi tidak pakai mahkota');
assert.ok(!catSvg('senang', 1, '<script>alert(1)</script>').includes('<script>'), 'label disanitasi');
// penanda sasaran permainan ada di setiap pose (mulut untuk makan, dada untuk stetoskop, bahu untuk suntik)
for (const mood of MOODS) {
  for (const cls of ['kc-mouth', 'kc-chest', 'kc-spot']) assert.match(catSvg(mood, 1, 'x'), new RegExp(`class="${cls}"`), `${mood}: penanda ${cls} hilang`);
}
assert.match(catSvg('makan', 2), /rx="9" ry="9.5"/, 'pose makan: mulut terbuka lebar');
assert.doesNotMatch(catSvg('senang', 2), /rx="9" ry="9.5"/, 'pose senang: mulut tertutup');
console.log('TES SVG KUCING LULUS ✔');
