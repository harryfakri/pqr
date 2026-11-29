'use strict';
// Pembantu penulisan bank pertanyaan.
//   T(id, teks, [4 pilihan])  tebak    : jawab tentang diri sendiri + tebak jawaban pasangan
//   S(id, teks, [4 pilihan])  sepakat  : keduanya menjawab pertanyaan yang sama, dicek cocok atau tidak
//   C(id, teks)               ceritakan: jawaban teks bebas, dibuka bersamaan (tidak dinilai)
const T = (id, text, options) => ({ id, type: 'tebak', text, options });
const S = (id, text, options) => ({ id, type: 'sepakat', text, options });
const C = (id, text) => ({ id, type: 'ceritakan', text });
module.exports = { T, S, C };
