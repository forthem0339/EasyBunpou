/**
 * Build offline Japanese -> Indonesian vocabulary dictionary (`public/data/vocab.json`)
 * scoped to all vocabulary appearing across EasyBunpou's 609 grammar entries (5,357 sentences).
 *
 * Usage: node scripts/build-vocab.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import kuromoji from 'kuromoji';

const ROOT = process.cwd();
const LEVELS_DIR = path.join(ROOT, 'public', 'data', 'levels');
const OUT_PATH = path.join(ROOT, 'public', 'data', 'vocab.json');
const SCRATCH_DIR =
  'C:/Users/amara/.gemini/antigravity/brain/647a1c6a-eb29-423c-9060-663786b141c1/scratch';

function kataToHira(str) {
  return (str || '').replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

const POS_LABEL_ID = {
  名詞: 'Kata benda',
  動詞: 'Kata kerja',
  形容詞: 'Kata sifat-i',
  形容動詞: 'Kata sifat-na',
  副詞: 'Kata keterangan',
  接続詞: 'Kata hubung',
  連体詞: 'Penentu nomina',
  感動詞: 'Kata seru',
  接頭詞: 'Awalan',
  助詞: 'Partikel',
  助動詞: 'Kata bantu',
};

/**
 * Priority #1: Curated high-frequency JLPT N5-N1 Indonesian meanings & disambiguations
 * Format: lemma -> [reading, posId, meaningId]
 */
const CORE_JA_ID = {
  // Pronouns, people & demonstratives
  私: ['わたし', 'Kata ganti', 'saya; aku'],
  わたし: ['わたし', 'Kata ganti', 'saya; aku'],
  僕: ['ぼく', 'Kata ganti', 'aku (laki-laki)'],
  俺: ['おれ', 'Kata ganti', 'aku; gue (kasual laki-laki)'],
  あなた: ['あなた', 'Kata ganti', 'Anda; kamu'],
  君: ['きみ', 'Kata ganti', 'kamu (akrab)'],
  お前: ['おまえ', 'Kata ganti', 'kamu; kau (kasar/akrab)'],
  彼: ['かれ', 'Kata ganti', 'dia (laki-laki); pacar laki-laki'],
  彼女: ['かのじょ', 'Kata ganti', 'dia (perempuan); pacar perempuan'],
  自分: ['じぶん', 'Kata ganti', 'diri sendiri'],
  皆: ['みんな', 'Kata benda', 'semua orang'],
  みんな: ['みんな', 'Kata benda', 'semua orang'],
  皆様: ['みなさま', 'Kata benda', 'hadirin sekalian; Anda semua (sopan)'],
  誰: ['だれ', 'Kata tanya', 'siapa'],
  何: ['なに', 'Kata tanya', 'apa'],
  どこ: ['どこ', 'Kata tanya', 'di mana'],
  いつ: ['いつ', 'Kata tanya', 'kapan'],
  どう: ['どう', 'Kata tanya', 'bagaimana'],
  なぜ: ['なぜ', 'Kata tanya', 'mengapa; kenapa'],
  どうして: ['どうして', 'Kata tanya', 'kenapa; mengapa'],
  どの: ['どの', 'Kata tanya', 'yang mana (+ kata benda)'],
  どれ: ['どれ', 'Kata tanya', 'yang mana'],
  どんな: ['どんな', 'Kata tanya', 'seperti apa; yang bagaimana'],
  いくら: ['いくら', 'Kata tanya', 'berapa (harga)'],
  いくつ: ['いくつ', 'Kata tanya', 'berapa buah; berapa umur'],
  これ: ['これ', 'Kata tunjuk', 'ini'],
  それ: ['それ', 'Kata tunjuk', 'itu'],
  あれ: ['あれ', 'Kata tunjuk', 'itu (jauh)'],
  この: ['この', 'Kata tunjuk', 'ini (+ kata benda)'],
  その: ['その', 'Kata tunjuk', 'itu (+ kata benda)'],
  あの: ['あの', 'Kata tunjuk', 'itu (jauh, + kata benda)'],
  ここ: ['ここ', 'Kata tunjuk', 'di sini'],
  そこ: ['そこ', 'Kata tunjuk', 'di situ'],
  あそこ: ['あそこ', 'Kata tunjuk', 'di sana'],
  こちら: ['こちら', 'Kata tunjuk', 'sebelah sini; ini (sopan)'],
  そちら: ['そちら', 'Kata tunjuk', 'sebelah situ; Anda (sopan)'],
  あちら: ['あちら', 'Kata tunjuk', 'sebelah sana'],
  こんな: ['こんな', 'Penentu nomina', 'seperti ini; begini'],
  そんな: ['そんな', 'Penentu nomina', 'seperti itu; begitu'],
  あんな: ['あんな', 'Penentu nomina', 'seperti itu (jauh)'],
  こう: ['こう', 'Kata keterangan', 'begini; dengan cara ini'],
  そう: ['そう', 'Kata keterangan', 'begitu; benar'],
  ああ: ['ああ', 'Kata keterangan', 'begitu (jauh)'],

  // High-frequency nouns & functional nouns (disambiguated!)
  こと: ['こと', 'Kata benda', 'hal; perkara; sesuatu (abstrak)'],
  事: ['こと', 'Kata benda', 'hal; urusan; kejadian'],
  もの: ['もの', 'Kata benda', 'benda; barang; hal'],
  物: ['もの', 'Kata benda', 'benda; barang'],
  人: ['ひと', 'Kata benda', 'orang; manusia'],
  方: ['かた', 'Kata benda', 'orang (sopan); arah; cara'],
  ところ: ['ところ', 'Kata benda', 'tempat; bagian; saat/titik waktu'],
  所: ['ところ', 'Kata benda', 'tempat'],
  よう: ['よう', 'Kata benda', 'cara; seperti; agar/supaya'],
  はず: ['はず', 'Kata benda', 'seharusnya; mestinya'],
  わけ: ['わけ', 'Kata benda', 'alasan; makna; wajar saja'],
  ため: ['ため', 'Kata benda', 'demi; untuk; karena'],
  せい: ['せい', 'Kata benda', 'gara-gara; akibat buruk dari'],
  おかげ: ['おかげ', 'Kata benda', 'berkat; jasa baik'],
  まま: ['まま', 'Kata benda', 'tetap dalam keadaan...; dibiarkan begitu'],
  つもり: ['つもり', 'Kata benda', 'niat; rencana; beranggapan'],
  とおり: ['とおり', 'Kata benda', 'sesuai dengan; seperti; jalan'],
  通り: ['とおり', 'Kata benda', 'jalan; sesuai dengan'],
  たち: ['たち', 'Akhiran', 'akhiran jamak (kami, kalian, mereka)'],
  達: ['たち', 'Akhiran', 'akhiran jamak untuk orang'],
  さん: ['さん', 'Akhiran', 'Sdr./Ibu/Bapak (panggilan sopan)'],
  ちゃん: ['ちゃん', 'Akhiran', 'panggilan akrab/manis'],
  くん: ['くん', 'Akhiran', 'panggilan akrab (umumnya laki-laki)'],
  様: ['さま', 'Akhiran', 'Tuan/Nyonya (sangat sopan)'],
  先生: ['せんせい', 'Kata benda', 'guru; pengajar; dokter'],
  学生: ['がくせい', 'Kata benda', 'pelajar; mahasiswa'],
  生徒: ['せいと', 'Kata benda', 'murid; siswa'],
  友達: ['ともだち', 'Kata benda', 'teman; sahabat'],
  友人: ['ゆうじん', 'Kata benda', 'teman; sahabat (formal)'],
  家族: ['かぞく', 'Kata benda', 'keluarga'],
  両親: ['りょうしん', 'Kata benda', 'kedua orang tua'],
  父: ['ちち', 'Kata benda', 'ayah (sendiri)'],
  お父さん: ['おとうさん', 'Kata benda', 'ayah; bapak'],
  母: ['はは', 'Kata benda', 'ibu (sendiri)'],
  お母さん: ['おかあさん', 'Kata benda', 'ibu; mama'],
  兄: ['あに', 'Kata benda', 'kakak laki-laki (sendiri)'],
  姉: ['あね', 'Kata benda', 'kakak perempuan (sendiri)'],
  弟: ['おとうと', 'Kata benda', 'adik laki-laki'],
  妹: ['いもうと', 'Kata benda', 'adik perempuan'],
  子供: ['こども', 'Kata benda', 'anak; anak-anak'],
  子ども: ['こども', 'Kata benda', 'anak; anak-anak'],
  大人: ['おとな', 'Kata benda', 'orang dewasa'],
  男: ['おとこ', 'Kata benda', 'laki-laki; pria'],
  女: ['おんな', 'Kata benda', 'perempuan; wanita'],
  先輩: ['せんぱい', 'Kata benda', 'senior; kakak kelas'],
  後輩: ['こうはい', 'Kata benda', 'junior; adik kelas'],
  上司: ['じょうし', 'Kata benda', 'atasan'],
  部長: ['ぶちょう', 'Kata benda', 'kepala bagian; manajer'],
  社長: ['しゃちょう', 'Kata benda', 'direktur utama; presiden perusahaan'],
  医者: ['いしゃ', 'Kata benda', 'dokter'],
  客: ['きゃく', 'Kata benda', 'tamu; pelanggan'],
  相手: ['あいて', 'Kata benda', 'lawan bicara; pasangan; lawan'],
  仲間: ['なかま', 'Kata benda', 'rekan; kawan seperjuangan'],

  // Time & calendar
  時: ['とき', 'Kata benda', 'waktu; saat; ketika'],
  とき: ['とき', 'Kata benda', 'saat; ketika'],
  時間: ['じかん', 'Kata benda', 'waktu; jam'],
  今: ['いま', 'Kata benda', 'sekarang'],
  今日: ['きょう', 'Kata benda', 'hari ini'],
  明日: ['あした', 'Kata benda', 'besok'],
  昨日: ['きのう', 'Kata benda', 'kemarin'],
  毎日: ['まいにち', 'Kata benda', 'setiap hari'],
  毎週: ['まいしゅう', 'Kata benda', 'setiap minggu'],
  毎月: ['まいつき', 'Kata benda', 'setiap bulan'],
  毎年: ['まいとし', 'Kata benda', 'setiap tahun'],
  毎朝: ['まいあさ', 'Kata benda', 'setiap pagi'],
  毎晩: ['まいばん', 'Kata benda', 'setiap malam'],
  朝: ['あさ', 'Kata benda', 'pagi'],
  昼: ['ひる', 'Kata benda', 'siang'],
  夕方: ['ゆうがた', 'Kata benda', 'sore'],
  夜: ['よる', 'Kata benda', 'malam'],
  晩: ['ばん', 'Kata benda', 'malam'],
  今週: ['こんしゅう', 'Kata benda', 'minggu ini'],
  来週: ['らいしゅう', 'Kata benda', 'minggu depan'],
  先週: ['せんしゅう', 'Kata benda', 'minggu lalu'],
  今月: ['こんげつ', 'Kata benda', 'bulan ini'],
  来月: ['らいげつ', 'Kata benda', 'bulan depan'],
  先月: ['せんげつ', 'Kata benda', 'bulan lalu'],
  今年: ['ことし', 'Kata benda', 'tahun ini'],
  来年: ['らいねん', 'Kata benda', 'tahun depan'],
  去年: ['きょねん', 'Kata benda', 'tahun lalu'],
  最近: ['さいきん', 'Kata benda', 'akhir-akhir ini; belakangan'],
  昔: ['むかし', 'Kata benda', 'zaman dahulu; dulu'],
  将来: ['しょうらい', 'Kata benda', 'masa depan'],
  未来: ['みらい', 'Kata benda', 'masa depan'],
  過去: ['かこ', 'Kata benda', 'masa lalu'],
  間: ['あいだ', 'Kata benda', 'selama; antara'],
  前: ['まえ', 'Kata benda', 'depan; sebelum'],
  後: ['あと', 'Kata benda', 'setelah; belakang; nanti'],
  中: ['なか', 'Kata benda', 'dalam; di tengah'],
  上: ['うえ', 'Kata benda', 'atas'],
  下: ['した', 'Kata benda', 'bawah'],
  隣: ['となり', 'Kata benda', 'sebelah'],
  近く: ['ちかく', 'Kata benda', 'dekat; sekitar'],
  外: ['そと', 'Kata benda', 'luar'],
  日: ['ひ', 'Kata benda', 'hari; matahari'],
  年: ['とし', 'Kata benda', 'tahun; usia'],
  月: ['つき', 'Kata benda', 'bulan'],
  週: ['しゅう', 'Kata benda', 'minggu'],
  分: ['ふん', 'Kata benda', 'menit; bagian'],
  秒: ['びょう', 'Kata benda', 'detik'],
  回: ['かい', 'Kata benda', 'kali (frekuensi)'],
  度: ['ど', 'Kata benda', 'kali; derajat'],
  次: ['つぎ', 'Kata benda', 'berikutnya; selanjutnya'],
  最初: ['さいしょ', 'Kata benda', 'pertama; awal'],
  最後: ['さいご', 'Kata benda', 'terakhir; akhir'],
  途中: ['とちゅう', 'Kata benda', 'di tengah jalan; pertengahan'],
  休み: ['やすみ', 'Kata benda', 'libur; istirahat'],
  夏休み: ['なつやすみ', 'Kata benda', 'libur musim panas'],
  放課後: ['ほうかご', 'Kata benda', 'sepulang sekolah'],

  // Places, objects, daily life & study
  日本: ['にほん', 'Kata benda', 'Jepang'],
  日本語: ['にほんご', 'Kata benda', 'bahasa Jepang'],
  英語: ['えいご', 'Kata benda', 'bahasa Inggris'],
  国: ['くに', 'Kata benda', 'negara; kampung halaman'],
  世界: ['せかい', 'Kata benda', 'dunia'],
  東京: ['とうきょう', 'Kata benda', 'Tokyo'],
  家: ['いえ', 'Kata benda', 'rumah'],
  うち: ['うち', 'Kata benda', 'rumah; dalam; pihak kami'],
  部屋: ['へや', 'Kata benda', 'kamar; ruangan'],
  学校: ['がっこう', 'Kata benda', 'sekolah'],
  大学: ['だいがく', 'Kata benda', 'universitas'],
  高校: ['こうこう', 'Kata benda', 'SMA'],
  教室: ['きょうしつ', 'Kata benda', 'ruang kelas'],
  図書館: ['としょかん', 'Kata benda', 'perpustakaan'],
  会社: ['かいしゃ', 'Kata benda', 'perusahaan; kantor'],
  仕事: ['しごと', 'Kata benda', 'pekerjaan; tugas'],
  会議: ['かいぎ', 'Kata benda', 'rapat; pertemuan'],
  病院: ['びょういん', 'Kata benda', 'rumah sakit'],
  店: ['みせ', 'Kata benda', 'toko; kedai'],
  駅: ['えき', 'Kata benda', 'stasiun'],
  空港: ['くうこう', 'Kata benda', 'bandara'],
  道: ['みち', 'Kata benda', 'jalan; jalur'],
  公園: ['こうえん', 'Kata benda', 'taman'],
  海: ['うみ', 'Kata benda', 'laut'],
  山: ['やま', 'Kata benda', 'gunung'],
  川: ['かわ', 'Kata benda', 'sungai'],
  空: ['そら', 'Kata benda', 'langit'],
  天気: ['てんき', 'Kata benda', 'cuaca'],
  雨: ['あめ', 'Kata benda', 'hujan'],
  雪: ['ゆき', 'Kata benda', 'salju'],
  風: ['かぜ', 'Kata benda', 'angin'],
  風邪: ['かぜ', 'Kata benda', 'masuk angin; flu'],
  台風: ['たいふう', 'Kata benda', 'angin topan; taifun'],
  地震: ['じしん', 'Kata benda', 'gempa bumi'],
  春: ['はる', 'Kata benda', 'musim semi'],
  夏: ['なつ', 'Kata benda', 'musim panas'],
  秋: ['あき', 'Kata benda', 'musim gugur'],
  冬: ['ふゆ', 'Kata benda', 'musim dingin'],
  花: ['はな', 'Kata benda', 'bunga'],
  木: ['き', 'Kata benda', 'pohon; kayu'],
  水: ['みず', 'Kata benda', 'air'],
  火: ['ひ', 'Kata benda', 'api'],
  お茶: ['おちゃ', 'Kata benda', 'teh'],
  コーヒー: ['コーヒー', 'Kata benda', 'kopi'],
  お酒: ['おさけ', 'Kata benda', 'minuman beralkohol; sake'],
  酒: ['さけ', 'Kata benda', 'sake; alkohol'],
  ご飯: ['ごはん', 'Kata benda', 'nasi; makanan'],
  朝ご飯: ['あさごはん', 'Kata benda', 'sarapan'],
  料理: ['りょうり', 'Kata benda', 'masakan; memasak'],
  食事: ['しょくじ', 'Kata benda', 'makan; santapan'],
  食べ物: ['たべもの', 'Kata benda', 'makanan'],
  飲み物: ['のみもの', 'Kata benda', 'minuman'],
  肉: ['にく', 'Kata benda', 'daging'],
  魚: ['さかな', 'Kata benda', 'ikan'],
  野菜: ['やさい', 'Kata benda', 'sayuran'],
  果物: ['くだもの', 'Kata benda', 'buah-buahan'],
  薬: ['くすり', 'Kata benda', 'obat'],
  お金: ['おかね', 'Kata benda', 'uang'],
  金: ['かね', 'Kata benda', 'uang; emas'],
  値段: ['ねだん', 'Kata benda', 'harga'],
  車: ['くるま', 'Kata benda', 'mobil'],
  電車: ['でんしゃ', 'Kata benda', 'kereta listrik'],
  自転車: ['じてんしゃ', 'Kata benda', 'sepeda'],
  飛行機: ['ひこうき', 'Kata benda', 'pesawat terbang'],
  バス: ['バス', 'Kata benda', 'bus'],
  タクシー: ['タクシー', 'Kata benda', 'taksi'],
  本: ['ほん', 'Kata benda', 'buku'],
  新聞: ['しんぶん', 'Kata benda', 'koran; surat kabar'],
  雑誌: ['ざっし', 'Kata benda', 'majalah'],
  手紙: ['てがみ', 'Kata benda', 'surat'],
  メール: ['メール', 'Kata benda', 'email; pesan'],
  電話: ['でんわ', 'Kata benda', 'telepon'],
  携帯: ['けいたい', 'Kata benda', 'ponsel; HP'],
  スマホ: ['スマホ', 'Kata benda', 'smartphone'],
  パソコン: ['パソコン', 'Kata benda', 'komputer; laptop'],
  テレビ: ['テレビ', 'Kata benda', 'televisi'],
  映画: ['えいが', 'Kata benda', 'film'],
  音楽: ['おんがく', 'Kata benda', 'musik'],
  歌: ['うた', 'Kata benda', 'lagu'],
  写真: ['しゃしん', 'Kata benda', 'foto'],
  絵: ['え', 'Kata benda', 'gambar; lukisan'],
  漫画: ['まんが', 'Kata benda', 'komik; manga'],
  アニメ: ['アニメ', 'Kata benda', 'anime'],
  ゲーム: ['ゲーム', 'Kata benda', 'gim; permainan'],
  ギター: ['ギター', 'Kata benda', 'gitar'],
  スポーツ: ['スポーツ', 'Kata benda', 'olahraga'],
  試合: ['しあい', 'Kata benda', 'pertandingan'],
  勉強: ['べんきょう', 'Kata benda', 'belajar'],
  宿題: ['しゅくだい', 'Kata benda', 'PR; tugas rumah'],
  試験: ['しけん', 'Kata benda', 'ujian'],
  テスト: ['テスト', 'Kata benda', 'tes; ujian'],
  授業: ['じゅぎょう', 'Kata benda', 'pelajaran; kuliah'],
  質問: ['しつもん', 'Kata benda', 'pertanyaan'],
  答え: ['こたえ', 'Kata benda', 'jawaban'],
  漢字: ['かんじ', 'Kata benda', 'kanji'],
  言葉: ['ことば', 'Kata benda', 'kata; bahasa'],
  意味: ['いみ', 'Kata benda', 'arti; makna'],
  作文: ['さくぶん', 'Kata benda', 'karangan; esai'],
  練習: ['れんしゅう', 'Kata benda', 'latihan'],
  努力: ['どりょく', 'Kata benda', 'usaha; kerja keras'],
  経験: ['けいけん', 'Kata benda', 'pengalaman'],
  結果: ['けっか', 'Kata benda', 'hasil'],
  理由: ['りゆう', 'Kata benda', 'alasan'],
  原因: ['げんいん', 'Kata benda', 'penyebab'],
  問題: ['もんだい', 'Kata benda', 'masalah; soal'],
  意見: ['いけん', 'Kata benda', 'pendapat'],
  話: ['はなし', 'Kata benda', 'cerita; pembicaraan'],
  約束: ['やくそく', 'Kata benda', 'janji'],
  予定: ['よてい', 'Kata benda', 'jadwal; rencana'],
  計画: ['けいかく', 'Kata benda', 'rencana'],
  準備: ['じゅんび', 'Kata benda', 'persiapan'],
  旅行: ['りょこう', 'Kata benda', 'perjalanan; wisata'],
  買い物: ['かいもの', 'Kata benda', 'belanja'],
  掃除: ['そうじ', 'Kata benda', 'bersih-bersih'],
  洗濯: ['せんたく', 'Kata benda', 'mencuci pakaian'],
  運動: ['うんどう', 'Kata benda', 'olahraga; gerakan'],
  散歩: ['さんぽ', 'Kata benda', 'jalan-jalan santai'],
  結婚: ['けっこん', 'Kata benda', 'pernikahan'],
  生活: ['せいかつ', 'Kata benda', 'kehidupan sehari-hari'],
  健康: ['けんこう', 'Kata benda', 'kesehatan'],
  病気: ['びょうき', 'Kata benda', 'penyakit; sakit'],
  事故: ['じこ', 'Kata benda', 'kecelakaan'],
  失敗: ['しっぱい', 'Kata benda', 'kegagalan; salah'],
  成功: ['せいこう', 'Kata benda', 'keberhasilan; sukses'],
  合格: ['ごうかく', 'Kata benda', 'lulus ujian'],
  卒業: ['そつぎょう', 'Kata benda', 'kelulusan'],
  入学: ['にゅうがく', 'Kata benda', 'masuk sekolah/kuliah'],
  留学: ['りゅうがく', 'Kata benda', 'belajar di luar negeri'],
  出張: ['しゅっちょう', 'Kata benda', 'perjalanan dinas'],
  遅刻: ['ちこく', 'Kata benda', 'terlambat'],
  連絡: ['れんらく', 'Kata benda', 'kontak; menghubungi'],
  相談: ['そうだん', 'Kata benda', 'konsultasi; berdiskusi'],
  説明: ['せつめい', 'Kata benda', 'penjelasan'],
  紹介: ['しょうかい', 'Kata benda', 'perkenalan'],
  案内: ['あんない', 'Kata benda', 'panduan; memandu'],
  予約: ['よやく', 'Kata benda', 'reservasi; pemesanan'],
  注意: ['ちゅうい', 'Kata benda', 'perhatian; hati-hati'],
  心配: ['しんぱい', 'Kata benda', 'khawatir; cemas'],
  安心: ['あんしん', 'Kata benda', 'lega; tenang'],
  感謝: ['かんしゃ', 'Kata benda', 'terima kasih; syukur'],
  気持ち: ['きもち', 'Kata benda', 'perasaan; suasana hati'],
  心: ['こころ', 'Kata benda', 'hati; jiwa'],
  体: ['からだ', 'Kata benda', 'tubuh; badan'],
  頭: ['あたま', 'Kata benda', 'kepala; pikiran'],
  目: ['め', 'Kata benda', 'mata'],
  耳: ['みみ', 'Kata benda', 'telinga'],
  口: ['くち', 'Kata benda', 'mulut'],
  手: ['て', 'Kata benda', 'tangan'],
  足: ['あし', 'Kata benda', 'kaki'],
  声: ['こえ', 'Kata benda', 'suara'],
  音: ['おと', 'Kata benda', 'bunyi; suara benda'],
  顔: ['かお', 'Kata benda', 'wajah; muka'],
  名前: ['なまえ', 'Kata benda', 'nama'],
  夢: ['ゆめ', 'Kata benda', 'mimpi; cita-cita'],
  力: ['ちから', 'Kata benda', 'tenaga; kekuatan'],
  気: ['き', 'Kata benda', 'perasaan; semangat; perhatian'],
  趣味: ['しゅみ', 'Kata benda', 'hobi'],
  意味: ['いみ', 'Kata benda', 'arti; makna'],
  本当: ['ほんとう', 'Kata benda', 'benar; sungguh'],
  嘘: ['うそ', 'Kata benda', 'bohong; dusta'],
  秘密: ['ひみつ', 'Kata benda', 'rahasia'],
  事実: ['じじつ', 'Kata benda', 'fakta; kenyataan'],
  状況: ['じょうきょう', 'Kata benda', 'situasi; kondisi'],
  状態: ['じょうたい', 'Kata benda', 'keadaan; kondisi'],
  関係: ['かんけい', 'Kata benda', 'hubungan; kaitan'],
  影響: ['えいきょう', 'Kata benda', 'pengaruh; dampak'],
  環境: ['かんきょう', 'Kata benda', 'lingkungan'],
  社会: ['しゃかい', 'Kata benda', 'masyarakat; sosial'],
  文化: ['ぶんか', 'Kata benda', 'budaya'],
  歴史: ['れきし', 'Kata benda', 'sejarah'],
  経済: ['けいざい', 'Kata benda', 'ekonomi'],
  政治: ['せいじ', 'Kata benda', 'politik'],
  法律: ['ほうりつ', 'Kata benda', 'hukum; undang-undang'],
  規則: ['きそく', 'Kata benda', 'peraturan; aturan'],
  ルール: ['ルール', 'Kata benda', 'aturan'],
  ライバル: ['ライバル', 'Kata benda', 'saingan; rival'],
  猫: ['ねこ', 'Kata benda', 'kucing'],
  犬: ['いぬ', 'Kata benda', 'anjing'],
  服: ['ふく', 'Kata benda', 'pakaian; baju'],
  靴: ['くつ', 'Kata benda', 'sepatu'],
  傘: ['かさ', 'Kata benda', 'payung'],
  鍵: ['かぎ', 'Kata benda', 'kunci'],
  財布: ['さいふ', 'Kata benda', 'dompet'],
  時計: ['とけい', 'Kata benda', 'jam tangan; jam dinding'],
  窓: ['まど', 'Kata benda', 'jendela'],
  ドア: ['ドア', 'Kata benda', 'pintu'],
  机: ['つくえ', 'Kata benda', 'meja belajar'],
  椅子: ['いす', 'Kata benda', 'kursi'],
  プレゼント: ['プレゼント', 'Kata benda', 'hadiah; kado'],
  チャンス: ['チャンス', 'Kata benda', 'kesempatan; peluang'],
  ニュース: ['ニュース', 'Kata benda', 'berita'],
  てる: ['てる', 'Kata bantu', 'sedang ...; dalam keadaan ... (singkatan 〜ている)'],
  でる: ['でる', 'Kata bantu', 'sedang ... (singkatan 〜でいる)'],
  とく: ['とく', 'Kata bantu', 'melakukan terlebih dahulu (singkatan 〜ておく)'],
  ちゃう: ['ちゃう', 'Kata bantu', 'terlanjur / selesai ... (singkatan 〜てしまう)'],
  じゃう: ['じゃう', 'Kata bantu', 'terlanjur / selesai ... (singkatan 〜でしまう)'],
  ねえ: ['ねえ', 'Kata seru', 'ya kan; hei; kan'],
  ねぇ: ['ねぇ', 'Kata seru', 'ya kan; hei; kan'],
  何で: ['なんで', 'Kata tanya', 'kenapa; mengapa; dengan apa'],
  なんで: ['なんで', 'Kata tanya', 'kenapa; mengapa'],
  けさ: ['けさ', 'Kata benda', 'tadi pagi'],
  今朝: ['けさ', 'Kata benda', 'tadi pagi'],
  よーし: ['よーし', 'Kata seru', 'baiklah; oke; siap'],
  よし: ['よし', 'Kata seru', 'baiklah; oke'],
  おかえりなさい: ['おかえりなさい', 'Ungkapan', 'selamat datang kembali (di rumah)'],
  おかえり: ['おかえり', 'Ungkapan', 'selamat datang kembali (akrab)'],
  ただいま: ['ただいま', 'Ungkapan', 'aku pulang; baru saja'],
  いらっしゃいませ: ['いらっしゃいませ', 'Ungkapan', 'selamat datang (di toko/restoran)'],
  お疲れ様: ['おつかれさま', 'Ungkapan', 'terima kasih atas kerja kerasnya'],
  社員: ['しゃいん', 'Kata benda', 'karyawan perusahaan; pegawai'],
  会社員: ['かいしゃいん', 'Kata benda', 'karyawan perusahaan'],
  バイト: ['バイト', 'Kata benda', 'kerja paruh waktu'],
  アルバイト: ['アルバイト', 'Kata benda', 'kerja paruh waktu'],
  温泉: ['おんせん', 'Kata benda', 'pemandian air panas'],
  露天風呂: ['ろてんぶろ', 'Kata benda', 'pemandian air panas terbuka'],
  銭湯: ['せんとう', 'Kata benda', 'pemandian umum'],
  新幹線: ['しんかんせん', 'Kata benda', 'kereta cepat Shinkansen'],
  レンタカー: ['レンタカー', 'Kata benda', 'mobil sewaan'],
  日本人: ['にほんじん', 'Kata benda', 'orang Jepang'],
  外国人: ['がいこくじん', 'Kata benda', 'orang asing'],
  手洗い: ['てあらい', 'Kata benda', 'cuci tangan; toilet'],
  忘れ物: ['わすれもの', 'Kata benda', 'barang tertinggal; barang lupa dibawa'],
  結局: ['けっきょく', 'Kata keterangan', 'pada akhirnya; ujung-ujungnya'],
  常識: ['じょうしき', 'Kata benda', 'akal sehat; hal yang wajar diketahui'],
  パーティー: ['パーティー', 'Kata benda', 'pesta'],
  個: ['こ', 'Kata bantu bilangan', 'buah; butir (satuan benda kecil)'],
  枚: ['まい', 'Kata bantu bilangan', 'lembar; helai (satuan benda tipis/datar)'],
  か月: ['かげつ', 'Kata bantu bilangan', 'bulan (durasi waktu)'],
  ヶ月: ['かげつ', 'Kata bantu bilangan', 'bulan (durasi waktu)'],
  週間: ['しゅうかん', 'Kata bantu bilangan', 'minggu (durasi waktu)'],
  番: ['ばん', 'Kata bantu bilangan', 'nomor; urutan; giliran'],
  歳: ['さい', 'Kata bantu bilangan', 'tahun (usia)'],
  円: ['えん', 'Kata bantu bilangan', 'yen (mata uang Jepang)'],
  冊: ['さつ', 'Kata bantu bilangan', 'jilid; buah (satuan buku)'],
  台: ['だい', 'Kata bantu bilangan', 'unit; buah (satuan mesin/kendaraan)'],
  匹: ['ひき', 'Kata bantu bilangan', 'ekor (satuan hewan kecil)'],
  頭: ['とう', 'Kata bantu bilangan', 'ekor (satuan hewan besar)'],
  羽: ['わ', 'Kata bantu bilangan', 'ekor (satuan burung/kelinci)'],
  杯: ['はい', 'Kata bantu bilangan', 'gelas; cangkir; mangkuk'],
  軒: ['けん', 'Kata bantu bilangan', 'buah (satuan bangunan/toko/rumah)'],
  件: ['けん', 'Kata bantu bilangan', 'kasus; hal; perkara'],
  通: ['つう', 'Kata bantu bilangan', 'pucuk; buah (satuan surat/pesan)'],
  名: ['めい', 'Kata bantu bilangan', 'orang (sopan)'],
  倍: ['ばい', 'Kata bantu bilangan', 'kali lipat'],
  割: ['わり', 'Kata bantu bilangan', 'persepuluh (10%); rasio'],
  兄ちゃん: ['にいちゃん', 'Kata benda', 'kakak laki-laki; mas'],
  お兄ちゃん: ['おにいちゃん', 'Kata benda', 'kakak laki-laki'],
  姉ちゃん: ['ねえちゃん', 'Kata benda', 'kakak perempuan; mbak'],
  お姉ちゃん: ['おねえちゃん', 'Kata benda', 'kakak perempuan'],
  帰り: ['かえり', 'Kata benda', 'perjalanan pulang; kepulangan'],
  半日: ['はんにち', 'Kata benda', 'setengah hari'],
  郵便: ['ゆうびん', 'Kata benda', 'pos; layanan surat'],
  調理: ['ちょうり', 'Kata benda', 'memasak; pengolahan makanan'],
  ゆでる: ['ゆでる', 'Kata kerja', 'merebus'],
  曇る: ['くもる', 'Kata kerja', 'menjadi mendung; berawan'],
  かける: ['かける', 'Kata kerja', 'menggantung; menelepon; memakai (kacamata); menghabiskan (waktu)'],
  夜行: ['やこう', 'Kata benda', 'perjalanan malam'],
  標高: ['ひょうこう', 'Kata benda', 'ketinggian di atas permukaan laut'],
  打開: ['だかい', 'Kata benda', 'terobosan; memecah kebuntuan'],
  要: ['かなめ', 'Kata benda', 'inti; titik penting; kunci utama'],
  無事: ['ぶじ', 'Kata benda', 'selamat; aman; tanpa halangan'],
  保証: ['ほしょう', 'Kata benda', 'jaminan; garansi'],
  防犯: ['ぼうはん', 'Kata benda', 'pencegahan kejahatan; keamanan'],
  そっち: ['そっち', 'Kata tunjuk', 'sebelah situ; pihakmu (kasual)'],
  女性: ['じょせい', 'Kata benda', 'wanita; perempuan'],
  男性: ['だんせい', 'Kata benda', 'pria; laki-laki'],
  オス: ['オス', 'Kata benda', 'jantan (hewan)'],
  メス: ['メス', 'Kata benda', 'betina (hewan)'],
  胸: ['むね', 'Kata benda', 'dada; hati'],
  教科: ['きょうか', 'Kata benda', 'mata pelajaran'],
  題: ['だい', 'Kata benda', 'judul; topik; soal'],
  対象: ['たいしょう', 'Kata benda', 'sasaran; target; objek'],
  風力: ['ふうりょく', 'Kata benda', 'tenaga angin; kekuatan angin'],
  勢い: ['いきおい', 'Kata benda', 'momentum; kekuatan; semangat'],
  缶: ['かん', 'Kata benda', 'kaleng'],
  翼: ['つばさ', 'Kata benda', 'sayap'],
  ズボン: ['ズボン', 'Kata benda', 'celana panjang'],
  かわいらしい: ['かわいらしい', 'Kata sifat-i', 'manis; mungil; menggemaskan'],
  たんぽ: ['たんぽ', 'Kata benda', 'jaminan; agunan'],
  かしこ: ['かしこ', 'Kata tunjuk', 'di sana (ragam sastra)'],

  // Core verbs (N5-N2)
  する: ['する', 'Kata kerja', 'melakukan; mengerjakan'],
  いる: ['いる', 'Kata kerja', 'ada (makhluk hidup); berada'],
  ある: ['ある', 'Kata kerja', 'ada (benda/kejadian); memiliki'],
  なる: ['なる', 'Kata kerja', 'menjadi'],
  行く: ['いく', 'Kata kerja', 'pergi'],
  来る: ['くる', 'Kata kerja', 'datang'],
  帰る: ['かえる', 'Kata kerja', 'pulang'],
  見る: ['みる', 'Kata kerja', 'melihat; menonton'],
  みる: ['みる', 'Kata kerja', 'mencoba (〜てみる); melihat'],
  聞く: ['きく', 'Kata kerja', 'mendengar; bertanya'],
  聴く: ['きく', 'Kata kerja', 'mendengarkan (musik/ceramah)'],
  話す: ['はなす', 'Kata kerja', 'berbicara; mengobrol'],
  言う: ['いう', 'Kata kerja', 'berkata; mengatakan'],
  読む: ['よむ', 'Kata kerja', 'membaca'],
  書く: ['かく', 'Kata kerja', 'menulis'],
  食べる: ['たべる', 'Kata kerja', 'makan'],
  飲む: ['のむ', 'Kata kerja', 'minum'],
  買う: ['かう', 'Kata kerja', 'membeli'],
  売る: ['うる', 'Kata kerja', 'menjual'],
  作る: ['つくる', 'Kata kerja', 'membuat'],
  使う: ['つかう', 'Kata kerja', 'memakai; menggunakan'],
  持つ: ['もつ', 'Kata kerja', 'memegang; membawa; memiliki'],
  取る: ['とる', 'Kata kerja', 'mengambil'],
  撮る: ['とる', 'Kata kerja', 'memotret; mengambil foto'],
  待つ: ['まつ', 'Kata kerja', 'menunggu'],
  会う: ['あう', 'Kata kerja', 'bertemu'],
  知る: ['しる', 'Kata kerja', 'tahu; mengenal'],
  分かる: ['わかる', 'Kata kerja', 'mengerti; paham'],
  わかる: ['わかる', 'Kata kerja', 'mengerti; paham'],
  思う: ['おもう', 'Kata kerja', 'berpikir; merasa; mengira'],
  考える: ['かんがえる', 'Kata kerja', 'memikirkan; mempertimbangkan'],
  覚える: ['おぼえる', 'Kata kerja', 'menghafal; mengingat'],
  忘れる: ['わすれる', 'Kata kerja', 'lupa'],
  思い出す: ['おもいだす', 'Kata kerja', 'teringat kembali'],
  できる: ['できる', 'Kata kerja', 'bisa; dapat; selesai dibuat'],
  出来る: ['できる', 'Kata kerja', 'bisa; dapat; selesai'],
  始める: ['はじめる', 'Kata kerja', 'memulai'],
  始まる: ['はじまる', 'Kata kerja', 'dimulai'],
  終わる: ['おわる', 'Kata kerja', 'selesai; berakhir'],
  終える: ['おえる', 'Kata kerja', 'menyelesaikan'],
  続ける: ['つづける', 'Kata kerja', 'melanjutkan; terus melakukan'],
  続く: ['つづく', 'Kata kerja', 'berlanjut'],
  やめる: ['やめる', 'Kata kerja', 'berhenti; membatalkan'],
  辞める: ['やめる', 'Kata kerja', 'berhenti kerja/sekolah; mengundurkan diri'],
  休む: ['やすむ', 'Kata kerja', 'beristirahat; libur; tidak masuk'],
  寝る: ['ねる', 'Kata kerja', 'tidur'],
  起きる: ['おきる', 'Kata kerja', 'bangun tidur; terjadi'],
  働く: ['はたらく', 'Kata kerja', 'bekerja'],
  遊ぶ: ['あそぶ', 'Kata kerja', 'bermain; jalan-jalan'],
  歩く: ['あるく', 'Kata kerja', 'berjalan kaki'],
  走る: ['はしる', 'Kata kerja', 'berlari'],
  泳ぐ: ['およぐ', 'Kata kerja', 'berenang'],
  乗る: ['のる', 'Kata kerja', 'naik (kendaraan)'],
  降りる: ['おりる', 'Kata kerja', 'turun (kendaraan/tangga)'],
  入る: ['はいる', 'Kata kerja', 'masuk'],
  入れる: ['いれる', 'Kata kerja', 'memasukkan'],
  出る: ['でる', 'Kata kerja', 'keluar; hadir'],
  出す: ['だす', 'Kata kerja', 'mengeluarkan; mengirim; menyerahkan'],
  開ける: ['あける', 'Kata kerja', 'membuka'],
  開く: ['あく', 'Kata kerja', 'terbuka'],
  閉める: ['しめる', 'Kata kerja', 'menutup'],
  閉まる: ['しまる', 'Kata kerja', 'tertutup'],
  つける: ['つける', 'Kata kerja', 'menyalakan; memasang'],
  消す: ['けす', 'Kata kerja', 'mematikan; menghapus'],
  教える: ['おしえる', 'Kata kerja', 'mengajar; memberi tahu'],
  習う: ['ならう', 'Kata kerja', 'belajar (dari guru)'],
  学ぶ: ['まなぶ', 'Kata kerja', 'mempelajari; menuntut ilmu'],
  あげる: ['あげる', 'Kata kerja', 'memberi (ke orang lain)'],
  くれる: ['くれる', 'Kata kerja', 'memberi (kepada saya/kami)'],
  もらう: ['もらう', 'Kata kerja', 'menerima'],
  くださる: ['くださる', 'Kata kerja', 'memberi (hormat); tolong (〜てください)'],
  いただく: ['いただく', 'Kata kerja', 'menerima (rendah hati); makan/minum'],
  貸す: ['かす', 'Kata kerja', 'meminjamkan'],
  借りる: ['かりる', 'Kata kerja', 'meminjam'],
  返す: ['かえす', 'Kata kerja', 'mengembalikan'],
  送る: ['おくる', 'Kata kerja', 'mengirim; mengantar'],
  届く: ['とどく', 'Kata kerja', 'sampai; terkirim'],
  届ける: ['とどける', 'Kata kerja', 'mengantarkan; melaporkan'],
  着く: ['つく', 'Kata kerja', 'tiba; sampai'],
  着る: ['きる', 'Kata kerja', 'memakai (baju)'],
  脱ぐ: ['ぬぐ', 'Kata kerja', 'melepas (baju/sepatu)'],
  洗う: ['あらう', 'Kata kerja', 'mencuci'],
  切る: ['きる', 'Kata kerja', 'memotong'],
  払う: ['はらう', 'Kata kerja', 'membayar'],
  頼む: ['たのむ', 'Kata kerja', 'meminta tolong; memesan'],
  手伝う: ['てつだう', 'Kata kerja', 'membantu'],
  助ける: ['たすける', 'Kata kerja', 'menolong; menyelamatkan'],
  守る: ['まもる', 'Kata kerja', 'menjaga; melindungi; mematuhi'],
  信じる: ['しんじる', 'Kata kerja', 'percaya; mempercayai'],
  決める: ['きめる', 'Kata kerja', 'memutuskan'],
  決まる: ['きまる', 'Kata kerja', 'diputuskan; ditetapkan'],
  選ぶ: ['えらぶ', 'Kata kerja', 'memilih'],
  変える: ['かえる', 'Kata kerja', 'mengubah'],
  変わる: ['かわる', 'Kata kerja', 'berubah'],
  増える: ['ふえる', 'Kata kerja', 'bertambah'],
  減る: ['へる', 'Kata kerja', 'berkurang'],
  上がる: ['あがる', 'Kata kerja', 'naik'],
  下がる: ['さがる', 'Kata kerja', 'turun'],
  降る: ['ふる', 'Kata kerja', 'turun (hujan/salju)'],
  吹く: ['ふく', 'Kata kerja', 'bertiup (angin)'],
  笑う: ['わらう', 'Kata kerja', 'tertawa; tersenyum'],
  泣く: ['なく', 'Kata kerja', 'menangis'],
  怒る: ['おこる', 'Kata kerja', 'marah'],
  喜ぶ: ['よろこぶ', 'Kata kerja', 'bergembira; senang'],
  驚く: ['おどろく', 'Kata kerja', 'terkejut; kaget'],
  褒める: ['ほめる', 'Kata kerja', 'memuji'],
  叱る: ['しかる', 'Kata kerja', 'memarahi; menegur'],
  誘う: ['さそう', 'Kata kerja', 'mengajak'],
  断る: ['ことわる', 'Kata kerja', 'menolak'],
  謝る: ['あやまる', 'Kata kerja', 'meminta maaf'],
  許す: ['ゆるす', 'Kata kerja', 'memaafkan; mengizinkan'],
  盗む: ['ぬすむ', 'Kata kerja', 'mencuri'],
  踏む: ['ふむ', 'Kata kerja', 'menginjak'],
  壊す: ['こわす', 'Kata kerja', 'merusak; memecahkan'],
  壊れる: ['こわれる', 'Kata kerja', 'rusak; pecah'],
  直す: ['なおす', 'Kata kerja', 'memperbaiki; membetulkan'],
  治る: ['なおる', 'Kata kerja', 'sembuh'],
  死ぬ: ['しぬ', 'Kata kerja', 'mati; meninggal'],
  生きる: ['いきる', 'Kata kerja', 'hidup'],
  生まれる: ['うまれる', 'Kata kerja', 'lahir'],
  住む: ['すむ', 'Kata kerja', 'tinggal; menetap'],
  通う: ['かよう', 'Kata kerja', 'pulang-pergi rutin (sekolah/kantor)'],
  間に合う: ['まにあう', 'Kata kerja', 'sempat; tepat waktu'],
  遅れる: ['おくれる', 'Kata kerja', 'terlambat'],
  急ぐ: ['いそぐ', 'Kata kerja', 'bergegas; buru-buru'],
  頑張る: ['がんばる', 'Kata kerja', 'berusaha keras; berjuang'],
  がんばる: ['がんばる', 'Kata kerja', 'berusaha keras; semangat'],
  諦める: ['あきらめる', 'Kata kerja', 'menyerah'],
  勝つ: ['かつ', 'Kata kerja', 'menang'],
  負ける: ['まける', 'Kata kerja', 'kalah'],
  探す: ['さがす', 'Kata kerja', 'mencari'],
  見つける: ['みつける', 'Kata kerja', 'menemukan'],
  見つかる: ['みつかる', 'Kata kerja', 'ditemukan'],
  調べる: ['しらべる', 'Kata kerja', 'memeriksa; meneliti; mencari tahu'],
  比べる: ['くらべる', 'Kata kerja', 'membandingkan'],
  残る: ['のこる', 'Kata kerja', 'tersisa; tertinggal'],
  残す: ['のこす', 'Kata kerja', 'menyisakan; meninggalkan'],
  おく: ['おく', 'Kata kerja', 'meletakkan; melakukan persiapan dulu (〜ておく)'],
  置く: ['おく', 'Kata kerja', 'meletakkan; menaruh'],
  しまう: ['しまう', 'Kata kerja', 'terlanjur; menyelesaikan sampai tuntas (〜てしまう)'],
  ちゃう: ['ちゃう', 'Kata kerja', 'terlanjur; sampai tuntas (kasual 〜てしまう)'],
  すぎる: ['すぎる', 'Kata kerja', 'terlalu... (〜すぎる); melewati'],
  過ぎる: ['すぎる', 'Kata kerja', 'melewati; terlalu...'],
  弾く: ['ひく', 'Kata kerja', 'memainkan (alat musik petik/piano)'],
  引く: ['ひく', 'Kata kerja', 'menarik; mencari di kamus'],
  押す: ['おす', 'Kata kerja', 'menekan; mendorong'],
  立つ: ['たつ', 'Kata kerja', 'berdiri'],
  座る: ['すわる', 'Kata kerja', 'duduk'],
  動く: ['うごく', 'Kata kerja', 'bergerak; berjalan (mesin)'],
  止まる: ['とまる', 'Kata kerja', 'berhenti'],
  止める: ['とめる', 'Kata kerja', 'menghentikan; memarkir'],
  泊まる: ['とまる', 'Kata kerja', 'menginap'],
  呼ぶ: ['よぶ', 'Kata kerja', 'memanggil'],
  答える: ['こたえる', 'Kata kerja', 'menjawab'],
  歌う: ['うたう', 'Kata kerja', 'menyanyi'],
  踊る: ['おどる', 'Kata kerja', 'menari'],
  描く: ['かく', 'Kata kerja', 'menggambar; melukis'],
  見える: ['みえる', 'Kata kerja', 'terlihat; tampak'],
  聞こえる: ['きこえる', 'Kata kerja', 'terdengar'],
  間違える: ['まちがえる', 'Kata kerja', 'melakukan kesalahan; keliru'],
  気をつける: ['きをつける', 'Kata kerja', 'berhati-hati'],
  ござる: ['ござる', 'Kata kerja', 'ada (sangat sopan: ございます)'],

  // Core adjectives (i & na)
  いい: ['いい', 'Kata sifat-i', 'baik; bagus'],
  よい: ['よい', 'Kata sifat-i', 'baik; bagus'],
  良い: ['よい', 'Kata sifat-i', 'baik; bagus'],
  悪い: ['わるい', 'Kata sifat-i', 'buruk; jelek; salah'],
  ない: ['ない', 'Kata sifat-i', 'tidak ada; tidak'],
  大きい: ['おおきい', 'Kata sifat-i', 'besar'],
  小さい: ['ちいさい', 'Kata sifat-i', 'kecil'],
  高い: ['たかい', 'Kata sifat-i', 'tinggi; mahal'],
  安い: ['やすい', 'Kata sifat-i', 'murah'],
  低い: ['ひくい', 'Kata sifat-i', 'rendah'],
  新しい: ['あたらしい', 'Kata sifat-i', 'baru'],
  古い: ['ふるい', 'Kata sifat-i', 'lama; tua (benda)'],
  長い: ['ながい', 'Kata sifat-i', 'panjang'],
  短い: ['みじかい', 'Kata sifat-i', 'pendek'],
  多い: ['おおい', 'Kata sifat-i', 'banyak'],
  少ない: ['すくない', 'Kata sifat-i', 'sedikit'],
  早い: ['はやい', 'Kata sifat-i', 'awal; cepat (waktu)'],
  速い: ['はやい', 'Kata sifat-i', 'cepat (kecepatan)'],
  遅い: ['おそい', 'Kata sifat-i', 'lambat; telat'],
  近い: ['ちかい', 'Kata sifat-i', 'dekat'],
  遠い: ['とおい', 'Kata sifat-i', 'jauh'],
  暑い: ['あつい', 'Kata sifat-i', 'panas (cuaca)'],
  熱い: ['あつい', 'Kata sifat-i', 'panas (benda/air)'],
  寒い: ['さむい', 'Kata sifat-i', 'dingin (cuaca)'],
  冷たい: ['つめたい', 'Kata sifat-i', 'dingin (benda/sikap)'],
  暖かい: ['あたたかい', 'Kata sifat-i', 'hangat'],
  涼しい: ['すずしい', 'Kata sifat-i', 'sejuk'],
  おいしい: ['おいしい', 'Kata sifat-i', 'enak; lezat'],
  美味しい: ['おいしい', 'Kata sifat-i', 'enak; lezat'],
  甘い: ['あまい', 'Kata sifat-i', 'manis'],
  辛い: ['からい', 'Kata sifat-i', 'pedas'],
  苦い: ['にがい', 'Kata sifat-i', 'pahit'],
  楽しい: ['たのしい', 'Kata sifat-i', 'menyenangkan; seru'],
  嬉しい: ['うれしい', 'Kata sifat-i', 'senang; gembira'],
  悲しい: ['かなしい', 'Kata sifat-i', 'sedih'],
  寂しい: ['さびしい', 'Kata sifat-i', 'kesepian'],
  怖い: ['こわい', 'Kata sifat-i', 'takut; menakutkan'],
  痛い: ['いたい', 'Kata sifat-i', 'sakit; nyeri'],
  眠い: ['ねむい', 'Kata sifat-i', 'mengantuk'],
  忙しい: ['いそがしい', 'Kata sifat-i', 'sibuk'],
  難しい: ['むずかしい', 'Kata sifat-i', 'sulit; susah'],
  易しい: ['やさしい', 'Kata sifat-i', 'mudah'],
  優しい: ['やさしい', 'Kata sifat-i', 'baik hati; lembut'],
  厳しい: ['きびしい', 'Kata sifat-i', 'ketat; keras; tegas'],
  面白い: ['おもしろい', 'Kata sifat-i', 'menarik; lucu'],
  つまらない: ['つまらない', 'Kata sifat-i', 'membosankan'],
  すごい: ['すごい', 'Kata sifat-i', 'hebat; luar biasa'],
  素晴らしい: ['すばらしい', 'Kata sifat-i', 'luar biasa; mengagumkan'],
  強い: ['つよい', 'Kata sifat-i', 'kuat'],
  弱い: ['よわい', 'Kata sifat-i', 'lemah'],
  明るい: ['あかるい', 'Kata sifat-i', 'terang; ceria'],
  暗い: ['くらい', 'Kata sifat-i', 'gelap; muram'],
  広い: ['ひろい', 'Kata sifat-i', 'luas'],
  狭い: ['せまい', 'Kata sifat-i', 'sempit'],
  重い: ['おもい', 'Kata sifat-i', 'berat'],
  軽い: ['かるい', 'Kata sifat-i', 'ringan'],
  若い: ['わかい', 'Kata sifat-i', 'muda'],
  美しい: ['うつくしい', 'Kata sifat-i', 'indah; cantik'],
  可愛い: ['かわいい', 'Kata sifat-i', 'imut; lucu'],
  かわいい: ['かわいい', 'Kata sifat-i', 'imut; lucu'],
  欲しい: ['ほしい', 'Kata sifat-i', 'ingin; menginginkan'],
  ほしい: ['ほしい', 'Kata sifat-i', 'ingin; menginginkan'],
  危ない: ['あぶない', 'Kata sifat-i', 'berbahaya'],
  珍しい: ['めずらしい', 'Kata sifat-i', 'langka; jarang'],
  恥ずかしい: ['はずかしい', 'Kata sifat-i', 'malu; memalukan'],
  羨ましい: ['うらやましい', 'Kata sifat-i', 'iri; membuat iri'],
  悔しい: ['くやしい', 'Kata sifat-i', 'kesal; menyesal'],
  詳しい: ['くわしい', 'Kata sifat-i', 'rinci; paham mendalam'],
  正しい: ['ただしい', 'Kata sifat-i', 'benar; tepat'],
  等しい: ['ひとしい', 'Kata sifat-i', 'setara; sama'],
  たまらない: ['たまらない', 'Kata sifat-i', 'tak tertahankan; sangat'],
  仕方ない: ['しかたない', 'Kata sifat-i', 'mau bagaimana lagi; tidak ada pilihan'],
  好き: ['すき', 'Kata sifat-na', 'suka; gemar'],
  嫌い: ['きらい', 'Kata sifat-na', 'tidak suka; benci'],
  いや: ['いや', 'Kata sifat-na', 'tidak mau; tidak menyenangkan'],
  嫌: ['いや', 'Kata sifat-na', 'tidak suka; enggan'],
  大好き: ['だいすき', 'Kata sifat-na', 'sangat suka'],
  上手: ['じょうず', 'Kata sifat-na', 'pandai; mahir'],
  下手: ['へた', 'Kata sifat-na', 'kurang pandai; payah'],
  得意: ['とくい', 'Kata sifat-na', 'mahir; bidang unggulan'],
  苦手: ['にがて', 'Kata sifat-na', 'lemah dalam; kurang suka'],
  元気: ['げんき', 'Kata sifat-na', 'sehat; bersemangat'],
  静か: ['しずか', 'Kata sifat-na', 'tenang; sunyi'],
  賑やか: ['にぎやか', 'Kata sifat-na', 'ramai; meriah'],
  綺麗: ['きれい', 'Kata sifat-na', 'cantik; bersih; rapi'],
  きれい: ['きれい', 'Kata sifat-na', 'cantik; bersih; rapi'],
  有名: ['ゆうめい', 'Kata sifat-na', 'terkenal'],
  親切: ['しんせつ', 'Kata sifat-na', 'ramah; baik hati'],
  便利: ['べんり', 'Kata sifat-na', 'praktis; nyaman'],
  不便: ['ふべん', 'Kata sifat-na', 'tidak praktis; merepotkan'],
  大切: ['たいせつ', 'Kata sifat-na', 'penting; berharga'],
  大事: ['だいじ', 'Kata sifat-na', 'penting; krusial'],
  重要: ['じゅうよう', 'Kata sifat-na', 'penting; utama'],
  必要: ['ひつよう', 'Kata sifat-na', 'perlu; dibutuhkan'],
  大丈夫: ['だいじょうぶ', 'Kata sifat-na', 'tidak apa-apa; aman'],
  簡単: ['かんたん', 'Kata sifat-na', 'mudah; sederhana'],
  複雑: ['ふくざつ', 'Kata sifat-na', 'rumit; kompleks'],
  大変: ['たいへん', 'Kata sifat-na', 'berat; melelahkan; sangat'],
  無理: ['むり', 'Kata sifat-na', 'mustahil; memaksakan diri'],
  暇: ['ひま', 'Kata sifat-na', 'senggang; luang'],
  自由: ['じゆう', 'Kata sifat-na', 'bebas'],
  安全: ['あんぜん', 'Kata sifat-na', 'aman'],
  危険: ['きけん', 'Kata sifat-na', 'berbahaya'],
  残念: ['ざんねん', 'Kata sifat-na', 'sayang sekali; mengecewakan'],
  不思議: ['ふしぎ', 'Kata sifat-na', 'aneh; ajaib; misterius'],
  特別: ['とくべつ', 'Kata sifat-na', 'istimewa; khusus'],
  普通: ['ふつう', 'Kata sifat-na', 'biasa; normal'],
  同じ: ['おなじ', 'Penentu nomina', 'sama'],
  別: ['べつ', 'Kata sifat-na', 'berbeda; terpisah'],
  色々: ['いろいろ', 'Kata sifat-na', 'bermacam-macam'],
  いろいろ: ['いろいろ', 'Kata sifat-na', 'bermacam-macam'],
  立派: ['りっぱ', 'Kata sifat-na', 'megah; mengagumkan; hebat'],
  真面目: ['まじめ', 'Kata sifat-na', 'serius; tekun; rajin'],
  熱心: ['ねっしん', 'Kata sifat-na', 'antusias; tekun'],
  丁寧: ['ていねい', 'Kata sifat-na', 'sopan; teliti'],
  失礼: ['しつれい', 'Kata sifat-na', 'tidak sopan; permisi'],
  邪魔: ['じゃま', 'Kata sifat-na', 'mengganggu; halangan'],
  無駄: ['むだ', 'Kata sifat-na', 'sia-sia; boros'],
  急: ['きゅう', 'Kata sifat-na', 'mendadak; tiba-tiba; curam'],
  確か: ['たしか', 'Kata sifat-na', 'pasti; kalau tidak salah'],

  // Adverbs & Conjunctions
  とても: ['とても', 'Kata keterangan', 'sangat'],
  すごく: ['すごく', 'Kata keterangan', 'sangat; luar biasa'],
  本当に: ['ほんとうに', 'Kata keterangan', 'sungguh; benar-benar'],
  少し: ['すこし', 'Kata keterangan', 'sedikit'],
  ちょっと: ['ちょっと', 'Kata keterangan', 'sedikit; sebentar'],
  もう少し: ['もうすこし', 'Kata keterangan', 'sedikit lagi'],
  たくさん: ['たくさん', 'Kata keterangan', 'banyak'],
  もっと: ['もっと', 'Kata keterangan', 'lebih lagi'],
  ずっと: ['ずっと', 'Kata keterangan', 'terus-menerus; jauh lebih'],
  いつも: ['いつも', 'Kata keterangan', 'selalu'],
  よく: ['よく', 'Kata keterangan', 'sering; dengan baik'],
  時々: ['ときどき', 'Kata keterangan', 'kadang-kadang'],
  たまに: ['たまに', 'Kata keterangan', 'sesekali'],
  あまり: ['あまり', 'Kata keterangan', 'tidak terlalu (+ negatif)'],
  ぜんぜん: ['ぜんぜん', 'Kata keterangan', 'sama sekali tidak (+ negatif)'],
  全然: ['ぜんぜん', 'Kata keterangan', 'sama sekali tidak (+ negatif)'],
  もう: ['もう', 'Kata keterangan', 'sudah; lagi'],
  まだ: ['まだ', 'Kata keterangan', 'masih; belum (+ negatif)'],
  すぐ: ['すぐ', 'Kata keterangan', 'segera; langsung'],
  すぐに: ['すぐに', 'Kata keterangan', 'segera; langsung'],
  急に: ['きゅうに', 'Kata keterangan', 'tiba-tiba'],
  突然: ['とつぜん', 'Kata keterangan', 'tiba-tiba; mendadak'],
  やっと: ['やっと', 'Kata keterangan', 'akhirnya (setelah susah payah)'],
  ついに: ['ついに', 'Kata keterangan', 'akhirnya'],
  だんだん: ['だんだん', 'Kata keterangan', 'lama-kelamaan; berangsur-angsur'],
  どんどん: ['どんどん', 'Kata keterangan', 'makin cepat; terus-menerus'],
  ますます: ['ますます', 'Kata keterangan', 'semakin'],
  たぶん: ['たぶん', 'Kata keterangan', 'mungkin; barangkali'],
  多分: ['たぶん', 'Kata keterangan', 'mungkin; barangkali'],
  きっと: ['きっと', 'Kata keterangan', 'pasti (keyakinan pembicara)'],
  必ず: ['かならず', 'Kata keterangan', 'pasti; wajib; tanpa gagal'],
  絶対: ['ぜったい', 'Kata keterangan', 'mutlak; pasti sekali'],
  もし: ['もし', 'Kata keterangan', 'kalau; seandainya'],
  まるで: ['まるで', 'Kata keterangan', 'bagaikan; persis seperti'],
  わざわざ: ['わざわざ', 'Kata keterangan', 'sengaja repot-repot'],
  わざと: ['わざと', 'Kata keterangan', 'dengan sengaja'],
  せっかく: ['せっかく', 'Kata keterangan', 'sudah susah-susah; mumpung'],
  やはり: ['やはり', 'Kata keterangan', 'ternyata benar; seperti dugaan'],
  やっぱり: ['やっぱり', 'Kata keterangan', 'ternyata benar (kasual)'],
  もちろん: ['もちろん', 'Kata keterangan', 'tentu saja'],
  とにかく: ['とにかく', 'Kata keterangan', 'pokoknya; bagaimanapun juga'],
  とりあえず: ['とりあえず', 'Kata keterangan', 'untuk sementara; dulu'],
  なかなか: ['なかなか', 'Kata keterangan', 'cukup...; tidak kunjung (+ negatif)'],
  ぜひ: ['ぜひ', 'Kata keterangan', 'sangat berharap; pastikan'],
  ちょうど: ['ちょうど', 'Kata keterangan', 'pas; tepat'],
  ほとんど: ['ほとんど', 'Kata keterangan', 'hampir semua; nyaris tidak'],
  大体: ['だいたい', 'Kata keterangan', 'kira-kira; sebagian besar'],
  全部: ['ぜんぶ', 'Kata benda', 'semuanya; seluruhnya'],
  すべて: ['すべて', 'Kata benda', 'semua; segala'],
  別に: ['べつに', 'Kata keterangan', 'tidak juga; biasa saja'],
  特に: ['とくに', 'Kata keterangan', 'terutama; khususnya'],
  実は: ['じつは', 'Kata keterangan', 'sebenarnya; sejujurnya'],
  つまり: ['つまり', 'Kata hubung', 'dengan kata lain; intinya'],
  だから: ['だから', 'Kata hubung', 'karena itu; makanya'],
  ですから: ['ですから', 'Kata hubung', 'oleh karena itu (sopan)'],
  しかし: ['しかし', 'Kata hubung', 'namun; akan tetapi'],
  でも: ['でも', 'Kata hubung', 'tetapi; tapi'],
  けれど: ['けれど', 'Kata hubung', 'tetapi; walaupun'],
  けど: ['けど', 'Kata hubung', 'tapi (kasual)'],
  それとも: ['それとも', 'Kata hubung', 'ataukah'],
  または: ['または', 'Kata hubung', 'atau (formal)'],
  そして: ['そして', 'Kata hubung', 'lalu; dan kemudian'],
  それから: ['それから', 'Kata hubung', 'setelah itu; selain itu'],
  それに: ['それに', 'Kata hubung', 'selain itu; lagi pula'],
  ところで: ['ところで', 'Kata hubung', 'ngomong-ngomong'],
  ところが: ['ところが', 'Kata hubung', 'namun ternyata'],
  それで: ['それで', 'Kata hubung', 'lalu; oleh karena itu'],
  それでは: ['それでは', 'Kata hubung', 'kalau begitu'],
  じゃあ: ['じゃあ', 'Kata hubung', 'kalau begitu; ya sudah'],
  まあ: ['まあ', 'Kata seru', 'yah; lumayanlah'],
  わっ: ['わっ', 'Kata seru', 'wah; kaget'],
  あっ: ['あっ', 'Kata seru', 'ah; oh'],
  えっ: ['えっ', 'Kata seru', 'eh; hah'],
  おっ: ['おっ', 'Kata seru', 'wah; oh'],
  うっ: ['うっ', 'Kata seru', 'aduh; ugh'],
  お: ['お', 'Awalan', 'awalan sopan/penghalus (お〜)'],
  ご: ['ご', 'Awalan', 'awalan sopan untuk kata serapan kanji (ご〜)'],
};

// Extra clean English -> Indonesian lookup for common JMdict glosses
const EXTRA_EN_ID = {
  'to do': 'melakukan',
  'to go': 'pergi',
  'to come': 'datang',
  'to see': 'melihat',
  'to look': 'melihat',
  'to watch': 'menonton',
  'to hear': 'mendengar',
  'to listen': 'mendengarkan',
  'to speak': 'berbicara',
  'to talk': 'mengobrol',
  'to say': 'mengatakan',
  'to read': 'membaca',
  'to write': 'menulis',
  'to eat': 'makan',
  'to drink': 'minum',
  'to buy': 'membeli',
  'to sell': 'menjual',
  'to make': 'membuat',
  'to use': 'menggunakan',
  'to hold': 'memegang',
  'to take': 'mengambil',
  'to wait': 'menunggu',
  'to meet': 'bertemu',
  'to know': 'mengetahui',
  'to understand': 'mengerti',
  'to think': 'berpikir',
  'to remember': 'mengingat',
  'to forget': 'lupa',
  'to start': 'memulai',
  'to begin': 'memulai',
  'to end': 'berakhir',
  'to finish': 'menyelesaikan',
  'to continue': 'melanjutkan',
  'to stop': 'berhenti',
  'to sleep': 'tidur',
  'to wake up': 'bangun',
  'to work': 'bekerja',
  'to play': 'bermain',
  'to walk': 'berjalan',
  'to run': 'berlari',
  'to swim': 'berenang',
  'to enter': 'masuk',
  'to leave': 'meninggalkan',
  'to open': 'membuka',
  'to close': 'menutup',
  'to teach': 'mengajar',
  'to learn': 'belajar',
  'to study': 'belajar',
  'to give': 'memberi',
  'to receive': 'menerima',
  'to lend': 'meminjamkan',
  'to borrow': 'meminjam',
  'to return': 'kembali; mengembalikan',
  'to send': 'mengirim',
  'to arrive': 'tiba',
  'to wear': 'memakai',
  'to wash': 'mencuci',
  'to cut': 'memotong',
  'to pay': 'membayar',
  'to ask': 'bertanya; meminta',
  'to help': 'membantu',
  'to protect': 'melindungi',
  'to believe': 'percaya',
  'to decide': 'memutuskan',
  'to choose': 'memilih',
  'to change': 'mengubah; berubah',
  'to increase': 'bertambah',
  'to decrease': 'berkurang',
  'to rise': 'naik',
  'to fall': 'jatuh; turun',
  'to laugh': 'tertawa',
  'to cry': 'menangis',
  'to get angry': 'marah',
  'to praise': 'memuji',
  'to scold': 'memarahi',
  'to invite': 'mengajak; mengundang',
  'to refuse': 'menolak',
  'to apologize': 'meminta maaf',
  'to forgive': 'memaafkan',
  'to steal': 'mencuri',
  'to break': 'merusak; pecah',
  'to fix': 'memperbaiki',
  'to die': 'mati; meninggal',
  'to live': 'hidup; tinggal',
  'to hurry': 'bergegas',
  'to win': 'menang',
  'to lose': 'kalah; kehilangan',
  'to search': 'mencari',
  'to find': 'menemukan',
  'to check': 'memeriksa',
  'to compare': 'membandingkan',
  'to remain': 'tersisa',
  'to stand': 'berdiri',
  'to sit': 'duduk',
  'to move': 'bergerak',
  'to call': 'memanggil',
  'to answer': 'menjawab',
  'to sing': 'menyanyi',
  'to dance': 'menari',
  'to draw': 'menggambar',
  'to try': 'mencoba',
  'to become': 'menjadi',
  'to put': 'meletakkan',
  'to push': 'mendorong',
  'to pull': 'menarik',
  'to throw': 'melempar',
  'to catch': 'menangkap',
  'to carry': 'membawa',
  'to drop': 'menjatuhkan',
  'to pick up': 'memungut; menjemput',
  'to bring': 'membawa',
  'to save': 'menyelamatkan; menabung',
  'to spend': 'menghabiskan',
  'to build': 'membangun',
  'to grow': 'tumbuh',
  'to cook': 'memasak',
  'to clean': 'membersihkan',
  'to drive': 'mengemudi',
  'to ride': 'mengendarai; naik',
  'to fly': 'terbang',
  'to jump': 'melompat',
  'to climb': 'mendaki; memanjat',
  'to cross': 'menyeberang',
  'to turn': 'berbelok; memutar',
  'to pass': 'melewati; lulus',
  'to fail': 'gagal',
  'to succeed': 'berhasil',
  'to practice': 'berlatih',
  'to prepare': 'mempersiapkan',
  'to explain': 'menjelaskan',
  'to promise': 'berjanji',
  'to hope': 'berharap',
  'to wish': 'berharap',
  'to worry': 'khawatir',
  'to enjoy': 'menikmati',
  'to love': 'mencintai',
  'to hate': 'membenci',
  'to like': 'menyukai',
  'to want': 'menginginkan',
  'to need': 'membutuhkan',
  'to feel': 'merasakan',
  'to notice': 'menyadari',
  'to realize': 'menyadari',
  'to expect': 'mengharapkan',
  'to plan': 'merencanakan',
  'to agree': 'setuju',
  'to oppose': 'menentang',
  'to support': 'mendukung',
  'to join': 'bergabung',
  'to participate': 'berpartisipasi',
  'to attend': 'menghadiri',
  'to graduate': 'lulus',
  'to marry': 'menikah',
  'to travel': 'bepergian',
  'to rest': 'beristirahat',
  'to recover': 'pulih; sembuh',
  'to suffer': 'menderita',
  'to regret': 'menyesal',
  'to complain': 'mengeluh',
  'to hide': 'bersembunyi; menyembunyikan',
  'to show': 'menunjukkan',
  'to tell': 'memberi tahu',
  'to report': 'melaporkan',
  'to contact': 'menghubungi',
  'to consult': 'berkonsultasi',
  'to introduce': 'memperkenalkan',
  'to reserve': 'memesan',
  'to cancel': 'membatalkan',
  'to confirm': 'memastikan',
  'to solve': 'memecahkan',
  'to research': 'meneliti',
  'to investigate': 'menyelidiki',
  'to express': 'mengungkapkan',
  'to communicate': 'berkomunikasi',
  'to translate': 'menerjemahkan',
  'to record': 'merekam; mencatat',
  'to collect': 'mengumpulkan',
  'to gather': 'berkumpul',
  'to divide': 'membagi',
  'to share': 'berbagi',
  'to exchange': 'bertukar',
  'to replace': 'menggantikan',
  'to repair': 'memperbaiki',
  'to burn': 'membakar; terbakar',
  'to melt': 'mencair',
  'to freeze': 'membeku',
  'to dry': 'mengeringkan; kering',
  'to wet': 'membasahi',
  'to shine': 'bersinar',
  'to bloom': 'mekar',
  'to smell': 'berbau; mencium bau',
  'to taste': 'mencicipi',
  'to touch': 'menyentuh',
  'to hit': 'memukul; menabrak',
  'to kick': 'menendang',
  'to bite': 'menggigit',
  'to breathe': 'bernapas',
  'to smile': 'tersenyum',
  'to shout': 'berteriak',
  'to whisper': 'berbisik',
  'to knock': 'mengetuk',
  'to ring': 'berdering',
  'to shine': 'bersinar',
  person: 'orang',
  people: 'orang-orang',
  human: 'manusia',
  child: 'anak',
  student: 'pelajar',
  teacher: 'guru',
  friend: 'teman',
  family: 'keluarga',
  father: 'ayah',
  mother: 'ibu',
  brother: 'saudara laki-laki',
  sister: 'saudara perempuan',
  husband: 'suami',
  wife: 'istri',
  doctor: 'dokter',
  police: 'polisi',
  customer: 'pelanggan',
  guest: 'tamu',
  company: 'perusahaan',
  school: 'sekolah',
  university: 'universitas',
  hospital: 'rumah sakit',
  station: 'stasiun',
  airport: 'bandara',
  library: 'perpustakaan',
  park: 'taman',
  house: 'rumah',
  room: 'kamar; ruangan',
  city: 'kota',
  town: 'kota kecil',
  village: 'desa',
  country: 'negara',
  world: 'dunia',
  nature: 'alam',
  mountain: 'gunung',
  river: 'sungai',
  sea: 'laut',
  ocean: 'samudra',
  sky: 'langit',
  sun: 'matahari',
  moon: 'bulan',
  star: 'bintang',
  cloud: 'awan',
  rain: 'hujan',
  snow: 'salju',
  wind: 'angin',
  weather: 'cuaca',
  season: 'musim',
  spring: 'musim semi',
  summer: 'musim panas',
  autumn: 'musim gugur',
  winter: 'musim dingin',
  water: 'air',
  fire: 'api',
  earth: 'bumi; tanah',
  air: 'udara',
  light: 'cahaya',
  sound: 'suara; bunyi',
  voice: 'suara',
  color: 'warna',
  flower: 'bunga',
  tree: 'pohon',
  forest: 'hutan',
  animal: 'hewan',
  bird: 'burung',
  fish: 'ikan',
  dog: 'anjing',
  cat: 'kucing',
  food: 'makanan',
  drink: 'minuman',
  meal: 'makanan; santapan',
  rice: 'nasi; beras',
  bread: 'roti',
  meat: 'daging',
  vegetable: 'sayuran',
  fruit: 'buah',
  tea: 'teh',
  coffee: 'kopi',
  milk: 'susu',
  salt: 'garam',
  sugar: 'gula',
  medicine: 'obat',
  money: 'uang',
  price: 'harga',
  cost: 'biaya',
  salary: 'gaji',
  time: 'waktu',
  day: 'hari',
  week: 'minggu',
  month: 'bulan',
  year: 'tahun',
  hour: 'jam',
  minute: 'menit',
  second: 'detik',
  morning: 'pagi',
  noon: 'siang',
  afternoon: 'sore',
  evening: 'malam',
  night: 'malam',
  today: 'hari ini',
  tomorrow: 'besok',
  yesterday: 'kemarin',
  future: 'masa depan',
  past: 'masa lalu',
  present: 'sekarang',
  work: 'pekerjaan',
  job: 'pekerjaan',
  meeting: 'rapat',
  business: 'bisnis',
  study: 'belajar',
  exam: 'ujian',
  test: 'tes; ujian',
  homework: 'PR; tugas',
  class: 'kelas',
  lesson: 'pelajaran',
  question: 'pertanyaan',
  answer: 'jawaban',
  language: 'bahasa',
  word: 'kata',
  meaning: 'arti; makna',
  sentence: 'kalimat',
  book: 'buku',
  newspaper: 'koran',
  magazine: 'majalah',
  letter: 'surat',
  dictionary: 'kamus',
  paper: 'kertas',
  pen: 'pulpen',
  pencil: 'pensil',
  phone: 'telepon',
  computer: 'komputer',
  internet: 'internet',
  movie: 'film',
  music: 'musik',
  song: 'lagu',
  picture: 'gambar; foto',
  photo: 'foto',
  sport: 'olahraga',
  game: 'permainan',
  match: 'pertandingan',
  hobby: 'hobi',
  travel: 'perjalanan',
  trip: 'perjalanan',
  vacation: 'liburan',
  holiday: 'hari libur',
  plan: 'rencana',
  schedule: 'jadwal',
  promise: 'janji',
  dream: 'mimpi',
  goal: 'tujuan',
  purpose: 'tujuan',
  reason: 'alasan',
  cause: 'penyebab',
  result: 'hasil',
  effect: 'dampak',
  problem: 'masalah',
  trouble: 'kesulitan',
  mistake: 'kesalahan',
  failure: 'kegagalan',
  success: 'keberhasilan',
  effort: 'usaha',
  practice: 'latihan',
  experience: 'pengalaman',
  knowledge: 'pengetahuan',
  information: 'informasi',
  news: 'berita',
  opinion: 'pendapat',
  idea: 'ide; gagasan',
  feeling: 'perasaan',
  heart: 'hati',
  mind: 'pikiran',
  body: 'tubuh',
  health: 'kesehatan',
  illness: 'penyakit',
  disease: 'penyakit',
  accident: 'kecelakaan',
  danger: 'bahaya',
  safety: 'keamanan',
  rule: 'aturan',
  law: 'hukum',
  society: 'masyarakat',
  culture: 'budaya',
  history: 'sejarah',
  economy: 'ekonomi',
  politics: 'politik',
  science: 'sains; ilmu pengetahuan',
  technology: 'teknologi',
  environment: 'lingkungan',
  life: 'kehidupan',
  death: 'kematian',
  love: 'cinta',
  peace: 'perdamaian',
  war: 'perang',
  truth: 'kebenaran',
  fact: 'fakta',
  lie: 'kebohongan',
  secret: 'rahasia',
  chance: 'kesempatan',
  opportunity: 'peluang',
  choice: 'pilihan',
  decision: 'keputusan',
  difference: 'perbedaan',
  relationship: 'hubungan',
  situation: 'situasi',
  condition: 'kondisi',
  state: 'keadaan',
  place: 'tempat',
  direction: 'arah',
  distance: 'jarak',
  speed: 'kecepatan',
  size: 'ukuran',
  number: 'angka; jumlah',
  amount: 'jumlah',
  part: 'bagian',
  whole: 'keseluruhan',
  beginning: 'awal',
  end: 'akhir',
  middle: 'tengah',
  top: 'atas; puncak',
  bottom: 'bawah',
  front: 'depan',
  back: 'belakang',
  left: 'kiri',
  right: 'kanan',
  inside: 'dalam',
  outside: 'luar',
  good: 'baik; bagus',
  bad: 'buruk',
  big: 'besar',
  large: 'besar',
  small: 'kecil',
  little: 'kecil; sedikit',
  high: 'tinggi',
  tall: 'tinggi',
  low: 'rendah',
  short: 'pendek',
  long: 'panjang',
  wide: 'lebar; luas',
  narrow: 'sempit',
  thick: 'tebal',
  thin: 'tipis; kurus',
  heavy: 'berat',
  light: 'ringan; terang',
  hard: 'keras; sulit',
  soft: 'lembut; lunak',
  hot: 'panas',
  warm: 'hangat',
  cool: 'sejuk; keren',
  cold: 'dingin',
  new: 'baru',
  old: 'lama; tua',
  young: 'muda',
  fast: 'cepat',
  quick: 'cepat',
  slow: 'lambat',
  early: 'awal; cepat',
  late: 'terlambat',
  near: 'dekat',
  far: 'jauh',
  easy: 'mudah',
  simple: 'sederhana',
  difficult: 'sulit',
  complex: 'rumit',
  important: 'penting',
  necessary: 'perlu',
  useful: 'berguna',
  convenient: 'praktis',
  dangerous: 'berbahaya',
  safe: 'aman',
  happy: 'bahagia; senang',
  sad: 'sedih',
  angry: 'marah',
  afraid: 'takut',
  scary: 'menakutkan',
  fun: 'menyenangkan',
  enjoyable: 'menyenangkan',
  interesting: 'menarik',
  boring: 'membosankan',
  delicious: 'lezat; enak',
  sweet: 'manis',
  spicy: 'pedas',
  bitter: 'pahit',
  sour: 'asam',
  salty: 'asin',
  beautiful: 'indah; cantik',
  pretty: 'cantik',
  cute: 'imut; lucu',
  clean: 'bersih',
  dirty: 'kotor',
  quiet: 'tenang; sunyi',
  noisy: 'berisik',
  busy: 'sibuk',
  free: 'bebas; gratis; luang',
  famous: 'terkenal',
  popular: 'populer',
  kind: 'baik hati; ramah',
  polite: 'sopan',
  strict: 'ketat; tegas',
  strong: 'kuat',
  weak: 'lemah',
  bright: 'terang',
  dark: 'gelap',
  correct: 'benar; tepat',
  wrong: 'salah',
  same: 'sama',
  different: 'berbeda',
  special: 'istimewa',
  normal: 'biasa',
  common: 'umum',
  rare: 'langka',
  strange: 'aneh',
  possible: 'mungkin',
  impossible: 'mustahil',
  certain: 'pasti',
  clear: 'jelas',
  natural: 'alami; wajar',
  real: 'nyata',
  true: 'benar',
  false: 'palsu; salah',
  rich: 'kaya',
  poor: 'miskin',
  expensive: 'mahal',
  cheap: 'murah',
  full: 'penuh',
  empty: 'kosong',
  open: 'terbuka',
  closed: 'tertutup',
  ready: 'siap',
  tired: 'lelah',
  sleepy: 'mengantuk',
  hungry: 'lapar',
  thirsty: 'haus',
  sick: 'sakit',
  healthy: 'sehat',
  always: 'selalu',
  often: 'sering',
  sometimes: 'kadang-kadang',
  never: 'tidak pernah',
  already: 'sudah',
  still: 'masih',
  yet: 'belum',
  soon: 'segera',
  immediately: 'segera',
  suddenly: 'tiba-tiba',
  gradually: 'berangsur-angsur',
  finally: 'akhirnya',
  probably: 'mungkin',
  maybe: 'mungkin',
  definitely: 'pasti',
  really: 'sungguh',
  very: 'sangat',
  quite: 'cukup',
  rather: 'agak',
  too: 'terlalu; juga',
  only: 'hanya',
  just: 'hanya; baru saja',
  almost: 'hampir',
  about: 'kira-kira; tentang',
  together: 'bersama',
  alone: 'sendirian',
  especially: 'terutama',
  actually: 'sebenarnya',
  therefore: 'oleh karena itu',
  however: 'namun',
  although: 'meskipun',
  because: 'karena',
};

// Build EN -> ID map from Wiktionary dump + EXTRA_EN_ID
const enToId = new Map();
for (const [en, id] of Object.entries(EXTRA_EN_ID)) {
  enToId.set(en, [id]);
}

const enIdPath = path.join(SCRATCH_DIR, 'en-id-term_bank_1.json');
if (fs.existsSync(enIdPath)) {
  const raw = JSON.parse(fs.readFileSync(enIdPath, 'utf8'));
  for (const row of raw) {
    const idWord = row[0];
    if (!idWord || idWord.length > 28 || /[\[\]{}|<>?0-9]/.test(idWord)) continue;
    const defs = row[5] || [];
    for (const d of defs) {
      const clean = d
        .replace(/\{[^}]*\}/g, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/\[[^\]]*\]/g, '');
      for (const part of clean.split(/[;,/]/)) {
        const en = part.trim().toLowerCase();
        const enNoTo = en.replace(/^to\s+/, '');
        for (const key of [en, enNoTo]) {
          if (key.length >= 2 && key.length <= 28) {
            if (!enToId.has(key)) enToId.set(key, []);
            const arr = enToId.get(key);
            if (arr.length < 2 && !arr.includes(idWord)) arr.push(idWord);
          }
        }
      }
    }
  }
}

// Index JMdict-common prioritizing common entries and matching POS
const jmPath = path.join(SCRATCH_DIR, 'jmdict', 'jmdict-eng-common-3.6.2.json');
const jmData = JSON.parse(fs.readFileSync(jmPath, 'utf8'));

function mapJmPos(posList = []) {
  for (const p of posList) {
    if (p.startsWith('v')) return 'Kata kerja';
    if (p === 'adj-i' || p === 'adj-ix') return 'Kata sifat-i';
    if (p === 'adj-na') return 'Kata sifat-na';
    if (p === 'adv' || p === 'adv-to') return 'Kata keterangan';
    if (p === 'conj') return 'Kata hubung';
    if (p === 'int') return 'Kata seru';
    if (p === 'pn') return 'Kata ganti';
    if (p === 'prt') return 'Partikel';
    if (p === 'pref') return 'Awalan';
    if (p === 'suf') return 'Akhiran';
    if (p.startsWith('n')) return 'Kata benda';
  }
  return 'Kosakata';
}

function scoreJmWordForKey(w, key, isKanaKey) {
  let score = 0;
  const hasCommonK = w.kanji.some((k) => k.text === key && k.common);
  const hasCommonR = w.kana.some((k) => k.text === key && k.common);
  if (hasCommonK || hasCommonR) score += 50;
  const uk = w.sense.some((s) => s.misc?.includes('uk'));
  if (isKanaKey && uk) score += 40;
  if (isKanaKey && w.kanji.length === 0) score += 30;
  if (!isKanaKey && w.kanji[0]?.text === key) score += 25;
  const firstPos = w.sense[0]?.partOfSpeech?.[0] || '';
  if (firstPos === 'suf' || firstPos === 'pref') score -= 35;
  return score;
}

const jmByKey = new Map();
for (const w of jmData.words) {
  const reading = w.kana[0]?.text || '';
  const glosses = w.sense
    .slice(0, 2)
    .flatMap((s) => s.gloss.slice(0, 3).map((g) => g.text))
    .slice(0, 4);
  const pos = mapJmPos(w.sense[0]?.partOfSpeech);
  const entry = {
    kanji: w.kanji[0]?.text || reading,
    reading,
    pos,
    glosses,
  };

  for (const k of w.kanji) {
    const sc = scoreJmWordForKey(w, k.text, false);
    const prev = jmByKey.get(k.text);
    if (!prev || sc > prev.score) jmByKey.set(k.text, { score: sc, entry });
  }
  for (const k of w.kana) {
    const sc = scoreJmWordForKey(w, k.text, true);
    const prev = jmByKey.get(k.text);
    if (!prev || sc > prev.score) jmByKey.set(k.text, { score: sc, entry });
  }
}

const OVERRIDES_PATH = path.join(ROOT, 'scripts', 'vocab-id-overrides.json');
const overridesByLemma = fs.existsSync(OVERRIDES_PATH)
  ? JSON.parse(fs.readFileSync(OVERRIDES_PATH, 'utf8'))
  : {};
const DUMP_FALLBACKS = process.argv.includes('--dump-fallbacks');
const fallbackRecords = {};

function translateGlossesToId(glosses, lemma) {
  if (lemma && overridesByLemma[lemma]) {
    return { meaning: overridesByLemma[lemma], isFallback: false };
  }
  const idHits = [];
  for (const rawG of glosses) {
    const clean = rawG
      .toLowerCase()
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/^(one's|a|an|the)\s+/g, '')
      .trim();
    const noTo = clean.replace(/^to\s+/, '');
    const candidates = [clean, noTo, ...noTo.split(/,\s*/)];
    for (const c of candidates) {
      if (enToId.has(c)) {
        for (const idW of enToId.get(c)) {
          if (!idHits.includes(idW) && idHits.length < 3) idHits.push(idW);
        }
      }
    }
  }
  if (idHits.length > 0) {
    return { meaning: idHits.join('; '), isFallback: false };
  }
  // Clean English fallback if no Indonesian match exists
  const enText = glosses
    .slice(0, 2)
    .map((g) => g.replace(/\s*\([^)]*\)/g, '').trim())
    .filter(Boolean)
    .join('; ');
  return { meaning: enText, isFallback: true };
}

function conjugateNote(tok) {
  const cf = tok.conjugated_form || '';
  if (!cf || cf === '*' || cf === '基本形') return '';
  if (cf.includes('未然')) return 'bentuk negatif/dasar';
  if (cf.includes('連用タ接続') || cf.includes('連用')) return 'bentuk sambung';
  if (cf.includes('仮定')) return 'bentuk pengandaian';
  if (cf.includes('命令')) return 'bentuk perintah';
  return '';
}

kuromoji
  .builder({ dicPath: path.join(ROOT, 'node_modules/kuromoji/dict') })
  .build((err, tokenizer) => {
    if (err) throw err;

    const words = {}; // lemma -> [reading, pos, meaning]
    const forms = {}; // surface -> [lemma, formNote?]

    let idTranslated = 0;
    let fallbackCount = 0;

    function registerLemma(lemma, tokReading, tokPos) {
      if (words[lemma]) return true;

      if (CORE_JA_ID[lemma]) {
        words[lemma] = CORE_JA_ID[lemma];
        idTranslated++;
        return true;
      }

      const jmHit = jmByKey.get(lemma);
      if (jmHit) {
        const reading = kataToHira(jmHit.entry.reading || tokReading || lemma);
        const { meaning, isFallback } = translateGlossesToId(jmHit.entry.glosses, lemma);
        if (meaning) {
          if (isFallback) {
            fallbackRecords[lemma] = meaning;
          }
          words[lemma] = [reading, jmHit.entry.pos || POS_LABEL_ID[tokPos] || 'Kosakata', meaning];
          idTranslated++;
          return true;
        }
      }

      // Check potential verb pattern (e.g. 行ける -> 行く, 話せる -> 話す, 読める -> 読む)
      if (tokPos === '動詞' && lemma.endsWith('える') || (tokPos === '動詞' && /[けげせてねべめれ]る$/.test(lemma))) {
        const eToU = {
          け: 'く',
          げ: 'ぐ',
          せ: 'す',
          て: 'つ',
          ね: 'ぬ',
          べ: 'ぶ',
          め: 'む',
          れ: 'る',
          え: 'う',
        };
        const pre = lemma.slice(0, -2);
        const eChar = lemma.slice(-2, -1);
        const baseCand = pre + (eToU[eChar] || '');
        if (baseCand !== lemma && (CORE_JA_ID[baseCand] || jmByKey.has(baseCand))) {
          registerLemma(baseCand, '', '動詞');
          const baseEntry = words[baseCand];
          if (baseEntry) {
            const potReading =
              baseEntry[0].length >= 2
                ? `${baseEntry[0].slice(0, -1)}${eChar}る`
                : kataToHira(tokReading || lemma);
            words[lemma] = [
              potReading,
              'Kata kerja (potensial)',
              `bisa ${baseEntry[2].split(';')[0]} (dari ${baseCand})`,
            ];
            idTranslated++;
            return true;
          }
        }
      }

      // Polite prefix お〜 / ご〜
      if ((lemma.startsWith('お') || lemma.startsWith('ご')) && lemma.length >= 2) {
        const stripped = lemma.slice(1);
        if (CORE_JA_ID[stripped] || jmByKey.has(stripped)) {
          registerLemma(stripped, '', '名詞');
          const baseEntry = words[stripped];
          if (baseEntry) {
            words[lemma] = [
              lemma[0] + baseEntry[0],
              baseEntry[1],
              `${baseEntry[2]} (bentuk sopan)`,
            ];
            idTranslated++;
            return true;
          }
        }
      }

      fallbackCount++;
      return false;
    }

    for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
      const arr = JSON.parse(
        fs.readFileSync(path.join(LEVELS_DIR, `${lv}.json`), 'utf8'),
      );
      for (const entry of arr) {
        for (const s of [...entry.immersionScenes, ...entry.examples]) {
          const toks = tokenizer.tokenize(s.plainText);
          for (let i = 0; i < toks.length; i++) {
            const t = toks[i];
            if (['記号', 'フィラー'].includes(t.pos)) continue;
            // Skip standalone single-char grammatical particles unless they are content words
            if (t.pos === '助詞' || t.pos === '助動詞') continue;
            const surface = t.surface_form;
            const lemma =
              t.basic_form && t.basic_form !== '*' ? t.basic_form : surface;
            if (!lemma.trim() || !/[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf]/.test(lemma)) {
              continue;
            }
            // Skip tiny 1-kana noisy fragments unless in CORE_JA_ID
            if (
              lemma.length === 1 &&
              /^[\u3040-\u309f]$/.test(lemma) &&
              !CORE_JA_ID[lemma]
            ) {
              continue;
            }

            const ok = registerLemma(lemma, t.reading, t.pos);
            if (!ok) continue;

            // Also capture conjugated surface forms (including verb + causative/passive/past suffixes!)
            if (surface !== lemma && surface.length >= 1) {
              // Check if followed by auxiliary (させる/られる/た/ない/ます) to register compound conjugated surface too!
              let compound = surface;
              let formTags = [];
              let j = i + 1;
              while (j < toks.length && j <= i + 3) {
                const nxt = toks[j];
                if (nxt.pos === '助動詞' || (nxt.pos === '動詞' && nxt.pos_detail_1 === '接尾')) {
                  compound += nxt.surface_form;
                  const nb = nxt.basic_form;
                  if (nb === 'せる' || nb === 'させる') formTags.push('kausatif');
                  else if (nb === 'れる' || nb === 'られる') formTags.push('pasif/potensial');
                  else if (nb === 'たい') formTags.push('ingin');
                  else if (nb === 'ない' || nb === 'ぬ') formTags.push('negatif');
                  else if (nb === 'た') formTags.push('lampau');
                  else if (nb === 'ます') formTags.push('sopan');
                  j++;
                } else if (nxt.pos === '助詞' && (nxt.surface_form === 'て' || nxt.surface_form === 'で')) {
                  compound += nxt.surface_form;
                  formTags.push('bentuk-te');
                  j++;
                } else {
                  break;
                }
              }

              if (compound !== surface && compound !== lemma && compound.length <= 12) {
                if (!forms[compound]) {
                  const uniqueTags = [...new Set(formTags)].join(', ');
                  forms[compound] = uniqueTags ? [lemma, uniqueTags] : [lemma];
                }
              }
              if (
                !forms[surface] &&
                surface.length >= 2 &&
                !CORE_JA_ID[surface] &&
                !/^[\u3040-\u309f]っ$/.test(surface)
              ) {
                const note = conjugateNote(t);
                forms[surface] = note ? [lemma, note] : [lemma];
              }
            }
          }
        }
      }
    }

    const payload = {
      generatedAt: new Date().toISOString(),
      wordCount: Object.keys(words).length,
      formCount: Object.keys(forms).length,
      words,
      forms,
    };

    fs.writeFileSync(OUT_PATH, JSON.stringify(payload), 'utf8');
    const sizeKb = Math.round(fs.statSync(OUT_PATH).size / 1024);
    const fbCount = Object.keys(fallbackRecords).length;
    console.log(
      `Vocab dictionary written: ${payload.wordCount} words, ${payload.formCount} conjugated forms (${sizeKb} KB). Missed lemmas: ${fallbackCount}, English fallbacks: ${fbCount}`,
    );
    if (DUMP_FALLBACKS) {
      const dumpPath = path.join(SCRATCH_DIR, 'vocab-fallbacks.json');
      fs.writeFileSync(dumpPath, JSON.stringify(fallbackRecords, null, 2), 'utf8');
      console.log(`Dumped ${fbCount} English fallbacks to ${dumpPath}`);
    }

    // Sanity print on key test words
    for (const probe of ['こと', '私', '人', 'よう', '先生', '作文', '書く', '褒める', '嬉しい', 'ライバル', '行ける', '頑張る']) {
      console.log(' ', probe, '->', words[probe]);
    }
    for (const f of ['書かせた', '褒められる', '誘われた', '食べさせたい', '読めます']) {
      console.log('  form', f, '->', forms[f]);
    }
  });
