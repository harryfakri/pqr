'use strict';
// Bank pertanyaan MVP: Level 1–3. Tambah level baru = tambah objek di array LEVELS.
// Tiap level punya `bank` pertanyaan yang lebih besar dari jumlah per ronde.
// type: 'tebak'    -> jawab tentang diri sendiri + tebak jawaban pasangan
//       'sepakat'  -> keduanya menjawab pertanyaan yang sama, dicek cocok/tidak
//       'ceritakan'-> jawaban teks bebas, dibuka bersamaan (tidak dinilai)

const PASS_SCORE = 50; // % skor sinkron minimal untuk naik level
// Tiap kali level dimulai/diulang, server menarik pertanyaan dari `bank` sesuai kuota ini
// (mengutamakan yang belum pernah muncul untuk pasangan tsb).
// needStage: tahap kitten minimal (indeks STAGES di kitten.js) untuk menyelesaikan level tsb.
// L2 -> 1 (Anak): masuk Level 3 butuh kitten minimal "Anak". L3 -> 2 (Remaja): syarat tamat MVP.
// Ambang poin tiap tahap ada di STAGES (kitten.js).
const ROUND = { tebak: 4, sepakat: 1, ceritakan: 1 };

const LEVELS = [
  {
    id: 1,
    needStage: 0,
    title: 'Kenalan Ulang',
    emoji: '🌱',
    desc: 'Pemanasan dulu. Seberapa hafal kamu sama selera pasanganmu?',
    mission: 'Masing-masing tulis 3 hal kecil yang kamu suka dari pasanganmu di kertas, lalu bacakan langsung sambil saling tatap. Dilarang ketawa duluan 😆',
    bank: [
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
      { id: 'l1q7', type: 'tebak', text: 'Es krim rasa favorit kamu?', options: ['Cokelat 🍫', 'Vanila 🍦', 'Stroberi 🍓', 'Matcha 🍵'] },
      { id: 'l1q8', type: 'tebak', text: 'Hewan peliharaan impian kamu?', options: ['Kucing 🐱', 'Anjing 🐶', 'Kelinci 🐰', 'Nggak mau, cukup 🙅'] },
      { id: 'l1q9', type: 'tebak', text: 'Musik yang paling sering kamu putar?', options: ['Pop 🎤', 'Dangdut / koplo 🪘', 'Rock / metal 🎸', 'Lo-fi / santai 🎧'] },
      { id: 'l1q10', type: 'tebak', text: 'Waktu favoritmu dalam sehari?', options: ['Pagi 🌅', 'Siang ☀️', 'Sore 🌇', 'Malam 🌙'] },
      { id: 'l1q11', type: 'tebak', text: 'Seberapa kuat kamu makan pedas?', options: ['Nggak kuat sama sekali 🥵', 'Sedikit aja 🌶️', 'Sedang 😎', 'Makin pedas makin hidup 🔥'] },
      { id: 'l1q12', type: 'tebak', text: 'Hadiah yang paling bikin kamu senang?', options: ['Barang yang berguna 🎁', 'Bunga 💐', 'Surat tulisan tangan 💌', 'Makanan enak 🍰'] },
      { id: 'l1q13', type: 'sepakat', text: 'Kalau menang undian 100 juta, hal pertama yang kamu lakukan?', options: ['Ditabung 💰', 'Traktir keluarga 🍗', 'Jalan-jalan ✈️', 'Beli barang impian 🛍️'] },
      { id: 'l1q14', type: 'sepakat', text: 'Makan di mana yang paling kamu suka?', options: ['Warung kaki lima 🍢', 'Restoran cozy 🍽️', 'Masak sendiri 🍳', 'Pesan online 📱'] },
      { id: 'l1q15', type: 'sepakat', text: 'Hari jadi sebaiknya dirayakan…', options: ['Heboh dengan kejutan 🎉', 'Makan malam berdua 🕯️', 'Sederhana, yang penting bareng 🤍', 'Nggak perlu dirayakan 😅'] },
      { id: 'l1q16', type: 'ceritakan', text: 'Lagu apa yang selalu mengingatkanmu pada pasanganmu, dan kenapa?' },
      { id: 'l1q17', type: 'ceritakan', text: 'Apa hal pertama yang kamu perhatikan dari pasanganmu waktu pertama kali ketemu?' },
      { id: 'l1q18', type: 'ceritakan', text: 'Kalau pasanganmu jadi tokoh film, kira-kira film apa, dan kenapa?' },
    ],
  },
  {
    id: 2,
    needStage: 1,
    title: 'Kebiasaan',
    emoji: '⏰',
    desc: 'Rutinitas, kebiasaan aneh, dan hal-hal kecil yang bikin gemas (atau kesal).',
    mission: 'Satu kali makan bareng tanpa HP sama sekali. HP ditumpuk di tengah meja, yang duluan ngecek bayar minumannya 📵',
    bank: [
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
      { id: 'l2q7', type: 'tebak', text: 'Kamu biasanya mandi…', options: ['Pagi 🌅', 'Sore 🌇', 'Malam 🌙', 'Tergantung mood 🎲'] },
      { id: 'l2q8', type: 'tebak', text: 'Kalau lagi stres, kamu cenderung…', options: ['Diam seribu bahasa 🤐', 'Curhat panjang 🗣️', 'Makan banyak 🍔', 'Kabur ke tidur 😴'] },
      { id: 'l2q9', type: 'tebak', text: 'Kondisi kamar atau meja kerjamu?', options: ['Rapi banget ✨', 'Berantakan tapi aku tahu letaknya 🧩', 'Berantakan beneran 🌪️', 'Tergantung minggu 🎢'] },
      { id: 'l2q10', type: 'tebak', text: 'Cara kamu membalas chat?', options: ['Langsung dibalas ⚡', 'Nanti kalau sempat 🕐', 'Kebaca doang, lupa bales 🙈', 'Lebih suka telepon 📞'] },
      { id: 'l2q11', type: 'tebak', text: 'Belanja online, kamu tipe yang…', options: ['Checkout sat-set 🛒', 'Keranjang numpuk berhari-hari 🧺', 'Riset dulu berjam-jam 🔍', 'Jarang belanja 🙅'] },
      { id: 'l2q12', type: 'tebak', text: 'Pas kena macet atau antre panjang, kamu…', options: ['Sabar 😌', 'Ngomel sendiri 😤', 'Main HP 📱', 'Ngelamun 🌫️'] },
      { id: 'l2q13', type: 'sepakat', text: 'Jam tidur ideal menurut kamu?', options: ['Sebelum jam 10 🌙', 'Jam 10 sampai 12 🛏️', 'Lewat tengah malam 🦉', 'Kapan ngantuk, tidur 😴'] },
      { id: 'l2q14', type: 'sepakat', text: 'Soal bersih-bersih rumah, pembagiannya sebaiknya…', options: ['Gantian ♻️', 'Bagi tugas tetap 📋', 'Siapa yang lihat, dia beresin 👀', 'Bayar jasa kebersihan 💸'] },
      { id: 'l2q15', type: 'sepakat', text: 'Hal paling nyaman dilakukan berdua di rumah?', options: ['Nonton bareng 🍿', 'Masak bareng 🍳', 'Main game 🎮', 'Ngobrol sampai ngantuk 🌙'] },
      { id: 'l2q16', type: 'ceritakan', text: 'Ceritakan rutinitas yang paling kamu tunggu-tunggu setiap harinya.' },
      { id: 'l2q17', type: 'ceritakan', text: 'Kebiasaan burukmu yang kamu sadar dan ingin diperbaiki?' },
      { id: 'l2q18', type: 'ceritakan', text: 'Kebiasaan pasangan yang pernah bikin kamu kesal, dan bagaimana cara kamu menyikapinya?' },
    ],
  },
  {
    id: 3,
    needStage: 2,
    title: 'Masa Lalu',
    emoji: '📸',
    desc: 'Mengintip masa kecil dan masa sekolah. Siap-siap ada cerita memalukan.',
    mission: 'Tunjukkan satu foto masa kecil masing-masing, lalu ceritakan kisah di baliknya. Bonus: tirukan gaya di foto itu 📷',
    bank: [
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
      { id: 'l3q7', type: 'tebak', text: 'Mainan atau permainan favorit waktu kecil?', options: ['Lego / puzzle 🧩', 'Boneka / action figure 🧸', 'Game konsol 🎮', 'Main di luar sampai sore 🛝'] },
      { id: 'l3q8', type: 'tebak', text: 'Siapa yang paling dekat denganmu waktu kecil?', options: ['Ibu 👩', 'Ayah 👨', 'Kakek atau nenek 👵', 'Teman / saudara 🧒'] },
      { id: 'l3q9', type: 'tebak', text: 'Pelajaran favoritmu waktu sekolah?', options: ['Matematika 🔢', 'Bahasa 📖', 'Olahraga ⚽', 'Seni 🎨'] },
      { id: 'l3q10', type: 'tebak', text: 'Hal yang paling bikin takut waktu kecil?', options: ['Gelap 🌑', 'Hantu 👻', 'Suntik 💉', 'Dimarahi guru 😰'] },
      { id: 'l3q11', type: 'tebak', text: 'Liburan sekolah dulu biasanya kamu…', options: ['Pulang kampung 🚌', 'Di rumah aja 🏠', 'Les atau kursus 📚', 'Jalan-jalan keluarga 🚗'] },
      { id: 'l3q12', type: 'tebak', text: 'Pertama kali punya HP, kamu pakai buat apa?', options: ['Main game 🎮', 'SMS dan chat 💬', 'Dengar musik 🎶', 'Foto-foto 📸'] },
      { id: 'l3q13', type: 'sepakat', text: 'Tradisi keluarga yang paling ingin kalian lestarikan?', options: ['Makan bersama tiap akhir pekan 🍲', 'Pulang kampung 🚌', 'Liburan tahunan 🏝️', 'Perayaan hari besar 🎉'] },
      { id: 'l3q14', type: 'sepakat', text: 'Menurutmu, masa kecil yang baik itu…', options: ['Bebas bermain di luar 🌳', 'Banyak belajar dan kursus 📚', 'Seimbang keduanya ⚖️', 'Dekat dengan keluarga besar 👨\u200d👩\u200d👧'] },
      { id: 'l3q15', type: 'sepakat', text: 'Soal dokumentasi kenangan, kamu lebih suka…', options: ['Album foto cetak 📔', 'Foto digital di HP 📱', 'Video lama 🎞️', 'Disimpan di ingatan aja 💭'] },
      { id: 'l3q16', type: 'ceritakan', text: 'Kalau kamu bisa menulis surat untuk dirimu yang berumur 10 tahun, apa isinya?' },
      { id: 'l3q17', type: 'ceritakan', text: 'Siapa orang yang paling berpengaruh dalam hidupmu sampai sekarang, dan kenapa?' },
      { id: 'l3q18', type: 'ceritakan', text: 'Ceritakan satu masa sulit di masa lalu yang membuatmu lebih kuat.' },
    ],
  },
];

module.exports = { LEVELS, PASS_SCORE, ROUND };
