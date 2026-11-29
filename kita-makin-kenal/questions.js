'use strict';
// Bank pertanyaan MVP: Level 1–3. Tambah level baru = tambah objek di array LEVELS.
// type: 'tebak'    -> jawab tentang diri sendiri + tebak jawaban pasangan
//       'sepakat'  -> keduanya menjawab pertanyaan yang sama, dicek cocok/tidak
//       'ceritakan'-> jawaban teks bebas, dibuka bersamaan (tidak dinilai)

const PASS_SCORE = 50; // % skor sinkron minimal untuk naik level

const LEVELS = [
  {
    id: 1,
    title: 'Kenalan Ulang',
    emoji: '🌱',
    desc: 'Pemanasan dulu. Seberapa hafal kamu sama selera pasanganmu?',
    mission: 'Masing-masing tulis 3 hal kecil yang kamu suka dari pasanganmu di kertas, lalu bacakan langsung sambil saling tatap. Dilarang ketawa duluan 😆',
    questions: [
      { id: 'l1q1', type: 'tebak', text: 'Tengah malam lapar banget. Kamu paling milih makan apa?',
        options: ['Mie instan 🍜', 'Nasi goreng 🍳', 'Martabak 🥞', 'Tahan aja, tidur 😴'] },
      { id: 'l1q2', type: 'tebak', text: 'Genre film yang paling kamu pilih kalau disuruh nonton sendirian?',
        options: ['Romantis 💕', 'Horor 👻', 'Komedi 😂', 'Aksi 💥'] },
      { id: 'l1q3', type: 'tebak', text: 'Liburan impian kamu yang mana?',
        options: ['Pantai 🏖️', 'Gunung ⛰️', 'Kota besar 🌆', 'Rebahan di rumah 🛋️'] },
      { id: 'l1q4', type: 'tebak', text: 'Minuman andalan kamu sehari-hari?',
        options: ['Kopi ☕', 'Teh 🍵', 'Boba 🧋', 'Air putih 💧'] },
      { id: 'l1q5', type: 'sepakat', text: 'Kencan paling ideal menurut kamu?',
        options: ['Nonton bioskop 🎬', 'Makan enak 🍽️', 'Jalan-jalan santai 🚶', 'Di rumah aja, berdua 🏠'] },
      { id: 'l1q6', type: 'ceritakan', text: 'Ceritakan momen pertama kali kamu merasa, "Hmm, orang ini spesial deh."' },
    ],
  },
  {
    id: 2,
    title: 'Kebiasaan',
    emoji: '⏰',
    desc: 'Rutinitas, kebiasaan aneh, dan hal-hal kecil yang bikin gemas (atau kesal).',
    mission: 'Satu kali makan bareng tanpa HP sama sekali. HP ditumpuk di tengah meja, yang duluan ngecek bayar minumannya 📵',
    questions: [
      { id: 'l2q1', type: 'tebak', text: 'Bangun tidur, hal pertama yang kamu lakukan?',
        options: ['Cek HP 📱', 'Minum air 💧', 'Langsung mandi 🚿', 'Lanjut tidur lagi 😪'] },
      { id: 'l2q2', type: 'tebak', text: 'Soal waktu, kamu tipe yang mana?',
        options: ['Selalu on time ⏱️', 'Telat dikit 🙈', 'Ngaret sudah budaya 🐢', 'Datang kepagian 🐓'] },
      { id: 'l2q3', type: 'tebak', text: 'Cara kamu mengisi ulang energi (recharge)?',
        options: ['Tidur 😴', 'Main game / nonton 🎮', 'Ketemu teman 🥳', 'Sendirian + musik 🎧'] },
      { id: 'l2q4', type: 'tebak', text: 'Kebiasaan orang lain yang paling bikin kamu kesal?',
        options: ['Lama balas chat 💬', 'Berantakan 🧦', 'Ngorok 😤', 'Suka lupa janji 🫠'] },
      { id: 'l2q5', type: 'sepakat', text: 'Weekend sempurna menurut kamu?',
        options: ['Bangun siang, rebahan 🛌', 'Olahraga pagi 🏃', 'Jalan-jalan / kulineran 🍜', 'Produktif beres-beres 🧹'] },
      { id: 'l2q6', type: 'ceritakan', text: 'Kebiasaan kecil pasanganmu yang diam-diam kamu suka (tapi belum pernah bilang)?' },
    ],
  },
  {
    id: 3,
    title: 'Masa Lalu',
    emoji: '📸',
    desc: 'Mengintip masa kecil dan masa sekolah. Siap-siap ada cerita memalukan.',
    mission: 'Tunjukkan satu foto masa kecil masing-masing, lalu ceritakan kisah di baliknya. Bonus: tirukan gaya di foto itu 📷',
    questions: [
      { id: 'l3q1', type: 'tebak', text: 'Cita-cita waktu kecil kamu?',
        options: ['Dokter 🩺', 'Guru 📚', 'Artis / youtuber 🌟', 'Pilot / tentara ✈️'] },
      { id: 'l3q2', type: 'tebak', text: 'Waktu sekolah dulu, kamu anak yang seperti apa?',
        options: ['Anak rajin 📖', 'Anak bandel 😈', 'Anak organisasi 📣', 'Anak kantin 🍢'] },
      { id: 'l3q3', type: 'tebak', text: 'Makanan masa kecil yang paling bikin nostalgia?',
        options: ['Jajanan SD 🍬', 'Masakan ibu / nenek 🍲', 'Es lilin 🧊', 'Mie instan rebus 🍜'] },
      { id: 'l3q4', type: 'sepakat', text: 'Kalau bisa kembali ke masa lalu satu hari saja, kamu mau ke mana?',
        options: ['Masa kecil yang santai 🧸', 'Masa sekolah 🎒', 'Hari pertama kita ketemu 💘', 'Nggak mau, masa kini lebih baik ✨'] },
      { id: 'l3q5', type: 'ceritakan', text: 'Ceritakan kenangan masa kecil yang paling kamu ingat sampai sekarang.' },
      { id: 'l3q6', type: 'ceritakan', text: 'Apa hal paling memalukan yang pernah terjadi sama kamu? (Aman, cuma pasanganmu yang baca 🤫)' },
    ],
  },
];

module.exports = { LEVELS, PASS_SCORE };
