'use strict';
// Jalankan semua tes berurutan: node tests/run-all.js  (atau: npm test)
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.js') && f !== path.basename(__filename)).sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8' });
  const last = (r.stdout || '').trim().split('\n').pop() || '';
  if (r.status === 0) console.log(`  ✔ ${f.padEnd(18)} ${last}`);
  else { failed++; console.log(`  ✘ ${f}\n${r.stdout}${r.stderr}`); }
}
console.log(failed ? `\n${failed} berkas tes GAGAL` : `\nSemua ${files.length} berkas tes lulus`);
process.exit(failed ? 1 : 0);
