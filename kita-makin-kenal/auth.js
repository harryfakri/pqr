'use strict';
// Akun: hash kata sandi (scrypt bawaan Node, tanpa dependensi), validasi, token sesi, pembatas percobaan.
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);

const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200; // batas atas supaya tidak jadi celah DoS lewat kata sandi raksasa

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, SCRYPT);
  return `scrypt$${SCRYPT.N}$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function verifyPassword(password, stored) {
  const [alg, n, salt, hash] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const key = await scrypt(String(password), Buffer.from(salt, 'base64'), KEYLEN, { ...SCRYPT, N: Number(n) });
  const expected = Buffer.from(hash, 'base64');
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

// Hash pura-pura untuk akun yang tidak ada, supaya waktu respons login tidak membocorkan email mana yang terdaftar.
let dummy;
const dummyHash = () => (dummy ||= hashPassword(crypto.randomBytes(12).toString('hex')));

const normalizeEmail = (s) => String(s ?? '').trim().toLowerCase();
const validEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
function passwordError(p) {
  if (typeof p !== 'string' || p.length < PASSWORD_MIN) return `Kata sandi minimal ${PASSWORD_MIN} karakter.`;
  if (p.length > PASSWORD_MAX) return `Kata sandi maksimal ${PASSWORD_MAX} karakter.`;
  return null;
}

const newSessionToken = () => crypto.randomBytes(32).toString('hex');
// Yang disimpan di server hanya hash token, jadi file data yang bocor tidak otomatis berisi sesi yang bisa dipakai.
const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

// Pembatas sederhana di memori: check() tidak mencatat, record() mencatat satu percobaan.
class Limiter {
  constructor() { this.hits = new Map(); }
  _recent(key, windowMs, now) {
    const arr = (this.hits.get(key) || []).filter((t) => now - t < windowMs);
    if (arr.length) this.hits.set(key, arr); else this.hits.delete(key);
    return arr;
  }
  check(key, max, windowMs, now = Date.now()) { return this._recent(key, windowMs, now).length < max; }
  record(key, windowMs, now = Date.now()) {
    const arr = this._recent(key, windowMs, now);
    arr.push(now);
    this.hits.set(key, arr);
    if (this.hits.size > 10000) for (const k of [...this.hits.keys()]) this._recent(k, windowMs, now); // jaga memori
  }
  clear(key) { this.hits.delete(key); }
  reset() { this.hits.clear(); }
}

module.exports = { hashPassword, verifyPassword, dummyHash, normalizeEmail, validEmail, passwordError, newSessionToken, hashToken, Limiter, PASSWORD_MIN, PASSWORD_MAX };
