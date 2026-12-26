import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const INDEX_PATH = path.join(ROOT, 'public', 'data', 'index.json');
const LEVELS_DIR = path.join(ROOT, 'public', 'data', 'levels');
const OUT_PATH = path.join(ROOT, 'public', 'data', 'mindmap.json');

const indexData = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
const validIds = new Set(indexData.items.map((item) => item.id));
const itemById = new Map(indexData.items.map((item) => [item.id, item]));

const allEntries = [];
for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
  const arr = JSON.parse(
    fs.readFileSync(path.join(LEVELS_DIR, `${lv}.json`), 'utf8'),
  );
  allEntries.push(...arr);
}

/**
 * 30 keluarga korelasi & pembeda bunpou JLPT N5–N1.
 */
const CLUSTERS = [
  {
    id: 'conditional',
    title: 'Pengandaian & Syarat (と・ば・たら・なら)',
    shortTitle: 'Pengandaian',
    tone: 'green',
    summary:
      'Keempat pengandaian dasar (〜たら, 〜ば, 〜と, 〜なら) hingga variasi N3–N1 sama-sama berarti "kalau/jika", tetapi berbeda pada tingkat kepastian, nuansa nasihat, urutan waktu, dan akibat otomatis.',
    keyDifferences: [
      '〜と (N5): akibat otomatis/alami (mesin, arah jalan, kebiasaan) — belakangnya TIDAK boleh perintah/ajakan/keinginan.',
      '〜たら (N5): paling serbaguna & konkret ("setelah/kalau A beres, B terjadi"), aman untuk perintah, ajakan, maupun masa lalu tunggal.',
      '〜ば (N4 条件形): fokus pada syarat teoretis agar hasil B tercapai ("kalau A terpenuhi, maka B"); sering berpasangan dengan kata tanya (どうすればいい).',
      '〜なら (N4): menanggapi topik/info yang baru disebut lawan bicara ("kalau soal A itu, sebaiknya..."). Urutan waktu B bisa lebih dulu dari A.',
    ],
    nodes: [
      {
        id: 'n5-082',
        role: 'Syarat paling serbaguna & urutan waktu',
        relationLabel: 'Pusat syarat harian',
        diffNote:
          'Dipakai untuk kejadian pasti di masa depan ("nanti setelah A...") atau situasi konkret; kalimat belakang bebas memakai ajakan/perintah.',
      },
      {
        id: 'n5-083',
        role: 'Pengandaian eksplisit dengan もし',
        relationLabel: 'Hipotetis + もし',
        diffNote:
          'Menambahkan penegasan "seandainya..." di depan 〜たら untuk situasi yang belum tentu terjadi.',
      },
      {
        id: 'n4-034',
        role: 'Syarat logis agar hasil B terwujud',
        relationLabel: 'Syarat teoretis (〜ば)',
        diffNote:
          'Fokus pada hubungan syarat → hasil (peribahasa, aturan umum). Tidak dipakai untuk satu kejadian kebetulan di masa lampau.',
      },
      {
        id: 'n5-076',
        role: 'Akibat otomatis begitu kondisi A terpenuhi',
        relationLabel: 'Akibat otomatis (〜と)',
        diffNote:
          'Hasil B terjadi pasti secara alami/mekanis (tombol, musim, petunjuk arah). Dilarang diikuti kalimat perintah atau ajakan.',
      },
      {
        id: 'n4-033',
        role: 'Menanggapi topik / saran terkait N',
        relationLabel: 'Respons topik (〜なら)',
        diffNote:
          'Mengambil informasi dari lawan bicara lalu memberi saran/komentar yang sesuai. Kejadian B sering dilakukan sebelum A.',
      },
      {
        id: 'n4-031',
        role: 'Meminta petunjuk atau solusi',
        relationLabel: 'Tanya saran (〜ば)',
        diffNote:
          'Bentuk tanya baku "sebaiknya saya harus bagaimana / ke mana?".',
      },
      {
        id: 'n4-066',
        role: 'Syarat situasional / skenario darurat',
        relationLabel: 'Jika terjadi kasus',
        diffNote:
          'Menandai skenario khusus seperti aturan kantor, panduan darurat, atau kasus pengecualian.',
      },
      {
        id: 'n3-sou-042',
        role: 'Asumsi hipotetis penuh',
        relationLabel: 'Andaikan (N3)',
        diffNote:
          'Mengajak pendengar membayangkan skenario buatan/hipotetis ("andaikan saja A benar..."), jauh lebih teoretis daripada 〜たら biasa.',
      },
      {
        id: 'n3-sou-109',
        role: 'Pengandaian lisan/tulis beraksen kuat',
        relationLabel: 'Jika seandainya (〜たなら)',
        diffNote:
          'Lebih dramatis dan menekankan asumsi daripada 〜たら polos.',
      },
      {
        id: 'n2-076',
        role: 'Syarat minimum tunggal yang cukup',
        relationLabel: 'Asal saja (〜さえ〜ば)',
        diffNote:
          'Satu syarat minimal ini saja terpenuhi, hal lain tidak lagi menjadi soal.',
      },
      {
        id: 'n2-008',
        role: 'Pengandaian atas hal sulit / hampir mustahil',
        relationLabel: 'Jika saja bisa (〜ものなら)',
        diffNote:
          'Dipakai dengan bentuk potensial saat berharap hal yang nyaris mustahil bisa terwujud.',
      },
      {
        id: 'n2-079',
        role: 'Syarat mutlak tanpa alternatif',
        relationLabel: 'Kalau bukan (〜でなければ)',
        diffNote:
          'Menegaskan bahwa selain X, syarat lain tidak dapat diterima.',
      },
      {
        id: 'n1-069',
        role: 'Kondisi khusus yang menggerakkan tekad',
        relationLabel: 'Demi / jika memang (〜とあれば)',
        diffNote:
          'Menekankan kesiapan bertindak apabila kondisi penting itu benar-benar menuntut.',
      },
      {
        id: 'n1-072',
        role: 'Peringatan keras atas akibat fatal',
        relationLabel: 'Awas jika nekat (〜ようものなら)',
        diffNote:
          'Jika sampai nekat melakukan A sekali saja, akibat buruk yang tak bisa diperbaiki menanti.',
      },
      {
        id: 'n1-038',
        role: 'Membandingkan hal lumrah vs yang keterlaluan',
        relationLabel: 'Kalau X masih mending (〜ならまだしも)',
        diffNote:
          'X sebenarnya kurang bagus tapi masih bisa dimaklumi; dibandingkan dengan kasus nyata yang jauh lebih parah.',
      },
      {
        id: 'n1-071',
        role: 'Pengecualian untuk pihak tertentu',
        relationLabel: 'Beda halnya jika (〜ならいざしらず)',
        diffNote:
          'Mengakui X mungkin pengecualian yang masih masuk akal, tetapi kondisi subjek saat ini jelas tidak wajar.',
      },
    ],
  },
  {
    id: 'reason-cause',
    title: 'Sebab & Alasan (から・ので・ため・せいで)',
    shortTitle: 'Sebab & Alasan',
    tone: 'blue',
    summary:
      'Pola sebab-akibat dibedakan dari sisi objektivitas, kesopanan, ragam tulis vs lisan, dan apakah hasilnya bernuansa syukur atau menyalahkan.',
    keyDifferences: [
      '〜から (N5): subjektif & langsung (opini, ajakan, perintah); paling santai.',
      '〜ので (N4): objektif & lebih halus untuk izin atau menjelaskan fakta.',
      '〜ものだから (N3): alasan pribadi bernuansa pembelaan diri / minta maklum.',
      '〜おかげで vs 〜せいで (N3): keduanya bermakna "akibat/karena", tapi おかげで untuk hasil positif (berkat) sedangkan せいで untuk hasil buruk (gara-gara).',
    ],
    nodes: [
      {
        id: 'n5-031',
        role: 'Alasan subjektif & langsung (boleh perintah/ajakan)',
        relationLabel: 'Santai & subjektif',
        diffNote:
          'Paling bebas untuk opini pribadi, ajakan, atau perintah; terkesan lebih tegas/langsung dibanding 〜ので.',
      },
      {
        id: 'n4-047',
        role: 'Alasan lebih sopan & objektif',
        relationLabel: 'Lebih sopan & objektif',
        diffNote:
          'Lebih halus dan tidak memaksa dibanding 〜から; cocok saat minta izin atau menjelaskan kendala, hindari untuk perintah keras.',
      },
      {
        id: 'n4-046',
        role: 'Sebab yang memicu emosi/ketakmampuan',
        relationLabel: 'Sebab emosi (〜て)',
        diffNote:
          'Kalimat belakangnya bukan aksi disengaja, melainkan perasaan (senang, lega, sedih) atau ketakmampuan.',
      },
      {
        id: 'n4-045',
        role: 'Sebab dari kejadian/bencana (Kata Benda)',
        relationLabel: 'Sebab benda/bencana (で)',
        diffNote:
          'Khusus kata benda kejadian alam, kecelakaan, atau penyakit (tidak dipakai dengan perintah).',
      },
      {
        id: 'n3-mori-001',
        role: 'Alasan pembelaan diri / minta maklum',
        relationLabel: 'Pembelaan diri (〜ものだから)',
        diffNote:
          'Lebih personal/emosional dibanding 〜から, dipakai saat telat atau salah dan ingin minta dimaklumi.',
      },
      {
        id: 'n3-mori-002',
        role: 'Sebab resmi / pengumuman formal',
        relationLabel: 'Formal / ragam tulis',
        diffNote:
          'Jauh lebih formal daripada 〜から/〜ので; dipakai di berita, pengumuman resmi, atau laporan tertulis.',
      },
      {
        id: 'n3-sou-066',
        role: 'Penyebab hasil yang baik / syukur',
        relationLabel: 'Khusus hasil baik (berkat)',
        diffNote:
          'Mengucapkan terima kasih karena faktor A membawa hasil positif B (lawan langsung 〜せいで).',
      },
      {
        id: 'n3-sou-067',
        role: 'Penyebab hasil yang buruk / menyalahkan',
        relationLabel: 'Khusus hasil buruk (gara-gara)',
        diffNote:
          'Lawan langsung 〜おかげで; menyalahkan pihak atau kondisi A atas akibat negatif B.',
      },
      {
        id: 'n3-mori-003',
        role: 'Menekan kesimpulan dari alasan yang sudah jelas',
        relationLabel: 'Alasan sudah diketahui',
        diffNote:
          'Lawan bicara sudah tahu fakta A, lalu pembicara menekankan kewajaran ajakan/teguran B ("kan sudah...").',
      },
      {
        id: 'n3-sou-103',
        role: 'Konjungsi sopan awal kalimat ("Oleh karena itu")',
        relationLabel: 'Konjungsi sopan (awal kalimat)',
        diffNote:
          'Berdiri di awal kalimat kedua untuk menyimpulkan kalimat pertama secara sopan (versi formal だから).',
      },
      {
        id: 'n3-sou-080',
        role: 'Konjungsi formal merujuk sebab sebelumnya',
        relationLabel: 'Konjungsi formal (そのため)',
        diffNote:
          'Lebih resmi/tulis dibanding ですから; menyambungkan sebab kalimat sebelumnya ke dampak berikutnya.',
      },
      {
        id: 'n3-sou-081',
        role: 'Menjelaskan alasan setelah kesimpulan ("Sebabnya...")',
        relationLabel: 'Alasan di belakang (なぜなら)',
        diffNote:
          'Kesimpulan disebut duluan di kalimat pertama, lalu なぜなら〜からだ menjelaskan alasannya secara terstruktur.',
      },
      {
        id: 'n2-014',
        role: 'Fakta pemicu munculnya istilah / kesimpulan',
        relationLabel: 'Dari fakta bahwa (〜ことから)',
        diffNote:
          'Menjelaskan asal mula penamaan, gejala, atau kesimpulan umum.',
      },
      {
        id: 'n2-030',
        role: 'Sebab yang menuntut tanggung jawab',
        relationLabel: 'Karena sudah (〜からには／以上)',
        diffNote:
          'Setelah memulai atau berjanji A, sudah sewajibnya/pasti menjalankan B sampai tuntas.',
      },
      {
        id: 'n1-008',
        role: 'Sebab situasi istimewa ala berita',
        relationLabel: 'Situasi khusus (〜とあって)',
        diffNote:
          'Situasi langka atau momen besar menyebabkan hasil yang ramai/wajar (gaya jurnalistik).',
      },
      {
        id: 'n1-010',
        role: 'Sebab formal sastra',
        relationLabel: 'Sastra (〜ゆえに)',
        diffNote:
          'Versi sangat formal & puitis dari 〜ため.',
      },
    ],
  },
  {
    id: 'concession',
    title: 'Pertentangan & Konsesi (ても・のに・わりに・くせに)',
    shortTitle: 'Pertentangan',
    tone: 'amber',
    summary:
      'Semua pola ini menghubungkan A dengan B yang bertentangan atau di luar perkiraan—perbedaannya ada pada apakah A sudah terjadi, apakah bernada kesal, atau perbandingan standar.',
    keyDifferences: [
      '〜ても (N5): hipotetis atau fakta umum ("biarpun A, tetap B").',
      '〜のに (N4): fakta nyata + rasa kecewa / heran ("padahal sudah A, kok B").',
      '〜わりに vs 〜にしては (N3/N2): keduanya menilai B tidak sesuai standar A; わりに fokus ketidakseimbangan harga/usaha, sedangkan にしては lebih kaget pada hasilnya.',
      '〜くせに (N3): menilai tajam/menyindir subjek ("padahal A, tapi sok/malah B") — hindari kepada atasan!',
    ],
    nodes: [
      {
        id: 'n5-084',
        role: 'Konsesi serbaguna (nyata maupun andaikan)',
        relationLabel: 'Meskipun (〜ても)',
        diffNote:
          'Bisa untuk fakta sekarang atau pengandaian (いくら〜ても = sekeras apa pun tetap...).',
      },
      {
        id: 'n5-085',
        role: 'Usaha seberapa pun hasilnya tetap',
        relationLabel: 'Berapa pun tetap (いくら〜ても)',
        diffNote:
          'Memperkuat 〜ても dengan menyorot tingkat atau jumlah ekstrem.',
      },
      {
        id: 'n4-065',
        role: 'Kenyataan bertentangan dengan harapan + kecewa',
        relationLabel: 'Padahal (〜のに)',
        diffNote:
          'Selalu menyiratkan rasa kesal, sesal, atau kaget pembicara terhadap fakta nyata.',
      },
      {
        id: 'n3-sou-060',
        role: 'Hasil tak sebanding dengan harga/ukuran',
        relationLabel: 'Untuk ukuran (〜わりに)',
        diffNote:
          'Menilai perbandingan proporsi (mis. harga murah tapi enak, atau belajar sedikit tapi lulus).',
      },
      {
        id: 'n3-sou-041',
        role: 'Kaget karena hasil di luar citra standar',
        relationLabel: 'Padahal baru/cuma (〜にしては)',
        diffNote:
          'Menyorot keterkejutan berdasarkan kategori/status subjek (mis. untuk ukuran pemula, jago sekali).',
      },
      {
        id: 'n3-sou-061',
        role: 'Kritik & sindiran tajam',
        relationLabel: 'Bernada mencela (〜くせに)',
        diffNote:
          'Subjek depan dan belakang sama; mengandung ejekan/kesal pada perilaku orang tersebut.',
      },
      {
        id: 'n3-sou-044',
        role: 'Mengakui A tapi tetap menyimpulkan B',
        relationLabel: 'Sekalipun begitu (〜にしても)',
        diffNote:
          'Nada netral dan tenang; mengakui kemungkinan A sambil tetap pada keputusan/penilaian B.',
      },
      {
        id: 'n3-mori-024',
        role: 'Kontras dua sifat/keadaan bersamaan (formal)',
        relationLabel: 'Walau formal (〜ながらも)',
        diffNote:
          'Versi ringkas-formal dari 〜ているのに untuk kondisi yang berjalan beriringan.',
      },
      {
        id: 'n2-007',
        role: 'Mengakui fakta A, lalu menyambung kontras B',
        relationLabel: 'Memang sih, tapi (〜ものの)',
        diffNote:
          'Ragam tulis lembut; mengakui kenyataan A sepenuhnya sebelum menyatakan kendala B.',
      },
      {
        id: 'n2-031',
        role: 'Kontras keras yang mengherankan',
        relationLabel: 'Meskipun resmi (〜にもかかわらず)',
        diffNote:
          'Bentuk paling resmi/tegas dari 〜のに tanpa harus terdengar emosional secara personal.',
      },
      {
        id: 'n1-003',
        role: 'Mengakui kenyataan tapi membatasi kesimpulan',
        relationLabel: 'Walau demikian (〜とはいえ)',
        diffNote:
          'Gaya esai/pidato: membenarkan label A, lalu meluruskan realitas B.',
      },
      {
        id: 'n1-006',
        role: 'Bahkan pihak berstatus tinggi tak dikecualikan',
        relationLabel: 'Sekalipun (〜といえども)',
        diffNote:
          'Menekankan aturan berlaku universal, bahkan untuk tokoh/pakar sekalipun.',
      },
      {
        id: 'n1-007',
        role: 'Hasil tetap nihil biar dilakukan',
        relationLabel: 'Percuma walau (〜たところで)',
        diffNote:
          'Selalu berakhiran negatif atau nada pesimis ("biarpun dilakukan pun percuma").',
      },
    ],
  },
  {
    id: 'conjecture',
    title: 'Dugaan, Kesan & Kabar (そう・よう・みたい・らしい・はず)',
    shortTitle: 'Dugaan & Kabar',
    tone: 'teal',
    summary:
      'Bahasa Jepang membedakan sumber dasar informasi: dilihat sekilas (〜そう), diamati langsung (〜よう／みたい), kabar dari luar (〜らしい／〜そうだ), atau hitungan logika (〜はず／に違いない).',
    keyDifferences: [
      'Ｖます / Adj + そう (N4): kesan instan hanya dari melihat wujud/tanda sesaat.',
      '〜よう / 〜みたい (N4/N3): dugaan berdasar pengamatan indra (suara, bau, bukti di tempat); みたい lebih santai/percakapan.',
      '〜らしい (N3) & 普通形 + そうだ (N4): kabar yang didengar dari orang lain/berita (らしい lebih berjarak & ada kesan "khas").',
      '〜はず (N4) vs 〜に違いない (N3): はず berdasarkan alasan/jadwal logis; に違いない keyakinan pribadi pembicara hampir 100%.',
    ],
    nodes: [
      {
        id: 'n4-060',
        role: 'Kesan visual dari penampilan luar',
        relationLabel: 'Tampak seperti (Adj+そう)',
        diffNote:
          'Menebak sifat langsung dari tampilan luar (terlihat enak, terlihat ramah) sebelum mencobanya.',
      },
      {
        id: 'n4-059',
        role: 'Tanda fisik sebentar lagi akan terjadi',
        relationLabel: 'Hampir / mau (V+そう)',
        diffNote:
          'Awan gelap → sepertinya mau hujan; kancing mau lepas.',
      },
      {
        id: 'n4-072',
        role: 'Dugaan berdasarkan bukti & indra',
        relationLabel: 'Tampaknya (〜ようだ)',
        diffNote:
          'Kesimpulan hati-hati dari pengamatan menyeluruh pembicara di TKP; gaya standar/sopan.',
      },
      {
        id: 'n3-sou-007',
        role: 'Versi santai dari 〜ようだ',
        relationLabel: 'Kayaknya (〜みたい)',
        diffNote:
          'Persis makna 〜ようだ untuk percakapan sehari-hari dan menempel langsung ke KB/KS-na.',
      },
      {
        id: 'n4-070',
        role: 'Meneruskan kabar murni (kutipan)',
        relationLabel: 'Katanya (〜そうだ kabar)',
        diffNote:
          'Menyampaikan berita dari TV, teman, atau pengumuman apa adanya tanpa opini pribadi.',
      },
      {
        id: 'n3-sou-008',
        role: 'Kabar berjarak + makna "khas N"',
        relationLabel: 'Kabarnya / khas (〜らしい)',
        diffNote:
          'Memiliki dua fungsi besar: menyimpulkan kabar objektif luar ATAU sifat ideal/khas ("sejati/khas musim semi").',
      },
      {
        id: 'n4-020',
        role: 'Kemungkinan ±50%, belum pasti',
        relationLabel: 'Mungkin (〜かもしれない)',
        diffNote:
          'Tingkat kepastian terendah; menyatakan kemungkinan tanpa bukti kuat.',
      },
      {
        id: 'n4-069',
        role: 'Keyakinan logis berdasarkan alasan/jadwal',
        relationLabel: 'Seharusnya (〜はず)',
        diffNote:
          'Karena jadwal/bukti menunjukkan A, secara logika B seharusnya terjadi (〜はずがない = mustahil).',
      },
      {
        id: 'n3-mori-032',
        role: 'Keyakinan sangat kuat tanpa keraguan',
        relationLabel: 'Pasti (〜に違いない)',
        diffNote:
          'Pembicara merasa yakin ±95–99% berdasarkan intuisinya yang kuat atau bukti meyakinkan.',
      },
      {
        id: 'n2-054',
        role: 'Keyakinan mutlak gaya percakapan tegas',
        relationLabel: 'Sudah pasti (〜に決まっている)',
        diffNote:
          'Nada lebih subjektif-tegas ("nggak usah dipikir lagi, pasti begitu").',
      },
      {
        id: 'n2-080',
        role: 'Tampak seolah-olah (padahal bukan/nyaris)',
        relationLabel: 'Seakan-akan (〜かのように)',
        diffNote:
          'Dipakai untuk perumpamaan dramatis ("bertingkah seolah tak terjadi apa-apa").',
      },
      {
        id: 'n1-091',
        role: 'Nyaris meledak / terjadi saking kuatnya',
        relationLabel: 'Seakan hampir (〜んばかり)',
        diffNote:
          'Menekankan keadaan yang sudah di ambang batas hingga tampak seolah hampir terjadi.',
      },
    ],
  },
  {
    id: 'time-sequence',
    title: 'Waktu Berurutan & Seketika (てから・たとたん・や否や)',
    shortTitle: 'Urutan & Seketika',
    tone: 'teal',
    summary:
      'Membedakan urutan aksi berjeda (てから / あとで), baru saja terjadi (たばかり / たところ), hingga dua peristiwa yang menyusul seketika tanpa jeda.',
    keyDifferences: [
      '〜てから (N5) vs 〜あとで (N4): keduanya "setelah A lalu B"; 〜てから menekankan syarat urutan ("harus A dulu baru B").',
      '〜たばかり (N4) vs 〜たところ (N4): 〜たばかり tergantung perasaan pembicara (bisa berbulan lalu), 〜たところ benar-benar baru detik/menit lalu.',
      '〜たとたん (N3): kejadian B muncul seketika di luar kendali pembicara.',
      '〜や否や・が早いか・なり (N1): ragam formal-literer untuk aksi kedua yang hampir bersamaan dengan aksi pertama.',
    ],
    nodes: [
      {
        id: 'n5-053',
        role: 'Melakukan B baru setelah A rampung',
        relationLabel: 'Urutan berkesinambungan',
        diffNote:
          'A dan B punya keterkaitan urutan yang erat ("cuci tangan dulu, baru makan").',
      },
      {
        id: 'n4-027',
        role: 'Urutan kronologis sederhana A → B',
        relationLabel: 'Setelah itu (〜あとで)',
        diffNote:
          'Menyebut urutan waktu biasa tanpa menekankan ketergantungan kuat A terhadap B.',
      },
      {
        id: 'n3-mori-047',
        role: 'Syarat mutlak A harus duluan baru B bisa',
        relationLabel: 'Jika belum A tak bisa B',
        diffNote:
          'Menegaskan gerbang urutan wajib sebelum langkah berikutnya diizinkan.',
      },
      {
        id: 'n4-067',
        role: 'Detik tepat baru mulai / sedang / baru usai',
        relationLabel: 'Tepat saat (〜ところ)',
        diffNote:
          'Waktu objektif super-dekat (baru semenit selesai makan / baru mau keluar rumah).',
      },
      {
        id: 'n4-068',
        role: 'Baru saja menurut rasa subjektif pembicara',
        relationLabel: 'Terasa baru (〜たばかり)',
        diffNote:
          'Meski sudah 3 minggu atau 2 bulan, bila masih terasa baru bagi pembicara, gunakan ini.',
      },
      {
        id: 'n3-sou-049',
        role: 'Aksi kedua langsung terjadi tepat saat A usai',
        relationLabel: 'Begitu langsung (〜たとたん)',
        diffNote:
          'Bukan kehendak sengaja pembicara (mis. begitu berdiri langsung pusing).',
      },
      {
        id: 'n3-mori-046',
        role: 'Begitu A siap, B segera dilakukan (formal)',
        relationLabel: 'Segera setelah (〜次第)',
        diffNote:
          'Dipakai untuk rencana tindakan resmi setelah syarat A tuntas ("segera setelah data siap, kami kirim").',
      },
      {
        id: 'n2-056',
        role: 'Baru selesai A, eh langsung disusul B',
        relationLabel: 'Cepat berganti (〜かと思うと)',
        diffNote:
          'Menyorot perubahan situasi yang sangat cepat dan mengejutkan pada pihak ketiga/alam.',
      },
      {
        id: 'n2-057',
        role: 'Nyaris belum selesai A, B sudah terjadi',
        relationLabel: 'Nyaris bersamaan (〜か〜ないかのうちに)',
        diffNote:
          'Jarak antara A dan B nyaris nol detik.',
      },
      {
        id: 'n1-059',
        role: 'Begitu A terjadi, seketika B muncul (sastra)',
        relationLabel: 'Seketika (〜や否や)',
        diffNote:
          'Sastra/berita: menekankan jeda nol antara A dan B.',
      },
      {
        id: 'n1-061',
        role: 'Aksi B menyusul super cepat (sastra)',
        relationLabel: 'Seketika aktif (〜が早いか)',
        diffNote:
          'Mirip や否や, sedikit lebih sering dipakai saat aksi B terasa sigap/tiba-tiba.',
      },
      {
        id: 'n1-062',
        role: 'Reaksi spontan oleh subjek yang sama',
        relationLabel: 'Spontan (〜なり)',
        diffNote:
          'Subjek A dan B WAJIB sama; menggambarkan aksi tak terduga tepat setelah A.',
      },
    ],
  },
  {
    id: 'simultaneous',
    title: 'Bersamaan & Mumpung (ながら・最中に・うちに・かたわら)',
    shortTitle: 'Bersamaan',
    tone: 'green',
    summary:
      'Berbagai cara menggabungkan dua kegiatan pada rentang waktu yang beririsan: aktivitas santai sehari-hari, gangguan di tengah acara, hingga peran ganda hidup.',
    keyDifferences: [
      '〜ながら (N4): satu orang melakukan V1 + V2 di saat bersamaan (sambil dengar musik, belajar).',
      '〜ついでに (N3): mumpung sedang mengerjakan urusan utama A, sekalian melakukan urusan kecil B.',
      '〜最中に (N3): tepat di puncak/tengah kegiatan A, gangguan B datang tiba-tiba.',
      '〜うちに (N3): memanfaatkan jendela waktu sebelum keadaan berubah ("mumpung masih...").',
    ],
    nodes: [
      {
        id: 'n4-008',
        role: 'Dua aktivitas serentak oleh orang yang sama',
        relationLabel: 'Sambil (〜ながら)',
        diffNote:
          'Aktivitas utama selalu di belakang; V-ながら hanyalah aktivitas penyerta.',
      },
      {
        id: 'n3-mori-015',
        role: 'Versi ragam tulis/formal dari 〜ながら',
        relationLabel: 'Sambil formal (〜つつ)',
        diffNote:
          'Sering juga dipakai menjadi 〜つつも yang bermakna "walaupun sadar..., tetap..." (konflik batin).',
      },
      {
        id: 'n3-sou-052',
        role: 'Mumpung ke luar/pergi, sekalian B',
        relationLabel: 'Sekalian (〜ついでに)',
        diffNote:
          'V1 dan V2 tidak harus detik yang sama persis, melainkan memanfaatkan satu kesempatan.',
      },
      {
        id: 'n3-sou-051',
        role: 'Di tengah puncak kegiatan A, B terjadi',
        relationLabel: 'Tepat saat sedang (〜最中に)',
        diffNote:
          'Umumnya terjadi hal tak diinginkan/pengganggu tepat saat acara/fokus sedang berlangsung.',
      },
      {
        id: 'n3-sou-116',
        role: 'Selagi keadaan belum berubah / sebelum telat',
        relationLabel: 'Mumpung (〜うちに)',
        diffNote:
          'Menunjukkan batas kesempatan sebelum situasi berbalik (selagi panas, sebelum lupa).',
      },
      {
        id: 'n3-mori-045',
        role: 'Sepanjang rentang waktu berlangsung',
        relationLabel: 'Selama (〜間／間に)',
        diffNote:
          '間 (tanpa に) = B berlangsung penuh sepanjang waktu; 間に = titik kejadian B terjadi di dalam rentang A.',
      },
      {
        id: 'n1-064',
        role: 'Menjalani dua peran/pekerjaan utama & sampingan',
        relationLabel: 'Di samping itu (〜かたわら)',
        diffNote:
          'Rentang waktunya panjang (mis. di samping kuliah/bekerja kantoran, menulis novel).',
      },
      {
        id: 'n1-066',
        role: 'Menyisipkan tujuan lain sambil bepergian',
        relationLabel: 'Sambil sekalian (〜がてら)',
        diffNote:
          'V1 dan V2 dilakukan sejalan dalam satu perjalanan ("sambil jalan-jalan sekalian belanja").',
      },
      {
        id: 'n1-065',
        role: 'Bertamu formal sekaligus satu urusan lain',
        relationLabel: 'Sekalian resmi (〜かたがた)',
        diffNote:
          'Khusus kata benda situasi sopan/resmi ("sekalian menyampaikan salam & terima kasih").',
      },
    ],
  },
  {
    id: 'obligation-prohibition',
    title: 'Kewajiban, Larangan & Tak Bisa Menolak (なければ・べき・ざるを得ない)',
    shortTitle: 'Kewajiban & Larangan',
    tone: 'amber',
    summary:
      'Memilah keharusan yang bersifat aturan wajib, saran moral, keterpaksaan sosial, hingga kondisi tidak punya pilihan selain melakukannya.',
    keyDifferences: [
      '〜なければならない (N5) / 〜ないと (N3): keharusan praktis sehari-hari.',
      '〜べきだ (N3): kewajiban moral atau akal sehat ("sudah sepatutnya begitu").',
      '〜わけにはいかない (N3) vs 〜ざるを得ない (N2): わけにはいかない = tak bisa karena alasan moral/situasi; ざるを得ない = terpaksa melakukan meski benci.',
    ],
    nodes: [
      {
        id: 'n5-058',
        role: 'Kewajiban baku (aturan & tuntutan situasi)',
        relationLabel: 'Harus standar',
        diffNote:
          'Bentuk sopan paling umum untuk kewajiban tanpa menekankan penilaian moral pribadi.',
      },
      {
        id: 'n3-sou-003',
        role: 'Versi kasual percakapan sehari-hari',
        relationLabel: 'Kasual (〜ないと)',
        diffNote:
          'Sering diakhiri begitu saja tanpa いけない ("harus pulang nih...").',
      },
      {
        id: 'n5-060',
        role: 'Bebas kewajiban / tidak perlu melakukan',
        relationLabel: 'Tidak perlu (〜なくてもいい)',
        diffNote:
          'Lawan langsung dari kewajiban 〜なければならない.',
      },
      {
        id: 'n5-052',
        role: 'Larangan sopan berdasarkan aturan',
        relationLabel: 'Dilarang (〜てはいけません)',
        diffNote:
          'Dipakai untuk tata tertib tempat umum atau pengajaran, lebih lembut daripada 禁止形.',
      },
      {
        id: 'n4-026',
        role: 'Larangan keras langsung (papan/perintah)',
        relationLabel: 'Jangan! (〜な)',
        diffNote:
          'Tegas, sangat langsung, dan terasa kasar bila ditujukan ke lawan bicara dewasa.',
      },
      {
        id: 'n3-sou-048',
        role: 'Sudah sepantasnya menurut akal sehat/moral',
        relationLabel: 'Seharusnya (〜べきだ)',
        diffNote:
          'Bukan sekadar tuntutan jadwal, melainkan kewajaran moral atau etika profesi.',
      },
      {
        id: 'n3-sou-077',
        role: 'Satu-satunya jalan keluar yang tersisa',
        relationLabel: 'Terpaksa (〜しかない)',
        diffNote:
          'Situasi menutup semua opsi lain sehingga harus memilih tindakan ini.',
      },
      {
        id: 'n2-101',
        role: 'Terpaksa melakukan walau enggan (formal)',
        relationLabel: 'Terpaksa formal (〜ざるを得ない)',
        diffNote:
          'Ragam tulis dari しかない dengan bobot keterpaksaan objektif yang tinggi.',
      },
      {
        id: 'n1-047',
        role: 'Dipaksa oleh tekanan keadaan luar',
        relationLabel: 'Terpaksa situasi (〜を余儀なくされる)',
        diffNote:
          'Dipakai di berita/laporan ketika sebuah pihak harus mengubah rencana karena krisis.',
      },
      {
        id: 'n1-043',
        role: 'Larangan klasik tertulis pada papan aturan',
        relationLabel: 'Larangan tertulis (〜べからず)',
        diffNote:
          'Gaya klasik yang hanya hidup di rambu-rambu atau daftar aturan ("dilarang masuk").',
      },
    ],
  },
  {
    id: 'purpose',
    title: 'Tujuan & Upaya (ように・ために・のに・には)',
    shortTitle: 'Tujuan & Upaya',
    tone: 'green',
    summary:
      'Dalam bahasa Indonesia ketiganya diterjemahkan "untuk/agar", padahal bahasa Jepang memisahkannya secara ketat berdasarkan kesengajaan (volition) kata kerja di depannya.',
    keyDifferences: [
      '〜ために (N4): kata kerja DI DEPAN harus tindakan sengaja oleh subjek yang sama, atau memakai Kata Benda ("demi X").',
      '〜ように (N4/N3): kata kerja DI DEPAN adalah keadaan/kemampuan/negatif yang tak bisa dikendalikan langsung (bisa tidur, sembuh, tidak lupa).',
      '〜のに (N4): menyatakan fungsi alat, biaya, atau waktu yang dibutuhkan ("berguna untuk...", "butuh 1 jam untuk...").',
    ],
    nodes: [
      {
        id: 'n4-056',
        role: 'Tujuan sadar & langsung oleh subjek yang sama',
        relationLabel: 'Tujuan sengaja (〜ために)',
        diffNote:
          'Dipakai dengan kata kerja aktif-terkendali (menabung, berlatih, pergi) atau N+のために.',
      },
      {
        id: 'n3-sou-011',
        role: 'Agar tercapai kondisi target / non-aktif',
        relationLabel: 'Agar / supaya (〜ように)',
        diffNote:
          'Menempel ke bentuk potensial, わかる, atau bentuk negatif (〜ないように = agar tidak).',
      },
      {
        id: 'n3-sou-010',
        role: 'Usaha sadar membiasakan / menjaga perilaku',
        relationLabel: 'Mengusahakan (〜ようにする)',
        diffNote:
          'Menunjukkan komitmen rutin yang diusahakan secara sadar setiap hari.',
      },
      {
        id: 'n4-057',
        role: 'Kegunaan alat / biaya / durasi pencapaian',
        relationLabel: 'Fungsi & biaya (〜のに)',
        diffNote:
          'Selalu berpasangan dengan 使う, 必要, かかる, 便利, atau 役に立つ.',
      },
      {
        id: 'n3-mori-048',
        role: 'Syarat yang diperlukan untuk mencapai target A',
        relationLabel: 'Untuk bisa X (〜には)',
        diffNote:
          'Menekankan apa yang perlu dipersiapkan atau dibutuhkan bila ingin mencapai tujuan tersebut.',
      },
      {
        id: 'n1-039',
        role: 'Demi tujuan mulia / tekad amat kuat (sastra)',
        relationLabel: 'Demi (〜んがために)',
        diffNote:
          'Versi sangat formal & dramatis dari 〜ために.',
      },
      {
        id: 'n1-040',
        role: 'Untuk melakukan tindakan dengan tekad (formal)',
        relationLabel: 'Demi tekad (〜べく)',
        diffNote:
          'Menunjukkan tindakan persiapan sungguh-sungguh menuju target besar (gaya berita/biografi).',
      },
    ],
  },
  {
    id: 'desire-decision',
    title: 'Keinginan, Niat & Keputusan (たい・つもり・ことにする)',
    shortTitle: 'Niat & Keputusan',
    tone: 'blue',
    summary:
      'Membedakan keinginan spontan (〜たい), niat rencana (〜ようと思う / つもり), momen tepat hendak bergerak (ようとする), serta keputusan pribadi vs keputusan pihak luar.',
    keyDifferences: [
      '〜たい (N5): keinginan pribadi sekarang; untuk orang ketiga gunakan 〜たがる.',
      '〜つもり (N4) vs 〜ようと思う (N4): つもり = tekad lebih mantap/tegas; ようと思う = baru terpikir atau rencana lembut.',
      '〜ことにする vs 〜ことになる (N3/N2): する = keputusanmu sendiri; なる = diputuskan pihak luar/aturan.',
    ],
    nodes: [
      {
        id: 'n5-044',
        role: 'Ingin melakukan (perasaan diri sendiri)',
        relationLabel: 'Ingin (〜たい)',
        diffNote:
          'Ekspresi keinginan langsung pembicara (atau pertanyaan kepada lawan bicara).',
      },
      {
        id: 'n5-046',
        role: 'Ingin memiliki benda/hal (Kata Benda)',
        relationLabel: 'Ingin benda (〜が欲しい)',
        diffNote:
          'Dipakai khusus untuk kata benda yang diinginkan; untuk tindakan tetap pakai 〜たい.',
      },
      {
        id: 'n3-sou-059',
        role: 'Menunjukkan keinginan/emosi orang lain',
        relationLabel: 'Orang lain ingin (〜がる)',
        diffNote:
          'Wajib mengubah 〜たい → 〜たがる saat bercerita tentang keinginan orang ketiga.',
      },
      {
        id: 'n4-017',
        role: 'Rencana / niat yang terlintas di benak',
        relationLabel: 'Berniat (〜ようと思う)',
        diffNote:
          'Lebih luwes dan sering terdengar sebagai keputusan spontan yang sedang dibagikan.',
      },
      {
        id: 'n4-018',
        role: 'Tekad matang atau jadwal yang disusun',
        relationLabel: 'Tekad vs Jadwal (つもり／予定)',
        diffNote:
          'つもり adalah niat pribadi yang sudah bulat; 予定 adalah jadwal/rencana konkret.',
      },
      {
        id: 'n3-sou-016',
        role: 'Baru saja mau memulai aksi / mencoba',
        relationLabel: 'Hampir / mau (〜ようとする)',
        diffNote:
          'Fokus pada detik tepat sebelum tindakan terjadi (mis. mau tidur tapi telepon berbunyi).',
      },
      {
        id: 'n3-sou-017',
        role: 'Sikap keras kepala menolak berusaha',
        relationLabel: 'Tak mau usaha (〜ようとしない)',
        diffNote:
          'Menilai pihak lain yang sama sekali tidak berniat mendengar atau membantu.',
      },
      {
        id: 'n3-sou-110',
        role: 'Memutuskan / memilih sendiri setelah menimbang',
        relationLabel: 'Memutuskan (〜ことにする)',
        diffNote:
          'Penekanannya pada kesadaran pilihan pembicara ("saya putuskan untuk...").',
      },
      {
        id: 'n3-sou-112',
        role: 'Ketentuan hasil dari aturan / situasi luar',
        relationLabel: 'Diputuskan jadi (〜ことになる)',
        diffNote:
          'Hasil akhirnya sudah ditetapkan bukan oleh kehendak tunggal pembicara saja.',
      },
      {
        id: 'n2-051',
        role: 'Tekad bulat untuk TIDAK akan melakukan',
        relationLabel: 'Takkan pernah (〜まい)',
        diffNote:
          'Kebalikan formal dari 意向形: tekad tegas menolak mengulang kesalahan.',
      },
    ],
  },
  {
    id: 'extent-restriction',
    title: 'Pembatasan & Tingkat Ekstrem (だけ・しか・さえ・どころか)',
    shortTitle: 'Batas & Ekstrem',
    tone: 'amber',
    summary:
      'Mengukur batasan netral (だけ), kekurangan tajam (しか〜ない), contoh minimum paling dasar (さえ / すら), hingga kontras ekstrem "jangankan A, B pun tidak".',
    keyDifferences: [
      '〜だけ (N5): pembatasan netral ("hanya ini").',
      '〜しか〜ない (N4): pembatasan negatif ("cuma segini doang / kurang").',
      '〜ばかりか (N3) / 〜のみならず (N2): memperluas dari A ke hal B yang lebih besar ("bukan hanya A, bahkan B juga").',
      '〜どころか (N3) & 〜はおろか (N1): mematahkan dugaan secara ekstrem ("jangankan A, B pun...").',
    ],
    nodes: [
      {
        id: 'n5-037',
        role: 'Membatasi jumlah secara netral',
        relationLabel: 'Hanya netral (〜だけ)',
        diffNote:
          'Bisa bersambung dengan kalimat positif maupun negatif tanpa nada keluhan.',
      },
      {
        id: 'n4-004',
        role: 'Merasa jumlah/opsinya amat sedikit',
        relationLabel: 'Cuma kurang (〜しか〜ない)',
        diffNote:
          'Selalu wajib diikuti bentuk negatif, menyampaikan perasaan kurang puas.',
      },
      {
        id: 'n3-sou-020',
        role: 'Penegasan ekstra kuat atas batas tunggal',
        relationLabel: 'Hanya itu saja (〜だけしか〜ない)',
        diffNote:
          'Menggabungkan だけ + しか untuk menekankan benar-benar tak ada yang lain.',
      },
      {
        id: 'n3-sou-021',
        role: 'Contoh ekstrem / syarat minimal tunggal',
        relationLabel: 'Bahkan pun (〜さえ)',
        diffNote:
          'Membawa dua arti inti: "bahkan hal paling dasar pun" atau dengan ば bermakna "asalkan".',
      },
      {
        id: 'n1-019',
        role: 'Versi tulis/tegas untuk contoh minimal',
        relationLabel: 'Bahkan minimal (〜すら)',
        diffNote:
          'Setara arti "bahkan ... pun" dari さえ, tetapi hanya untuk penekanan fakta ekstrem (bukan syarat).',
      },
      {
        id: 'n3-sou-019',
        role: 'Menyorot tepat satu unsur kunci',
        relationLabel: 'Justru inilah (〜こそ)',
        diffNote:
          'Mengangkat satu subjek/waktu sebagai pusat utama perhatian dibanding lainnya.',
      },
      {
        id: 'n3-sou-083',
        role: 'Bukan hanya A, B yang lebih besar pun ikut',
        relationLabel: 'Bukan hanya (〜ばかりか)',
        diffNote:
          'Menunjukkan peningkatan atau eskalasi ke hal yang makin mencengangkan.',
      },
      {
        id: 'n2-109',
        role: 'Versi formal dari 〜だけでなく',
        relationLabel: 'Tidak hanya formal (〜のみならず)',
        diffNote:
          'Ragam tulis resmi untuk memperluas cakupan dua hal penting.',
      },
      {
        id: 'n3-mori-033',
        role: 'Realitas jauh berlawanan dari dugaan A',
        relationLabel: 'Bukannya X malah Y (〜どころか)',
        diffNote:
          'Menolak ekspektasi A lalu menunjukkan kondisi B yang jauh lebih parah atau jauh lebih bagus.',
      },
      {
        id: 'n1-014',
        role: 'Jangankan level tinggi A, level dasar B pun tidak',
        relationLabel: 'Jangankan A (〜はおろか)',
        diffNote:
          'Khusus membandingkan dua hal dalam skala menanjak di mana keduanya sama-sama negatif.',
      },
    ],
  },
  {
    id: 'wake-family',
    title: 'Keluarga わけ (わけだ・わけではない・わけがない)',
    shortTitle: 'Keluarga わけ',
    tone: 'blue',
    summary:
      'Semua pola mengandung わけ (alasan/kesimpulan logis), namun posisi bentuk negatif atau partikel mengubah artinya 180 derajat.',
    keyDifferences: [
      'わけだ: "pantas saja" — kesimpulan logis yang bisa dipahami.',
      'わけではない: menyangkal SEBAGIAN ("bukannya berarti selalu...", "tidak sepenuhnya...").',
      'わけがない: menyangkal TOTAL dengan amat yakin ("mana mungkin...!").',
      'わけにはいかない: bukan tidak mampu secara fisik, melainkan terhalang tanggung jawab/etiket.',
    ],
    nodes: [
      {
        id: 'n3-sou-120',
        role: 'Kesimpulan logis: pantas saja / artinya',
        relationLabel: 'Pantas saja (〜わけだ)',
        diffNote:
          'Begitu mengetahui fakta di depan, pembicara paham kenapa keadaan B masuk akal.',
      },
      {
        id: 'n3-sou-121',
        role: 'Menyangkal anggapan mutlak (pengecualian)',
        relationLabel: 'Bukan berarti (〜わけではない)',
        diffNote:
          'Mengakui sebagian fakta tapi meluruskan agar tidak digeneralisasi ("bukan berarti membencinya, hanya...").',
      },
      {
        id: 'n3-sou-119',
        role: 'Penyangkalan total penuh keyakinan',
        relationLabel: 'Mana mungkin (〜わけがない)',
        diffNote:
          'Menolak keras kemungkinan sesuatu terjadi berdasar akal sehat atau bukti kuat.',
      },
      {
        id: 'n3-sou-118',
        role: 'Terhalang norma/janji sehingga tidak bisa',
        relationLabel: 'Tidak bisa begitu saja (〜わけにはいかない)',
        diffNote:
          'Bentuk positif = tidak bisa melakukan; bentuk negatif (〜ないわけにはいかない) = mau tak mau harus melakukan.',
      },
    ],
  },
  {
    id: 'mono-family',
    title: 'Keluarga もの (ものだ・ものだから・ものの・ものか)',
    shortTitle: 'Keluarga もの',
    tone: 'green',
    summary:
      'Pola berbasis kata nominalisasi もの menyimpan berbagai ekspresi mulai dari sifat alami, nostalgia masa kecil, alasan pribadi, hingga penyangkalan keras.',
    keyDifferences: [
      'Ｖる + ものだ (N2 ①/②): menyatakan hakikat umum / nasihat moral ("sudah seharusnya...").',
      'Ｖた + ものだ (N3/N2 ③): mengenang masa lalu ("dulu waktu kecil sering...").',
      'ものか (N2): "mana mungkin! / tidak akan pernah!" — tekad/sangkalan emosional.',
      'ものを (N1): sesal menyakitkan ("padahal kalau tidak begitu...").',
    ],
    nodes: [
      {
        id: 'n2-001',
        role: 'Sifat alami / kenyataan lumrah hidup',
        relationLabel: 'Hakikat umum (ものだ①)',
        diffNote:
          'Menyatakan bagaimana hal pada umumnya berjalan secara wajar (manusia memang bisa salah).',
      },
      {
        id: 'n2-002',
        role: 'Nasihat moral atau larangan halus',
        relationLabel: 'Sepantasnya (ものだ②)',
        diffNote:
          'Menuntut perilaku sesuai norma sosial; bentuk negatif (ものではない) artinya "tidak sepantasnya".',
      },
      {
        id: 'n2-003',
        role: 'Nostalgia masa lalu / kekaguman mendalam',
        relationLabel: 'Nostalgia (ものだ③)',
        diffNote:
          'Mengingat kebiasaan lampau atau ungkapan takjub setelah waktu berlalu cepat.',
      },
      {
        id: 'n3-sou-045',
        role: 'Pengenalan dasar nostalgia 〜たものだ',
        relationLabel: 'Dulu sering (〜たものだ)',
        diffNote:
          'Selalu berpasangan dengan bentuk lampau untuk kenangan hangat yang berulang di masa lalu.',
      },
      {
        id: 'n2-004',
        role: 'Menegaskan esensi sejati sesuatu',
        relationLabel: 'Begitulah namanya (〜というものだ)',
        diffNote:
          'Mengesahkan suatu kesimpulan moral atau kebenaran sosial.',
      },
      {
        id: 'n2-005',
        role: 'Meluruskan pandangan yang terlalu sederhana',
        relationLabel: 'Belum tentu begitu (〜というものではない)',
        diffNote:
          'Lawan langsung 〜というものだ: menyangkal aturan umum yang dianggap kaku.',
      },
      {
        id: 'n2-006',
        role: 'Ada kesan kuat yang membekas di hati',
        relationLabel: 'Terasa sekali (〜ものがある)',
        diffNote:
          'Menyampaikan nuansa emosional atau kekaguman yang sulit dijelaskan seketika.',
      },
      {
        id: 'n2-009',
        role: 'Penyangkalan emosional & tekad kuat',
        relationLabel: 'Mana mungkin! (〜ものか)',
        diffNote:
          'Bahasa lisan kasual menjadi もんか ("mana mau ke sana lagi!").',
      },
      {
        id: 'n1-032',
        role: 'Rasa sesal atau kesal mendalam',
        relationLabel: 'Padahal kalau saja (〜ものを)',
        diffNote:
          'Menyalahkan situasi atau keputusan lalu karena hasil akhirnya malah gagal.',
      },
    ],
  },
  {
    id: 'koto-family',
    title: 'Keluarga こと (ことだ・ことはない・ことから・ことなく)',
    shortTitle: 'Keluarga こと',
    tone: 'teal',
    summary:
      'Nominalisasi こと membentuk keluarga ekspresi nasihat, penenangan hati, alasan objektif, keputusan, hingga peniadaan tindakan.',
    keyDifferences: [
      'ことだ (N3): nasihat spesifik untuk lawan bicara sekarang (berbeda dari ものだ yang lebih umum).',
      'ことはない (N3): menenangkan orang lain bahwa mereka tidak perlu khawatir/melakukannya.',
      'ないことには (N2): syarat mutlak negatif ("kalau tidak melakukan A dulu, tak mungkin B").',
    ],
    nodes: [
      {
        id: 'n3-sou-072',
        role: 'Saran penting dan terfokus untuk situasi saat ini',
        relationLabel: 'Yang penting (〜ことだ)',
        diffNote:
          'Nasihat langsung untuk situasi spesifik (mis. supaya cepat sembuh, penting istirahat).',
      },
      {
        id: 'n3-sou-074',
        role: 'Menghilangkan kekhawatiran ("tak perlu sampai...")',
        relationLabel: 'Tak usah (〜ことはない)',
        diffNote:
          'Berisi dorongan menenangkan agar tidak memaksakan hal yang berlebihan.',
      },
      {
        id: 'n3-sou-073',
        role: 'Seruan kagum atau haru tingkat tinggi',
        relationLabel: 'Betapa...! (〜ことか)',
        diffNote:
          'Selalu didahului kata tanya seperti どんなに, どれほど, 何回.',
      },
      {
        id: 'n2-011',
        role: 'Menyorot perasaan pembicara terhadap fakta B',
        relationLabel: 'Sungguh mengejutkan (〜ことに)',
        diffNote:
          'Dipasang di depan kalimat untuk menilai reaksi perasaan (syukurnya, sayangnya, anehnya).',
      },
      {
        id: 'n2-015',
        role: 'Berlangsung mulus tanpa insiden sekali pun',
        relationLabel: 'Tanpa (〜ことなく)',
        diffNote:
          'Versi lebih resmi & halus dari 〜ないで untuk hal yang bertahan stabil.',
      },
      {
        id: 'n2-016',
        role: 'Penghalang mutlak sebelum B bisa jalan',
        relationLabel: 'Kalau tidak (〜ないことには)',
        diffNote:
          'Belakangnya selalu berbentuk ketidakbisaan (tidak tahu, tidak mulai, mustahil).',
      },
      {
        id: 'n2-017',
        role: 'Menjawab "bukan berarti nggak bisa/nggak mau"',
        relationLabel: 'Bukannya tidak (〜ないことはない)',
        diffNote:
          'Menyatakan kemungkinan kecil tetap ada walau tidak antusias sepenuhnya.',
      },
      {
        id: 'n2-018',
        role: 'Mengakui poin A, lalu membatasi dengan tapi B',
        relationLabel: 'Memang sih, tapi (〜ことは〜が)',
        diffNote:
          'Kata kerja/sifat diulang sebelum は dan が untuk pernyataan berimbang.',
      },
    ],
  },
  {
    id: 'kagiri-family',
    title: 'Keluarga 限る (限り・に限らず・に限って・とは限らない)',
    shortTitle: 'Keluarga 限る',
    tone: 'amber',
    summary:
      'Semua memakai kanji 限 (batas), tetapi bergeser maknanya antara pembatasan waktu/cakupan, pilihan terbaik, kemalangan tak terduga, dan pengecualian umum.',
    keyDifferences: [
      '〜限り①/②: sejauh tahu (pengetahuan) / selama syarat masih berlaku.',
      '〜に限る: rekomendasi terbaik ("tidak ada yang ngalahin A").',
      '〜に限って: tepat pada momen itu kejadian sial terjadi ("kenapa pas lagi ini malah...").',
      '〜とは限らない: meluruskan stereotip ("belum tentu semua begitu").',
    ],
    nodes: [
      {
        id: 'n2-020',
        role: 'Membatasi klaim sejauh pengetahuan sendiri',
        relationLabel: 'Sejauh tahu (限り①)',
        diffNote:
          'Sering berpasangan dengan 知っている, 見た, 聞いた, 調べた.',
      },
      {
        id: 'n2-021',
        role: 'Batas kondisi waktu berlakunya janji/hasil',
        relationLabel: 'Selama masih (限り②)',
        diffNote:
          'Selama keadaan A bertahan (mis. selama masih hidup/sehat), B tetap berlaku.',
      },
      {
        id: 'n2-022',
        role: 'Khusus member / hari / peserta tertentu',
        relationLabel: 'Khusus hanya (〜に限り)',
        diffNote:
          'Dipakai pada pengumuman promo, kupon, atau pengecualian aturan resmi.',
      },
      {
        id: 'n2-023',
        role: 'Rekomendasi terbaik di situasi tertentu',
        relationLabel: 'Paling tepat (〜に限る)',
        diffNote:
          'Menyatakan pilihan paling juara (hari panas paling enak minum es).',
      },
      {
        id: 'n2-024',
        role: 'Menjangkau luas melampaui satu batas',
        relationLabel: 'Tak terbatas pada (〜に限らず)',
        diffNote:
          'Artinya persis berlawanan dengan 〜に限り: berlaku luas di luar kelompok pertama.',
      },
      {
        id: 'n2-025',
        role: 'Kemalangan pas di momen paling penting',
        relationLabel: 'Justru pas... (〜に限って)',
        diffNote:
          'Ketika lupa bawa payung, pas hari itu pula turun hujan deras.',
      },
      {
        id: 'n2-026',
        role: 'Keyakinan penuh seseorang tak mungkin berbuat buruk',
        relationLabel: 'Kalau dia tak mungkin (〜に限って〜ない)',
        diffNote:
          'Memuji atau membela integritas seseorang ("anak itu nggak mungkin bohong").',
      },
      {
        id: 'n2-027',
        role: 'Ada pengecualian terhadap anggapan umum',
        relationLabel: 'Belum tentu (〜とは限らない)',
        diffNote:
          'Sering diawali kata 必ずしも (belum tentu selalu).',
      },
      {
        id: 'n1-027',
        role: 'Penutupan final untuk terakhir kalinya',
        relationLabel: 'Terakhir kalinya (〜を限りに)',
        diffNote:
          'Menyatakan batas akhir penghentian permanen (pensiun, tutup toko).',
      },
    ],
  },
  {
    id: 'gradual-change',
    title: 'Perubahan Bertahap & Tren (くなる・ようになる・につれ・一方だ)',
    shortTitle: 'Perubahan & Tren',
    tone: 'green',
    summary:
      'Bagaimana menggambarkan transformasi: perubahan sifat (くなる), kemampuan baru (ようになる), proses paralel dua hal (につれて/したがって), dan tren satu arah (一方だ).',
    keyDifferences: [
      '〜くなる／〜になる (N5): perubahan keadaan kata sifat dan kata benda.',
      '〜ようになる (N4/N3): perubahan KEBIASAAN atau KEMAMPUAN kata kerja ("jadi bisa...").',
      '〜つつある (N3): proses perubahan yang sedang aktif berlangsung saat ini.',
      '〜ばかりだ vs 〜一方だ (N3/N2): keduanya makin terus ke satu arah (umumnya tren memburuk/meningkat drastis).',
    ],
    nodes: [
      {
        id: 'n5-065',
        role: 'Perubahan sifat / status dasar',
        relationLabel: 'Menjadi sifat (〜くなる／になる)',
        diffNote:
          'Menempel langsung ke Adj-i / Adj-na / Kata Benda.',
      },
      {
        id: 'n4-037',
        role: 'Mulai bisa / berubah kebiasaan kerja',
        relationLabel: 'Jadi bisa (〜ようになる)',
        diffNote:
          'Dipakai khusus bersama kata kerja ketika ada kemampuan atau kebiasaan baru.',
      },
      {
        id: 'n4-032',
        role: 'Hubungan proporsional berimbang',
        relationLabel: 'Semakin..., semakin (〜ば〜ほど)',
        diffNote:
          'Keduanya naik atau turun berbanding lurus (semakin berlatih, semakin mahir).',
      },
      {
        id: 'n3-mori-018',
        role: 'Proses bertahap yang sedang berlangsung',
        relationLabel: 'Berangsur (〜つつある)',
        diffNote:
          'Lebih fokus ke proses transisi terkini pada kalimat berita/laporan.',
      },
      {
        id: 'n3-mori-019',
        role: 'Perubahan A menarik perubahan B secara perlahan',
        relationLabel: 'Seiring (〜にしたがって)',
        diffNote:
          'Perubahan berjalan teratur mengikuti perkembangan faktor utama A.',
      },
      {
        id: 'n3-mori-017',
        role: 'Terjadi serentak atau seiring (formal)',
        relationLabel: 'Bersamaan dengan (〜とともに)',
        diffNote:
          'Bisa berarti melakukan bersama orang lain, atau perubahan seiring waktu/situasi.',
      },
      {
        id: 'n2-091',
        role: 'Dua proses berjalan beriringan alami',
        relationLabel: 'Makin A makin B (〜につれ)',
        diffNote:
          'Sangat mirip 〜にしたがって, umumnya perubahan terjadi secara alami seiring waktu/usia.',
      },
      {
        id: 'n2-068',
        role: 'Dampak perubahan berskala sosial/ekonomi',
        relationLabel: 'Sejalan dengan (〜に伴って)',
        diffNote:
          'Ragam lebih formal dan objektif untuk peristiwa besar (pertumbuhan ekonomi, pembangunan).',
      },
      {
        id: 'n3-mori-020',
        role: 'Makin lama makin memburuk / menumpuk',
        relationLabel: 'Terus makin (〜ばかりだ)',
        diffNote:
          'Mayoritas dipakai untuk arah negatif yang memburuk terus (tugas menumpuk, mata makin buram).',
      },
      {
        id: 'n2-092',
        role: 'Tren satu arah tanpa tanda berhenti',
        relationLabel: 'Makin menjadi (〜一方だ)',
        diffNote:
          'Mirip 〜ばかりだ, tapi lebih luwes dipakai baik tren negatif maupun peningkatan drastis.',
      },
    ],
  },
  {
    id: 'giving-receiving-keigo',
    title: 'Memberi, Menerima & Keigo (あげる・くれる・もらう・尊敬・謙譲)',
    shortTitle: 'Keigo & Jasa',
    tone: 'blue',
    summary:
      'Arah gerak kebaikan menentukan kata kerjanya: keluar ke orang lain (あげる), masuk ke dirimu (くれる / もらう), lalu naik tingkat ke keigo meninggikan (尊敬語) dan merendah (謙譲語).',
    keyDifferences: [
      '〜てあげる vs 〜てくれる vs 〜てもらう: bergantung siapa pemberi & siapa penerimanya.',
      '尊敬語 (お〜になる / くださる): meninggikan tindakan ORANG LAIN (atasan, tamu, guru).',
      '謙譲語 (お〜する / いただく / させていただく): merendahkan tindakan DIRI SENDIRI demi menghormati lawan bicara.',
    ],
    nodes: [
      {
        id: 'n5-078',
        role: 'Saya berbuat baik ke orang lain',
        relationLabel: 'Memberi jasa (〜てあげる)',
        diffNote:
          'Hati-hati bila ke atasan langsung karena berkesan menggurui; gunakan pola sopan lain.',
      },
      {
        id: 'n5-079',
        role: 'Orang lain berbuat baik ke saya (syukur)',
        relationLabel: 'Diberi jasa (〜てくれる)',
        diffNote:
          'Subjeknya adalah pihak lain yang menunjukkan kebaikan kepada saya/keluarga.',
      },
      {
        id: 'n5-080',
        role: 'Saya meminta/menerima bantuan dari orang lain',
        relationLabel: 'Menerima jasa (〜てもらう)',
        diffNote:
          'Subjeknya adalah "saya" yang terbantu oleh tindakan orang lain.',
      },
      {
        id: 'n4-053',
        role: 'Memberi/menerima jasa keigo resmi',
        relationLabel: 'Keigo jasa (ていただく／くださる)',
        diffNote:
          'いただく = versi hormat もらう; くださる = versi hormat くれる.',
      },
      {
        id: 'n4-075',
        role: 'Bentuk hormat standar tindakan orang lain',
        relationLabel: 'Sonkeigo pola (お〜になる)',
        diffNote:
          'Dipakai untuk perbuatan atasan, guru, atau pelanggan.',
      },
      {
        id: 'n4-079',
        role: 'Merendahkan tindakan diri untuk tamu/atasan',
        relationLabel: 'Kenjougo pola (お〜する)',
        diffNote:
          'Aksi diri sendiri yang terhubung langsung ke lawan bicara (membawakan, mengantar).',
      },
      {
        id: 'n3-mori-010',
        role: 'Merendah paling formal dalam bisnis',
        relationLabel: 'Paling formal (お〜申し上げる)',
        diffNote:
          'Tingkat kesopanan tertinggi untuk ucapan selamat, terima kasih, dan permohonan maaf bisnis.',
      },
      {
        id: 'n2-126',
        role: 'Melakukan aksi sendiri dengan rasa berterima kasih',
        relationLabel: 'Izin sopan (〜させてもらう)',
        diffNote:
          'Bentuk kasual dari 〜させていただく untuk keseharian yang ramah-sopan.',
      },
      {
        id: 'n1-116',
        role: 'Memohon perkenan melakukan tindakan sendiri (bisnis)',
        relationLabel: 'Izinkan saya (〜させていただく)',
        diffNote:
          'Ekspresi bisnis amat lazim saat mengumumkan atau meminta izin melakukan sesuatu.',
      },
      {
        id: 'n1-119',
        role: 'Tindakan mulia dari pihak yang dihormati untuk kami',
        relationLabel: 'Berkenan (お〜くださる)',
        diffNote:
          'Sonkeigo tingkat lanjut dengan penekanan rasa syukur.',
      },
    ],
  },
  {
    id: 'state-completion',
    title: 'Keadaan Hasil & Penuntasan (ている・てある・ておく・てしまう)',
    shortTitle: 'Keadaan & Tuntas',
    tone: 'teal',
    summary:
      'Membedakan keadaan yang terjadi alami (自動詞+ている), disiapkan sengaja orang lain (てある), disiapkan untuk nanti (ておく), hingga selesai total atau kejadian penyesalan (てしまう / っぱなし).',
    keyDifferences: [
      '自動詞＋ている (N4): pintu terbuka sendiri / lampu menyala — netral tanpa menyorot pelaku.',
      '他動詞＋てある (N4): pintu sengaja dibuka seseorang dengan suatu maksud ("sudah dibukakan/disiapkan").',
      '〜ておく (N4): dilakukan sekarang untuk persiapan nanti (kasual: 〜とく).',
      '〜まま (N3) vs 〜っぱなし (N3): keduanya membiarkan kondisi tetap, tapi っぱなし hampir selalu bernada keluhan teledor.',
    ],
    nodes: [
      {
        id: 'n4-011',
        role: 'Keadaan hasil perubahan alami / intransitif',
        relationLabel: 'Keadaan alami (自動詞ている)',
        diffNote:
          'Menggambarkan fakta kondisi saat ini tanpa menyinggung siapa yang melakukannya.',
      },
      {
        id: 'n4-013',
        role: 'Keadaan hasil kesengajaan oleh pelaku',
        relationLabel: 'Hasil sengaja (〜てある)',
        diffNote:
          'Selalu menyiratkan ada orang yang sengaja mengaturnya untuk tujuan tertentu.',
      },
      {
        id: 'n4-014',
        role: 'Persiapan lebih awal untuk dipakai nanti',
        relationLabel: 'Persiapan (〜ておく)',
        diffNote:
          'Melakukan A sekarang agar nanti beres; bentuk kasualnya menjadi 〜とく.',
      },
      {
        id: 'n3-sou-004',
        role: 'Versi kasual 〜ておく di percakapan',
        relationLabel: 'Kasual (〜とく)',
        diffNote:
          'Dipakai antar teman dan keluarga ("beli duluan ah", "biarin aja").',
      },
      {
        id: 'n4-012',
        role: 'Menyelesaikan aktivitas hingga tuntas habis',
        relationLabel: 'Selesai tuntas (〜てしまう)',
        diffNote:
          'Bersamaan dengan bentuk penyesalan (n4-010); versi kasualnya adalah 〜ちゃう.',
      },
      {
        id: 'n4-010',
        role: 'Kejadian tak disengaja / penyesalan',
        relationLabel: 'Terlanjur (〜てしまいました)',
        diffNote:
          'Yah, lupa bawa dompet / ketinggalan kereta.',
      },
      {
        id: 'n3-sou-005',
        role: 'Versi kasual 〜てしまう / 〜てしまいました',
        relationLabel: 'Kasual (〜ちゃう)',
        diffNote:
          'Bisa berarti "kelar nih" maupun "yah, keceplosan nih".',
      },
      {
        id: 'n3-sou-056',
        role: 'Membiarkan kondisi awal tetap bertahan (netral)',
        relationLabel: 'Tetap seperti itu (〜まま)',
        diffNote:
          'Netral ("tidur masih pakai baju kerja", "biarkan jendela terbuka biar sejuk").',
      },
      {
        id: 'n3-sou-055',
        role: 'Dibiarkan teledor / terbengkalai (negatif)',
        relationLabel: 'Lupa dimatikan/dirapikan (〜っぱなし)',
        diffNote:
          'Mengkritik perilaku ceroboh membiarkan keran/lampu/sepatu tergeletak terus.',
      },
    ],
  },
  {
    id: 'verb-aspect-ease',
    title: 'Tahap Aksi & Tingkat Kesulitan (始める・かける・切る・やすい・にくい)',
    shortTitle: 'Tahap & Kesulitan',
    tone: 'green',
    summary:
      'Pola kata kerja majemuk V-ます yang menunjukkan titik aksi (mulai, setengah jalan, selesai sempurna) serta tingkat kesulitan melakukannya.',
    keyDifferences: [
      '〜かける: baru setengah / hampir tapi berhenti ("kopi setengah diminum").',
      '〜やすい / 〜にくい (N4): sifat praktis mudah/susah secara fisik atau mekanis.',
      '〜がたい (N3): sulit secara emosional/psikologis ("sulit dipercaya / dimaafkan").',
      '〜かねる (N2): menolak halus secara sopan di layanan/bisnis ("kami sulit memenuhi...").',
    ],
    nodes: [
      {
        id: 'n3-mori-051',
        role: 'Titik awal dimulainya suatu proses',
        relationLabel: 'Mulai (〜始める)',
        diffNote:
          'Fokus pada mulainya tindakan berlanjut (mulai belajar, mulai turun hujan).',
      },
      {
        id: 'n3-sou-087',
        role: 'Terhenti di tengah / baru mau terjadi',
        relationLabel: 'Setengah jadi (〜かけ)',
        diffNote:
          'Benda dengan label かけ berarti belum selesai dikerjakan atau dikonsumsi.',
      },
      {
        id: 'n3-sou-088',
        role: 'Menyelesaikan karya sampai sempurna',
        relationLabel: 'Tuntas rapi (〜上げる)',
        diffNote:
          'Sering dipakai untuk masakan, laporan, atau hasil proyek yang rampung.',
      },
      {
        id: 'n3-sou-090',
        role: 'Melakukan sampai 100% habis/tuntas',
        relationLabel: 'Habis total (〜切る)',
        diffNote:
          'Menegaskan batas akhir maksimal ("percaya sepenuhnya", "habis dimakan").',
      },
      {
        id: 'n3-mori-050',
        role: 'Mengulang untuk memperbaiki hasil',
        relationLabel: 'Ulangi lagi (〜なおす)',
        diffNote:
          'Mengulang dari awal karena percobaan pertama belum memuaskan.',
      },
      {
        id: 'n4-064',
        role: 'Kemudahan / kesulitan sifat benda & fisik',
        relationLabel: 'Mudah vs Susah (やすい／にくい)',
        diffNote:
          'Untuk faktor objektif/fisik (pulpen gampang dipakai, jalan licin susah dilalui).',
      },
      {
        id: 'n3-mori-027',
        role: 'Sulit karena pertimbangan batin/logika berat',
        relationLabel: 'Sulit emosional (〜がたい)',
        diffNote:
          'Khusus kata kerja persepsi/perasaan seperti percaya, mengerti, atau memaafkan.',
      },
      {
        id: 'n2-127',
        role: 'Penolakan amat sopan & profesional',
        relationLabel: 'Sulit memenuhi (〜かねる)',
        diffNote:
          'Digunakan staf/perusahaan untuk menolak permintaan klien dengan halus.',
      },
      {
        id: 'n2-121',
        role: 'Ada kemungkinan logis hal itu terjadi',
        relationLabel: 'Bisa terjadi (〜得る)',
        diffNote:
          'Menilai secara objektif apakah suatu skenario mungkin terjadi (〜得ない = mustahil).',
      },
    ],
  },
  {
    id: 'uncontrollable-emotion',
    title: 'Emosi Tak Tertahankan (ずにはいられない・てたまらない・極まりない)',
    shortTitle: 'Emosi Kuat',
    tone: 'amber',
    summary:
      'Ekspresi ketika perasaan atau dorongan batin sudah terlalu besar hingga tidak bisa ditahan atau ditampung.',
    keyDifferences: [
      '〜ずにはいられない (N3): tidak bisa menahan diri untuk MELAKUKAN tindakan tertentu.',
      '〜てたまらない / 〜てならない / 〜てしかたがない (N3/N2): sensasi perasaan/tubuh terlalu kuat; てならない lebih halus untuk pikiran/perasaan yang muncul sendiri.',
      '〜極まりない (N1): tingkat sifat paling ekstrem di ragam tulis.',
    ],
    nodes: [
      {
        id: 'n3-mori-030',
        role: 'Tak tahan untuk tidak melakukan tindakan',
        relationLabel: 'Tak bisa menahan (〜ずにはいられない)',
        diffNote:
          'Selalu tentang dorongan berbuat aksi (jadi ketawa, jadi menangis, ingin menolong).',
      },
      {
        id: 'n3-mori-031',
        role: 'Rasa/keinginan saking kuatnya bikin bingung',
        relationLabel: 'Teramat sangat (〜てしかたがない)',
        diffNote:
          'Netral-sehari-hari untuk rindu, bosan, sakit, atau kesal berat.',
      },
      {
        id: 'n2-048',
        role: 'Sensasi fisik/emosi sampai nggak tahan',
        relationLabel: 'Nggak tahan! (〜てたまらない)',
        diffNote:
          'Penekanan kuat pada rasa menggebu (haus, gatal, ingin sekali bertemu).',
      },
      {
        id: 'n2-047',
        role: 'Perasaan muncul mendalam dengan sendirinya',
        relationLabel: 'Sangat terasa (〜てならない)',
        diffNote:
          'Lebih lembut & kontemplatif untuk rasa cemas, kasihan, atau heran.',
      },
      {
        id: 'n1-082',
        role: 'Kondisi mengganggu yang bikin kesal/tak tahan',
        relationLabel: 'Sangat mengganggu (〜てかなわない)',
        diffNote:
          'Hampir selalu bernada keluhan atas hal menyebalkan atau cuaca buruk.',
      },
      {
        id: 'n1-052',
        role: 'Emosi spontan yang tidak bisa disembunyikan',
        relationLabel: 'Tak terbendung (〜を禁じ得ない)',
        diffNote:
          'Gaya editorial/formal untuk simpati, air mata, atau kekaguman.',
      },
      {
        id: 'n1-051',
        role: 'Harapan atau cinta tulus tanpa henti',
        relationLabel: 'Tak henti (〜てやまない)',
        diffNote:
          'Hanya bersama kata kerja perasaan mulia (mendoakan, menghormati, mencintai).',
      },
      {
        id: 'n1-050',
        role: 'Penilaian sifat ekstrem (biasanya kritik)',
        relationLabel: 'Keterlaluan (〜極まりない)',
        diffNote:
          'Menempel langsung ke Adj-na seperti 不便, 失礼, 危険.',
      },
    ],
  },
  {
    id: 'voice-ability',
    title: 'Pasif, Kausatif & Kemampuan (受身・使役・可能)',
    shortTitle: 'Pasif & Kausatif',
    tone: 'blue',
    summary:
      'Mengubah pelaku dan sudut pandang dalam kalimat: kemampuan (可能形), dikenai tindakan atau dirugikan (受身), hingga menyuruh/mengizinkan (使役).',
    keyDifferences: [
      '受身形: "di-..." (bisa netral atau 迷惑の受け身 ketika merasa dirugikan/apes).',
      '使役形: makna ganda antara MEMAKSA/MENYURUH bawahan vs MENGIZINKAN anak melakukan.',
      '可能形 vs 〜ことができる: arti sama ("bisa"), namun ことができる lebih resmi/jelas.',
    ],
    nodes: [
      {
        id: 'n4-005',
        role: 'Bentuk potensial singkat kata kerja',
        relationLabel: 'Kemampuan (可能形)',
        diffNote:
          'Menunjukkan skill individu atau kemungkinan situasi di percakapan.',
      },
      {
        id: 'n5-062',
        role: 'Pola baku "dapat/bisa" untuk segala KK',
        relationLabel: 'Dasar (〜ことができる)',
        diffNote:
          'Lebih jelas strukturnya untuk pemula serta kalimat formal.',
      },
      {
        id: 'n3-mori-026',
        role: 'Sama sekali tidak ada jalan untuk melakukannya',
        relationLabel: 'Tak ada cara (〜ようがない)',
        diffNote:
          'Bukan kurang mampu diri sendiri, tapi situasinya buntu total.',
      },
      {
        id: 'n3-sou-002',
        role: 'Bentuk pasif lengkap N3 (netral + apes)',
        relationLabel: 'Pasif lengkap (受身形)',
        diffNote:
          'Menyatukan pasif langsung, pasif kepemilikan, dan pasif kerugian.',
      },
      {
        id: 'n4-039',
        role: 'Barang/bagian tubuhku kena dampak pihak lain',
        relationLabel: 'Pasif "kena" apes',
        diffNote:
          'Menonjolkan rasa kesal saat barang disentuh/dirusak atau kehujanan.',
      },
      {
        id: 'n3-sou-001',
        role: 'Menyuruh / membuat / mengizinkan orang melakukan',
        relationLabel: 'Kausatif (使役形)',
        diffNote:
          'Jika berpasangan dengan 〜てください menjadi "izinkan saya melakukan..." (〜させてください).',
      },
      {
        id: 'n4-073',
        role: 'Memohon izin dengan sopan',
        relationLabel: 'Izinkan saya (〜させてください)',
        diffNote:
          'Gabungan kausatif + meminta persetujuan lawan bicara.',
      },
    ],
  },
  {
    id: 'topic-perspective',
    title: 'Topik, Dasar & Sudut Pandang (について・にとって・として・に基づいて)',
    shortTitle: 'Topik & Dasar',
    tone: 'teal',
    summary:
      'Kumpulan pola penghubung kata benda sebelum menilai, berbicara, atau mengambil kebijakan—dibedakan menurut apakah itu topik bahasan, sudut pandang subjek, atau landasan hukum/data.',
    keyDifferences: [
      '〜について: topik yang dibahas/diteliti ("tentang"). Versi formal: 〜に関して.',
      '〜にとって: dilihat dari sudut kepentingan/dampak bagi seseorang ("bagi pelajar, ...").',
      '〜として: kapasitas, jabatan, atau peran resmi ("sebagai ketua...").',
      '〜に基づいて vs 〜に沿って vs 〜を踏まえて: ketiganya "berdasarkan"; 基づく = fondasi aturan/data; 沿う = mengikuti pedoman; 踏まえる = mempertimbangkan fakta terkini.',
    ],
    nodes: [
      {
        id: 'n3-sou-025',
        role: 'Topik diskusi, bacaan, atau pemikiran',
        relationLabel: 'Tentang (〜について)',
        diffNote:
          'Kata penghubung paling umum untuk topik bahasan.',
      },
      {
        id: 'n3-sou-023',
        role: 'Versi formal & luas dari について',
        relationLabel: 'Mengenai formal (〜に関する)',
        diffNote:
          'Dipakai di surat resmi, artikel, dan pengumuman.',
      },
      {
        id: 'n3-sou-063',
        role: 'Penilaian dilihat dari posisi/kepentingan X',
        relationLabel: 'Bagi (〜にとって)',
        diffNote:
          'Belakangnya berupa kata penilaian (penting, sulit, tak tergantikan).',
      },
      {
        id: 'n3-sou-043',
        role: 'Status, peran, atau kategori resmi',
        relationLabel: 'Sebagai (〜として)',
        diffNote:
          'Menunjukkan fungsi atau posisi ("hadir sebagai perwakilan sekolah").',
      },
      {
        id: 'n3-sou-084',
        role: 'Sikap kepada X / kontras kebalikan A vs B',
        relationLabel: 'Terhadap / sebaliknya (〜に対して)',
        diffNote:
          'Dua wajah: sikap hormat/marah terhadap seseorang, ATAU pembanding kontras A berbanding terbalik dengan B.',
      },
      {
        id: 'n3-mori-021',
        role: 'Mengambil tindakan dengan data/aturan sebagai dasar',
        relationLabel: 'Berdasarkan data (〜に基づいて)',
        diffNote:
          'Dasarnya kuat & terukur (riset, hukum, fakta).',
      },
      {
        id: 'n2-067',
        role: 'Mengikuti jalur fisik atau garis pedoman/rencana',
        relationLabel: 'Sesuai pedoman (〜に沿って)',
        diffNote:
          'Bisa berarti berjalan menyusuri sungai/jalan, atau bertindak mengikuti manual.',
      },
      {
        id: 'n1-075',
        role: 'Menyesuaikan persis kenyataan / situasi lapangan',
        relationLabel: 'Sesuai kenyataan (〜に即して)',
        diffNote:
          'Menekankan tidak kaku berteori, tetapi pas dengan kondisi riil.',
      },
      {
        id: 'n1-106',
        role: 'Melangkah setelah menimbang hasil/pengalaman',
        relationLabel: 'Mempertimbangkan (〜を踏まえて)',
        diffNote:
          'Menggunakan data/masukan sebelumnya sebagai pijakan keputusan baru.',
      },
      {
        id: 'n2-070',
        role: 'Pokok sengketa / perdebatan ramai di tengah',
        relationLabel: 'Seputar sengketa (〜をめぐって)',
        diffNote:
          'Banyak pihak berdiskusi, bersaing, atau memperebutkan satu isu.',
      },
    ],
  },
  {
    id: 'without-ignoring',
    title: 'Tanpa & Tidak Peduli (ないで・ずに・にかかわらず・をよそに)',
    shortTitle: 'Tanpa & Abai',
    tone: 'amber',
    summary:
      'Spektrum ekspresi dari sekadar "tanpa melakukan A" secara netral hingga "sama sekali mengabaikan kritikan, kekhawatiran, atau aturan".',
    nodes: [
      {
        id: 'n4-030',
        role: 'Melakukan B tanpa melakukan A (percakapan)',
        relationLabel: 'Tanpa santai (〜ないで)',
        diffNote:
          'Bisa untuk urutan cara sehari-hari ("minum kopi tanpa pakai gula").',
      },
      {
        id: 'n3-sou-039',
        role: 'Versi ringkas-tulis dari 〜ないで',
        relationLabel: 'Tanpa formal (〜ずに)',
        diffNote:
          'Bentuk baku tulis; する berubah menjadi せずに.',
      },
      {
        id: 'n2-084',
        role: 'Beruntung selesai tanpa harus mengalami A',
        relationLabel: 'Untung tak perlu (〜ずにすむ)',
        diffNote:
          'Menyorot kelegaan karena terhindar dari biaya, operasi, atau kerepotan.',
      },
      {
        id: 'n2-077',
        role: 'Membahas sambil mengesampingkan unsur X',
        relationLabel: 'Mengesampingkan (〜を抜きにして)',
        diffNote:
          'Berarti sengaja mengecualikan sesuatu ("tanpa basa-basi", "tanpa membicarakan harga").',
      },
      {
        id: 'n2-102',
        role: 'Berlaku sama tanpa memilih kriteria',
        relationLabel: 'Tanpa memandang (〜を問わず)',
        diffNote:
          'Umumnya untuk pasangan antonim/kategori (pria/wanita, usia, pengalaman).',
      },
      {
        id: 'n2-103',
        role: 'Tetap berlaku terlepas kondisi apa pun',
        relationLabel: 'Terlepas dari (〜にかかわらず)',
        diffNote:
          'Mirip を問わず, lebih sering pula menyambung ke pasangan ya/tidak atau baik/buruk.',
      },
      {
        id: 'n2-104',
        role: 'Bertindak bebas acuh terhadap orang/keadaan sekitar',
        relationLabel: 'Tak peduli (〜もかまわず)',
        diffNote:
          'Menunjukkan seseorang tidak memedulikan bahaya, hujan, atau tatapan orang lain.',
      },
      {
        id: 'n1-077',
        role: 'Cuek terhadap kekhawatiran/harapan orang lain',
        relationLabel: 'Acuh kritik (〜をよそに)',
        diffNote:
          'Aksi subjek bertolak belakang dengan kegelisahan atau nasihat di sekitarnya.',
      },
      {
        id: 'n1-078',
        role: 'Pantang menyerah menerjang rintangan besar',
        relationLabel: 'Tanpa gentar (〜をものともせず)',
        diffNote:
          'Bernada heroik/positif terhadap keberanian menghadapi keterbatasan atau badai.',
      },
    ],
  },
  {
    id: 'comparison-regret',
    title: 'Perbandingan, Kontras & Penyesalan (より・に比べて・反面・ばよかった)',
    shortTitle: 'Perbandingan',
    tone: 'blue',
    summary:
      'Membandingkan dua objek/sisi baik secara netral, menunjukkan sisi plus-minus satu hal yang sama, hingga menyesali pilihan masa lalu.',
    nodes: [
      {
        id: 'n5-041',
        role: 'Perbandingan dasar antara dua hal',
        relationLabel: 'Lebih dari (〜より)',
        diffNote:
          'Pola paling dasar membandingkan A vs B.',
      },
      {
        id: 'n5-042',
        role: 'Tingkat tertinggi (superlatif)',
        relationLabel: 'Paling (いちばん)',
        diffNote:
          'Memilih nomor satu di dalam satu kelompok.',
      },
      {
        id: 'n3-sou-086',
        role: 'Pembandingan langsung antar dua data/periode',
        relationLabel: 'Dibandingkan (〜に比べて)',
        diffNote:
          'Membawa nada objektif saat membandingkan tahun lalu vs sekarang atau A vs B.',
      },
      {
        id: 'n3-mori-025',
        role: 'Dua sisi berlawanan dari satu hal yang sama',
        relationLabel: 'Plus-minus (〜反面)',
        diffNote:
          'Menyebut keuntungan dan kelemahan yang melekat pada satu objek/pekerjaan yang sama.',
      },
      {
        id: 'n2-037',
        role: 'Membandingkan dua sudut berimbang ("sementara itu")',
        relationLabel: 'Di sisi lain (〜一方で)',
        diffNote:
          'Bisa menyorot dua hal berbeda yang sama-sama berjalan, atau sisi kontra yang tenang.',
      },
      {
        id: 'n2-064',
        role: 'Bertolak belakang dari prediksi/janji awal',
        relationLabel: 'Bertentangan (〜に反して)',
        diffNote:
          'Dipakai dengan harapan (期待), dugaan (予想), atau peraturan (規則).',
      },
      {
        id: 'n1-046',
        role: 'Kontras mencolok antara pihak terpuji dan tercela',
        relationLabel: 'Beda jauh (〜にひきかえ)',
        diffNote:
          'Membandingkan dua hal secara tajam dengan penilaian emosional pembicara.',
      },
      {
        id: 'n3-sou-091',
        role: 'Menyesali pilihan yang terlewat di masa lalu',
        relationLabel: 'Seharusnya dulu (〜ばよかった)',
        diffNote:
          'Dipakai saat mengandaikan diri mengambil langkah berbeda sebelumnya.',
      },
      {
        id: 'n3-sou-094',
        role: 'Sesal mendalam atas pengandaian tak terjadi',
        relationLabel: 'Andai saja padahal (〜たらのに)',
        diffNote:
          'Lebih penuh penyesalan karena membandingkan skenario ideal dengan kenyataan pahit.',
      },
    ],
  },
  {
    id: 'tendency-appearance',
    title: 'Kecenderungan & Penuh Unsur (だらけ・気味・がち・きらいがある)',
    shortTitle: 'Kecenderungan',
    tone: 'teal',
    summary:
      'Membedakan benda yang penuh tertutupi sesuatu (だらけ / まみれ / ずくめ) dan perilaku atau gejala yang sering berulang (気味 / がち / きらいがある).',
    keyDifferences: [
      '〜だらけ vs 〜まみれ: keduanya negatif ("penuh..."); まみれ khusus benda cair/debu yang menempel lengket (lumpur, keringat, darah), sedangkan だらけ lebih luas (penuh kesalahan, sampah, utang).',
      '〜気味: baru terasa gejala awalnya ("agak flu", "sedikit telat").',
      '〜がち: sering terjadi sebagai kecenderungan jangka panjang ("mudah sakit", "sering lupa").',
    ],
    nodes: [
      {
        id: 'n3-sou-006',
        role: 'Berkesan seperti... / gampang...',
        relationLabel: 'Kayak / sifat (〜っぽい)',
        diffNote:
          'Bernuansa kasual (kekanak-kanakan, cepat marah, kemerah-merahan).',
      },
      {
        id: 'n3-mori-028',
        role: 'Dipenuhi satu hal yang kurang rapi/baik',
        relationLabel: 'Penuh dengan (-) (〜だらけ)',
        diffNote:
          'Bisa dipakai pada kata benda konkret (lumpur) maupun abstrak (kesalahan).',
      },
      {
        id: 'n1-102',
        role: 'Berlumuran zat cair/bubuk kotor di permukaan',
        relationLabel: 'Berlumuran (〜まみれ)',
        diffNote:
          'Khusus zat yang menempel membasahi/mengotori (keringat, debu, darah, utang).',
      },
      {
        id: 'n1-101',
        role: 'Serba satu tema atau kejadian berturut-turut',
        relationLabel: 'Serba penuh (〜ずくめ)',
        diffNote:
          'Serba hitam, serba beruntung, penuh hal baik atau berturut hal buruk.',
      },
      {
        id: 'n2-116',
        role: 'Gejala ringan yang mulai terasa saat ini',
        relationLabel: 'Agak mulai (〜気味)',
        diffNote:
          'Masih tahap gejala awal (agak masuk angin, agak gemuk, agak gugup).',
      },
      {
        id: 'n2-117',
        role: 'Sering berulang sebagai kebiasaan kurang baik',
        relationLabel: 'Cenderung sering (〜がち)',
        diffNote:
          'Frekuensinya tinggi (sering telat, sering sakit, mudah mendung).',
      },
      {
        id: 'n1-034',
        role: 'Kecenderungan sikap/penilaian yang dikritik (formal)',
        relationLabel: 'Cenderung kritis (〜きらいがある)',
        diffNote:
          'Ragam formal untuk menunjuk kelemahan kecenderungan sifat orang atau kelompok.',
      },
    ],
  },
  {
    id: 'particles-demonstratives',
    title: 'Partikel & Kata Tunjuk Fondasi N5',
    shortTitle: 'Fondasi N5',
    tone: 'green',
    summary:
      'Pondasi tata bahasa Jepang tingkat N5: sistem kata tunjuk jarak 3 arah (こ・そ・あ・ど) dan peran partikel dasar tempat/alat/eksistensi.',
    nodes: [
      {
        id: 'n5-005',
        role: 'Kata tunjuk benda berdiri sendiri',
        relationLabel: 'Benda (これ・それ・あれ)',
        diffNote:
          'こ dekat pembicara, そ dekat lawan bicara, あ jauh dari keduanya.',
      },
      {
        id: 'n5-006',
        role: 'Kata tunjuk yang menempel di depan KB',
        relationLabel: 'Penentu + KB (この・その)',
        diffNote:
          'Harus selalu diikuti kata benda di belakangnya.',
      },
      {
        id: 'n5-007',
        role: 'Kata tunjuk tempat',
        relationLabel: 'Tempat (ここ・そこ・あそこ)',
        diffNote:
          'Menunjukkan lokasi titik keberadaan atau tujuan.',
      },
      {
        id: 'n5-008',
        role: 'Kata tunjuk arah & versi sopan tempat',
        relationLabel: 'Arah / sopan (こちら・そちら)',
        diffNote:
          'Juga dipakai untuk memperkenalkan seseorang atau mengarahkan tamu.',
      },
      {
        id: 'n5-019',
        role: 'Lokasi terjadinya suatu kegiatan (partikel で)',
        relationLabel: 'Tempat aksi (〜で)',
        diffNote:
          'Jika ada aktivitas dinamis (belajar, makan, main), gunakan で.',
      },
      {
        id: 'n5-033',
        role: 'Posisi keberadaan tetap (partikel に + あります／います)',
        relationLabel: 'Lokasi ada (〜に あります)',
        diffNote:
          'Untuk keberadaan pasif (hanya berada/tinggal di sana), gunakan に.',
      },
      {
        id: 'n5-035',
        role: 'Memperkenalkan apa saja yang ada di suatu tempat',
        relationLabel: 'Ada di tempat (に〜が)',
        diffNote:
          'Urutan tempat terlebih dulu lalu objeknya dengan が.',
      },
      {
        id: 'n5-013',
        role: 'Arah gerak pergi / datang / pulang',
        relationLabel: 'Arah gerak (〜へ)',
        diffNote:
          'Berfokus pada arah tujuannya (へ dibaca "e").',
      },
    ],
  },
  {
    id: 'triggers-outcomes',
    title: 'Pemicu Awal & Ujung Cerita (きっかけ・あげく・末・かいがあって)',
    shortTitle: 'Pemicu & Akhir',
    tone: 'amber',
    summary:
      'Menghubungkan titik awal mulainya sesuatu (きっかけ / 皮切りに) hingga puncak akhir dari suatu proses panjang (あげく / 末 / かいがあって).',
    keyDifferences: [
      '〜あげく (N2): proses panjang melelahkan yang berakhir dengan hasil BURUK/kecewa.',
      '〜末 (N2): proses amat panjang yang bisa berakhir baik maupun buruk (fokus pada durasi panjangnya).',
      '〜かいがあって (N2): hasil manis yang membuat semua usaha sebelumnya terasa terbayar!',
    ],
    nodes: [
      {
        id: 'n3-mori-004',
        role: 'Peristiwa pemicu dimulainya hobi/perubahan',
        relationLabel: 'Berawal dari (〜をきっかけに)',
        diffNote:
          'Fokus pada kejadian khusus yang memicu perubahan jangka panjang.',
      },
      {
        id: 'n2-093',
        role: 'Versi formal berita untuk pemicu bersejarah',
        relationLabel: 'Momentum (〜を契機として)',
        diffNote:
          'Dipakai pada perubahan sosial, politik, atau peristiwa bersejarah besar.',
      },
      {
        id: 'n3-mori-005',
        role: 'Sejak peristiwa A sampai sekarang terus berlanjut',
        relationLabel: 'Sejak (〜以来)',
        diffNote:
          'Periode harus masih bertahan sampai momen bicara sekarang.',
      },
      {
        id: 'n1-023',
        role: 'Mulai dari satu pembuka, rentetan acara menyusul',
        relationLabel: 'Diawali (〜を皮切りに)',
        diffNote:
          'Konser, kampanye, atau tren berantai yang mulai dari kota/tokoh pertama.',
      },
      {
        id: 'n2-042',
        role: 'Setelah panjang bertele-tele, berakhir buruk',
        relationLabel: 'Akhirnya buruk (〜あげく)',
        diffNote:
          'Umumnya bernada kecewa setelah lama ragu, bertengkar, atau berusaha keras.',
      },
      {
        id: 'n2-096',
        role: 'Keputusan/hasil final setelah melewati proses panjang',
        relationLabel: 'Setelah lama (〜末に)',
        diffNote:
          'Netral: akhir usaha bisa berakhir baik atau gagal setelah melewati banyak hal.',
      },
      {
        id: 'n1-035',
        role: 'Ujung perilaku buruk berturut-turut yang keterlaluan',
        relationLabel: 'Sampai akhirnya (-) (〜始末だ)',
        diffNote:
          'Kritik keras melihat akibat paling parah setelah rentetan kesalahan.',
      },
      {
        id: 'n2-097',
        role: 'Jerih payah akhirnya terbayar manis',
        relationLabel: 'Usaha terbayar (+) (〜かいがあって)',
        diffNote:
          'Menunjukkan kepuasan bahwa pengorbanan waktu & tenaga tidak sia-sia.',
      },
    ],
  },
  {
    id: 'listing-examples',
    title: 'Daftar, Contoh & Pilihan Paralel (や〜など・たり・やら・にしろ)',
    shortTitle: 'Daftar & Paralel',
    tone: 'teal',
    summary:
      'Cara menyebut daftar tak lengkap di berbagai tingkat kesopanan serta menyamakan beberapa pilihan paralel ("entah A maupun B, tetap sama saja").',
    nodes: [
      {
        id: 'n5-034',
        role: 'Menyebut contoh kata benda sebagian',
        relationLabel: 'Benda (〜や〜など)',
        diffNote:
          'Menunjukkan masih ada benda lain yang tak disebutkan.',
      },
      {
        id: 'n5-064',
        role: 'Menyebut beberapa contoh kegiatan bebas',
        relationLabel: 'Aktivitas (〜たり〜たり)',
        diffNote:
          'Urutan aktivitas tidak terikat kronologi.',
      },
      {
        id: 'n3-mori-053',
        role: 'Menyebut contoh santai di percakapan',
        relationLabel: 'Santai (〜とか〜とか)',
        diffNote:
          'Lebih fleksibel dan kasual dari や〜など serta bisa juga memakai kata kerja.',
      },
      {
        id: 'n2-108',
        role: 'Dimulai dengan menyebut tokoh/contoh utama',
        relationLabel: 'Mulai dari (〜をはじめ)',
        diffNote:
          'Menonjolkan figur paling penting dulu, lalu menyertakan kelompoknya.',
      },
      {
        id: 'n2-112',
        role: 'Campur aduk bermacam hal terasa berat/repot',
        relationLabel: 'Campur aduk (〜やら〜やら)',
        diffNote:
          'Sering bernada kewalahan karena masalah atau tugas datang bertumpuk.',
      },
      {
        id: 'n2-113',
        role: 'Baik pilihan A maupun B kesimpulannya sama',
        relationLabel: 'Mau A atau B (〜にしろ〜にしろ)',
        diffNote:
          'Dua opsi berbeda tidak mengubah tuntutan atau kebenaran pernyataan utama.',
      },
      {
        id: 'n1-108',
        role: 'Versi sangat formal & sastra dari 〜にしろ',
        relationLabel: 'Formal (〜であれ〜であれ)',
        diffNote:
          'Dipakai untuk prinsip universal tanpa membeda-bedakan status.',
      },
      {
        id: 'n1-111',
        role: 'Menawarkan contoh pilihan bebas ("entah A atau B")',
        relationLabel: 'Silakan pilih (〜なり〜なり)',
        diffNote:
          'Pembicara mempersilakan lawan bicara mengambil opsi mana saja yang dirasa baik.',
      },
    ],
  },
  {
    id: 'strong-negation',
    title: 'Penyangkalan Kuat & Ketidakmungkinan (少しも・決して・っこない・べくもない)',
    shortTitle: 'Sangkal Kuat',
    tone: 'amber',
    summary:
      'Tingkatan penolakan total dari penyangkal kadar nol sehari-hari hingga keyakinan mustahil dilakukan.',
    nodes: [
      {
        id: 'n3-sou-122',
        role: 'Sedikit pun tidak ada/terasa',
        relationLabel: 'Sedikit pun tidak (少しも)',
        diffNote:
          'Menekankan jumlah atau kadar benar-benar nol persen.',
      },
      {
        id: 'n3-sou-124',
        role: 'Penolakan total terhadap sifat/kenyataan',
        relationLabel: 'Sama sekali tidak (まったく〜ない)',
        diffNote:
          'Umum untuk menegaskan ketidakmengertian atau ketidaksesuaian total.',
      },
      {
        id: 'n3-sou-123',
        role: 'Larangan atau sumpah tegas tidak akan pernah',
        relationLabel: 'Takkan pernah (決して〜ない)',
        diffNote:
          'Tekad amat kuat dari pembicara ("tak akan pernah lupa seumur hidup").',
      },
      {
        id: 'n3-sou-125',
        role: 'Frekuensi amat jarang terjadi',
        relationLabel: 'Jarang sekali (めったに〜ない)',
        diffNote:
          'Khusus frekuensi kemunculan peristiwa.',
      },
      {
        id: 'n2-038',
        role: 'Mustahil terjadi dengan nada kasual penuh percaya diri',
        relationLabel: 'Nggak mungkin lah! (〜っこない)',
        diffNote:
          'Percakapan santai menyatakan hal itu jelas tak bakal berhasil.',
      },
      {
        id: 'n2-041',
        role: 'Prediksi pesimis hampir tak mungkin terwujud',
        relationLabel: 'Kayaknya tak bakal (〜そうもない)',
        diffNote:
          'Menilai dari tanda fisik/situasi bahwa proses tidak akan selesai tepat waktu.',
      },
      {
        id: 'n1-042',
        role: 'Mustahil dicapai / diketahui (formal tinggi)',
        relationLabel: 'Mustahil formal (〜べくもない)',
        diffNote:
          'Sastra/berita: sesuatu yang bahkan tak mungkin diharap atau dibayangkan.',
      },
    ],
  },
  {
    id: 'dependency-fit',
    title: 'Ketergantungan & Kesesuaian (によって・次第で・いかんでは・なりに)',
    shortTitle: 'Tergantung & Sesuai',
    tone: 'green',
    summary:
      'Bagaimana hasil berubah bergantung variabel penentu, atau bagaimana tindakan menyesuaikan peran, waktu, serta kapasitas sendiri.',
    nodes: [
      {
        id: 'n3-sou-024',
        role: 'Berbeda tergantung faktor / oleh / melalui',
        relationLabel: 'Tergantung (〜によって)',
        diffNote:
          'Berarti "berbeda-beda tergantung orang/negara/waktu" atau "oleh (penemu)".',
      },
      {
        id: 'n3-sou-054',
        role: 'Melakukan persis sesuai instruksi / kabar',
        relationLabel: 'Persis sesuai (〜とおり)',
        diffNote:
          'Meniru persis pola atau langkah tanpa penyimpangan.',
      },
      {
        id: 'n2-078',
        role: 'Hasil akhirnya ditentukan penuh oleh faktor X',
        relationLabel: 'Ditentukan oleh (〜次第で)',
        diffNote:
          'Menunjuk satu faktor penentu ("semua tergantung usahamu").',
      },
      {
        id: 'n2-065',
        role: 'Menyesuaikan secara proporsional dengan kondisi',
        relationLabel: 'Disesuaikan (〜に応じて)',
        diffNote:
          'Mis. biaya sesuai usia, tingkat soal sesuai kemampuan peserta.',
      },
      {
        id: 'n1-074',
        role: 'Variasi formal & resmi dari 〜次第で',
        relationLabel: 'Tergantung resmi (〜いかんでは)',
        diffNote:
          'Dipakai pada keputusan hukum, medis, atau kebijakan resmi.',
      },
      {
        id: 'n1-076',
        role: 'Hasil berubah bergantung CARA menangani/melihatnya',
        relationLabel: 'Tergantung caranya (〜ようによっては)',
        diffNote:
          'Menempel ke akar V-ます + よう.',
      },
      {
        id: 'n1-092',
        role: 'Sesuai kadar/kemampuan sendiri (rendah hati/hangat)',
        relationLabel: 'Versi sendiri (〜なりに)',
        diffNote:
          'Mengakui tidak sempurna seperti ahli, tetapi usaha terbaik sesuai posisi diri.',
      },
    ],
  },
  {
    id: 'replacement-exchange',
    title: 'Pengganti, Imbalan & Alih-alih (に代わり・かわりに・ないで)',
    shortTitle: 'Pengganti & Imbalan',
    tone: 'blue',
    summary:
      'Membedakan menggantikan peran resmi orang lain (に代わり), barter/tukar manfaat (かわりに), dan melakukan V2 alih-alih V1.',
    nodes: [
      {
        id: 'n3-sou-064',
        role: 'Mengambil alih jabatan atau mewakili secara resmi',
        relationLabel: 'Mewakili (〜に代わり)',
        diffNote:
          'Khusus mewakili sosok/pihak (mewakili pimpinan yang berhalangan hadir).',
      },
      {
        id: 'n3-sou-065',
        role: 'Sebagai pengganti / imbalan timbal balik',
        relationLabel: 'Imbalan / alih (〜かわりに)',
        diffNote:
          'Lebih luas: bisa bertukar barang/tugas ("saya masakkan, gantinya kamu cuci piring") atau mengakui kompensasi sifat.',
      },
      {
        id: 'n4-028',
        role: 'Alih-alih melakukan V1, malah memilih V2',
        relationLabel: 'Alih-alih (V1ないで V2)',
        diffNote:
          'Memilih tindakan alternatif langsung pada dua kata kerja berurutan.',
      },
    ],
  },
  {
    id: 'requests-permission',
    title: 'Permintaan, Ajakan & Izin (てください・てもいい・ませんか・願う)',
    shortTitle: 'Permintaan & Izin',
    tone: 'green',
    summary:
      'Gradasi kesopanan saat meminta tolong, mengajak, memberi izin, dan menolak — dari percakapan akrab sampai pengumuman resmi.',
    nodes: [
      {
        id: 'n5-048',
        role: 'Meminta tolong atau mempersilakan secara standar',
        relationLabel: 'Tolong (〜てください)',
        diffNote:
          'Paling umum & aman ke teman, kenalan, atau situasi umum.',
      },
      {
        id: 'n4-055',
        role: 'Meminta tolong dengan tingkat kesopanan tinggi',
        relationLabel: 'Maukah Anda (〜てくださいませんか)',
        diffNote:
          'Lebih sopan dan memberi ruang menolak untuk guru, atasan, atau klien.',
      },
      {
        id: 'n4-076',
        role: 'Mempersilakan atau instruksi hormat resmi',
        relationLabel: 'Silakan hormat (お〜ください)',
        diffNote:
          'Lazim di resepsionis, stasiun, buku panduan, dan layanan pelanggan.',
      },
      {
        id: 'n1-118',
        role: 'Permintaan resmi papan pengumuman/bisnis',
        relationLabel: 'Mohon resmi (お／ご〜願う)',
        diffNote:
          'Gaya pengumuman tertulis agar pengunjung mematuhi aturan.',
      },
      {
        id: 'n5-050',
        role: 'Meminta atau memberi izin standar',
        relationLabel: 'Boleh (〜てもいい)',
        diffNote:
          'Boleh dipakai santai ataupun sopan dengan です.',
      },
      {
        id: 'n2-125',
        role: 'Memohon izin dengan sangat sopan & halus',
        relationLabel: 'Bolehkah saya (〜てもよろしいでしょうか)',
        diffNote:
          'Dipakai kepada atasan, dosen, atau saat wawancara kerja.',
      },
      {
        id: 'n5-018',
        role: 'Mengajak bersama dengan sopan sambil menghormati pilihan',
        relationLabel: 'Ajakan sopan (〜ませんか)',
        diffNote:
          'Memberi lawan bicara kebebasan menolak secara halus.',
      },
      {
        id: 'n5-069',
        role: 'Ajakan santai ke teman akrab',
        relationLabel: 'Ajakan kasual (〜ない？)',
        diffNote:
          'Bentuk kasual dari 〜ませんか.',
      },
    ],
  },
  {
    id: 'experience-frequency',
    title: 'Pengalaman, Kadang-kadang & Pengulangan (たことがある・たびに・そばから)',
    shortTitle: 'Pengalaman & Rutin',
    tone: 'teal',
    summary:
      'Membedakan pengalaman masa lalu (たことがある), kejadian sesekali (ことがある), pengulangan pasti (たびに / につけ), serta pengulangan cepat yang melelahkan (そばから).',
    keyDifferences: [
      'Ｖたことがある (N5): pengalaman ("pernah minimal sekali seumur hidup").',
      'Ｖることがある (N3): frekuensi ("kadang-kadang terjadi...").',
      '〜たびに (N3) vs 〜につけ (N2): たびに setiap kali melakukan/melihat X; につけ setiap kali terjadi X, muncul PERASAAN/ingatan Y.',
    ],
    nodes: [
      {
        id: 'n5-066',
        role: 'Pengalaman di masa lalu (sudah pernah atau belum)',
        relationLabel: 'Pernah (〜たことがある)',
        diffNote:
          'Selalu memakai kata kerja bentuk lampau た.',
      },
      {
        id: 'n3-mori-059',
        role: 'Frekuensi sesekali / kadang-kadang terjadi',
        relationLabel: 'Kadang-kadang (Ｖる + ことがある)',
        diffNote:
          'Memakai bentuk kamus る atau ない.',
      },
      {
        id: 'n3-sou-050',
        role: 'Setiap kali A terjadi, B ikut berulang',
        relationLabel: 'Setiap kali (〜たびに)',
        diffNote:
          'Berfokus pada pengulangan dua hal atau kebiasaan rutin tiap momen itu.',
      },
      {
        id: 'n2-062',
        role: 'Setiap kali teringat/melihat A, rasa B muncul',
        relationLabel: 'Tiap teringat (〜につけ)',
        diffNote:
          'Hasil B berupa emosi alami (kangen, sedih, bersyukur, teringat).',
      },
      {
        id: 'n3-mori-044',
        role: 'Teratur setiap satuan waktu, orang, atau benda',
        relationLabel: 'Per unit (〜ごとに)',
        diffNote:
          'Setiap bulan, setiap kelompok, setiap 100 yen.',
      },
      {
        id: 'n3-mori-043',
        role: 'Interval berselang jeda tetap',
        relationLabel: 'Selang jeda (〜おきに)',
        diffNote:
          '1日おきに = berselang 1 hari (hari ini ada, besok libur, lusa ada).',
      },
      {
        id: 'n1-060',
        role: 'Baru saja beres A, langsung muncul lagi / lupa lagi',
        relationLabel: 'Terus berulang cepat (〜そばから)',
        diffNote:
          'Bernuansa frustrasi ringan karena baru selesai dilakukan langsung sia-sia lagi.',
      },
      {
        id: 'n1-113',
        role: 'Dua aksi terus silih berganti berulang',
        relationLabel: 'Silih berganti (〜ては〜、〜ては〜)',
        diffNote:
          'Menggambarkan siklus tindakan A lalu B yang terus terulang.',
      },
    ],
  },
  {
    id: 'definition-clarification',
    title: 'Definisi, Pelurusan & Penegasan (とは・ということ・つまり・にほかならない)',
    shortTitle: 'Definisi & Inti',
    tone: 'blue',
    summary:
      'Pola untuk mendefinisikan istilah (とは / ということ), menyimpulkan maksud lawan bicara (つまり), hingga menegaskan inti sejati (にほかならない).',
    nodes: [
      {
        id: 'n2-072',
        role: 'Mendefinisikan arti atau hakikat istilah X',
        relationLabel: 'Adalah (〜とは)',
        diffNote:
          'Gaya kamus/artikel untuk menjelaskan "yang disebut X adalah...".',
      },
      {
        id: 'n3-sou-030',
        role: 'Menyebut nama istilah atau memaknai fakta',
        relationLabel: 'Yang disebut (〜ということ)',
        diffNote:
          'Menjelaskan maksud suatu pernyataan atau berita.',
      },
      {
        id: 'n2-071',
        role: 'Asosiasi langsung saat mendengar kata X',
        relationLabel: 'Kalau bicara soal (〜というと)',
        diffNote:
          'Asosiasi otomatis dari nama daerah, musim, atau topik (kalau Kyoto ya kuil).',
      },
      {
        id: 'n3-sou-031',
        role: 'Membelokkan obrolan terkait kata yang baru muncul',
        relationLabel: 'Ngomong-ngomong (〜といえば)',
        diffNote:
          'Mirip というと, lebih santai untuk berpindah topik pembicaraan.',
      },
      {
        id: 'n3-sou-079',
        role: 'Merangkum panjang lebar jadi satu simpulan jelas',
        relationLabel: 'Artinya / singkatnya (つまり)',
        diffNote:
          'Mengonfirmasi inti pembicaraan dalam satu kalimat singkat.',
      },
      {
        id: 'n2-053',
        role: 'Meluruskan pilihan kata yang lebih akurat',
        relationLabel: 'Lebih tepatnya (〜というより)',
        diffNote:
          'Daripada disebut A, istilah B terasa lebih pas menggambarkan realita.',
      },
      {
        id: 'n2-049',
        role: 'Penegasan mutlak satu-satunya inti penyebab',
        relationLabel: 'Tidak lain (〜にほかならない)',
        diffNote:
          'Menolak sebab lain dan menegaskan ini adalah esensi sejatinya.',
      },
    ],
  },
  {
    id: 'formal-occasions',
    title: 'Momen Resmi & Titik Penting (とき・際・にあたって・に先立って・にあって)',
    shortTitle: 'Momen Resmi',
    tone: 'amber',
    summary:
      'Pengembangan kata penghubung waktu "saat/ketika" dari percakapan N5 (〜とき) menuju pidato, acara formal, serta latar situasi bersejarah.',
    nodes: [
      {
        id: 'n5-075',
        role: 'Saat / ketika standar sehari-hari',
        relationLabel: 'Ketika dasar (〜とき)',
        diffNote:
          'Bisa dipakai pada kata kerja, kata sifat, maupun kata benda.',
      },
      {
        id: 'n3-mori-038',
        role: 'Saat / ketika versi formal surat & instruksi',
        relationLabel: 'Ketika formal (〜際に)',
        diffNote:
          'Lazim di pengumuman bandara, formulir resmi, atau aturan keselamatan.',
      },
      {
        id: 'n3-mori-037',
        role: 'Menjelang momen besar atau awal babak baru',
        relationLabel: 'Menjelang (〜にあたって)',
        diffNote:
          'Pidato pembukaan, peringatan, atau langkah besar yang penuh makna positif.',
      },
      {
        id: 'n3-mori-040',
        role: 'Langkah persiapan resmi sebelum acara utama',
        relationLabel: 'Sebelum resmi (〜に先立って)',
        diffNote:
          'Selalu tentang acara atau prosedur resmi yang mendahului acara inti.',
      },
      {
        id: 'n1-093',
        role: 'Di tengah kondisi khusus/krisis tertentu',
        relationLabel: 'Dalam kondisi (〜にあって)',
        diffNote:
          'Menyorot konteks situasi berat/langka tempat sebuah sikap terpuji muncul.',
      },
      {
        id: 'n1-094',
        role: 'Justru pada titik istimewa itu / baru saat mencapai usia X',
        relationLabel: 'Pada titik (〜にして)',
        diffNote:
          'Menegaskan pencapaian atau kenyataan di usia/momen tertentu yang tidak biasa.',
      },
    ],
  },
  {
    id: 'evidence-judgement',
    title: 'Sudut Penilaian & Standar Peran (から言うと・ところをみると・たる・ともなると)',
    shortTitle: 'Penilaian & Status',
    tone: 'blue',
    summary:
      'Menarik kesimpulan dari sudut pandang/bukti konkret dan menilai standar ideal sesuai posisi atau status seseorang.',
    nodes: [
      {
        id: 'n2-107',
        role: 'Menilai kesimpulan dilihat dari sudut tertentu',
        relationLabel: 'Dilihat dari (〜から言うと)',
        diffNote:
          'Berarti "kalau dinilai dari data/pengalaman/sudut pandang A, maka...".',
      },
      {
        id: 'n2-106',
        role: 'Menebak fakta di balik bukti yang tampak',
        relationLabel: 'Melihat kenyataan (〜ところをみると)',
        diffNote:
          'Mengambil kesimpulan logis dari tanda yang terlihat pada pihak lain.',
      },
      {
        id: 'n1-096',
        role: 'Tuntutan etika sebagai pemegang status terhormat',
        relationLabel: 'Sebagai seorang (〜たる)',
        diffNote:
          'Untuk profesi/peran terhormat (dokter, pemimpin, hakim, guru).',
      },
      {
        id: 'n1-044',
        role: 'Tindakan memalukan yang tak pantas dilakukan posisi X',
        relationLabel: 'Tak pantas bagi (〜あるまじき)',
        diffNote:
          'Kebalikan moral dari たる: mengutuk perilaku tercela pejabat atau profesional.',
      },
      {
        id: 'n1-098',
        role: 'Bila sudah mencapai level/status tinggi X',
        relationLabel: 'Kalau sudah tingkat (〜ともなると)',
        diffNote:
          'Menunjukkan konsekuensi wajar (beban, gaji, skala) di level puncak.',
      },
      {
        id: 'n1-095',
        role: 'Sudah sepatutnya begitu menurut keadilan/logika',
        relationLabel: 'Sepantasnya (〜てしかるべきだ)',
        diffNote:
          'Versi tingkat tinggi N1 dari 〜べきだ untuk pendapat tegas resmi.',
      },
    ],
  },
  {
    id: 'youni-family',
    title: 'Keluarga 〜ように (Tujuan · Doa · Kebiasaan · Perumpamaan)',
    shortTitle: 'Pola ように',
    tone: 'green',
    summary:
      'Pola 〜ように punya banyak cabang yang sering tertukar: tujuan kondisi non-volisional (〜ように), doa/harapan (〜ますように), perubahan alami (〜ようになる), upaya sadar (〜ようにする), menyuruh halus (〜ように言う), hingga perbandingan (〜ようだ) dan tujuan langsung (〜ために).',
    keyDifferences: [
      '〜ように (tujuan) vs 〜ために (tujuan): ように dipakai untuk target yang tidak dikontrol penuh (bisa/tidak lupa/terdengar), sedangkan ために untuk tujuan yang sengaja dilakukan langsung oleh subjek.',
      '〜ますように: BUKAN tujuan tindakan, melainkan doa/harapan murni ("Semoga lulus", "Semoga besok cerah").',
      '〜ようになる vs 〜ようにする: ようになる = perubahan kemampuan/kebiasaan yang terjadi alami; ようにする = usaha/komitmen sadar yang sengaja dibiasakan.',
      '〜ように (sebagaimana) & 〜ようだ: merujuk contoh/fakta atau kemiripan ("seperti yang dijelaskan" / "tampaknya seperti").',
    ],
    nodes: [
      {
        id: 'n3-sou-011',
        role: 'Tujuan agar kondisi target tercapai (non-volisional)',
        relationLabel: 'Tujuan kondisi target',
        diffNote:
          'Dipakai dengan kata kerja potensial/negatif/keadaan ("agar bisa...", "agar tidak lupa"); beda dengan 〜ために yang langsung dikontrol subjek.',
      },
      {
        id: 'n3-sou-014',
        role: 'Doa & harapan murni ("Semoga...")',
        relationLabel: 'Doa & harapan murni',
        diffNote:
          'Bukan tujuan dari suatu aksi, melainkan harapan/doa tulus (mis. di kuil atau kartu ucapan: "Semoga cepat sembuh").',
      },
      {
        id: 'n3-sou-009',
        role: 'Perubahan kemampuan atau kebiasaan secara bertahap',
        relationLabel: 'Perubahan alami (jadi bisa)',
        diffNote:
          'Fokus pada hasil perubahan yang akhirnya terjadi (dulu tidak bisa -> sekarang bisa); beda dengan 〜ようにする yang berupa usaha sadar.',
      },
      {
        id: 'n3-sou-010',
        role: 'Usaha sadar / membiasakan diri melakukan sesuatu',
        relationLabel: 'Upaya & komitmen sadar',
        diffNote:
          'Menunjukkan tekad aktif pembicara untuk mengusahakan kebiasaan (mis. "usahakan tidur cepat tiap malam"), bukan perubahan otomatis.',
      },
      {
        id: 'n3-sou-035',
        role: 'Menyampaikan perintah atau permintaan tidak langsung',
        relationLabel: 'Menyuruh / meminta agar',
        diffNote:
          'Mengutip instruksi agar orang lain melakukan/tidak melakukan sesuatu ("Dokter menyuruh agar banyak istirahat").',
      },
      {
        id: 'n3-sou-013',
        role: 'Imbauan / perintah halus tanpa kata 言う',
        relationLabel: 'Imbauan / perintah halus',
        diffNote:
          'Lebih sopan dan lembut daripada bentuk perintah langsung (〜てください / 〜なさい), umum di pengumuman atau catatan.',
      },
      {
        id: 'n3-sou-012',
        role: 'Merujuk contoh atau info ("Sebagaimana...")',
        relationLabel: 'Merujuk contoh / fakta',
        diffNote:
          'Bukan tujuan maupun doa, melainkan bermakna "seperti yang sudah diketahui / seperti contoh di papan".',
      },
      {
        id: 'n4-056',
        role: 'Tujuan langsung yang disengaja subjek ("Demi / untuk")',
        relationLabel: 'Tujuan langsung (disengaja)',
        diffNote:
          'Kontras utama 〜ように: subjek mengontrol penuh aksinya dan kalimat depan-belakang punya subjek yang sama.',
      },
      {
        id: 'n4-072',
        role: 'Dugaan dari pengamatan / indra sendiri',
        relationLabel: 'Dugaan dari indra',
        diffNote:
          'Bermakna "sepertinya/tampaknya" berdasarkan bukti yang dilihat atau dirasakan sendiri oleh pembicara.',
      },
      {
        id: 'n3-sou-102',
        role: 'Perumpamaan kuat ("Bagaikan / persis seperti")',
        relationLabel: 'Perumpamaan dramatis',
        diffNote:
          'Menambahkan まるで untuk menekankan kemiripan kiasan yang kuat meski sebenarnya bukan hal itu.',
      },
      {
        id: 'n2-080',
        role: 'Tampak seakan-akan nyata padahal kenyataannya tidak',
        relationLabel: 'Seakan-akan (padahal tidak)',
        diffNote:
          'Lebih formal dan kuat daripada まるで〜ようだ; menyoroti kesan luar yang bertolak belakang dengan kenyataan.',
      },
      {
        id: 'n4-036',
        role: 'Bentuk dasar N4 tujuan ("Supaya / biar")',
        relationLabel: 'Dasar N4 (supaya)',
        diffNote:
          'Fondasi N4 untuk menyatakan tujuan tercapainya suatu keadaan yang tidak dikendalikan langsung.',
      },
    ],
  },
  {
    id: 'bakari-family',
    title: 'Keluarga 〜ばかり (Baru Saja · Melulu · Makin · Akibat)',
    shortTitle: 'Pola ばかり',
    tone: 'amber',
    summary:
      'Satu kata 〜ばかり bisa berarti sangat berbeda tergantung sambungannya: Vたばかり (baru saja), N/Vてばかり (melulu/terus-terusan negatif), Vるばかりだ (makin memburuk), hingga 〜ばかりに (gara-gara satu hal saja).',
    keyDifferences: [
      '〜たばかり (N4/N3): "baru saja terjadi" menurut rasa pembicara (bisa menit sampai bulan).',
      'Nばかり / 〜てばかりいる: "itu-itu melulu" — dominan satu hal saja, bernuansa keluhan/negatif.',
      '〜ばかりだ: "makin lama makin..." — tren satu arah, umumnya memburuk.',
      '〜ばかりに (N2): "hanya gara-gara satu sebab ini..." — berujung hasil buruk dan penyesalan.',
    ],
    nodes: [
      {
        id: 'n4-068',
        role: 'Baru saja terjadi menurut perasaan pembicara',
        relationLabel: 'Baru saja (subjektif)',
        diffNote:
          'Bisa dipakai walau sudah lewat minggu/bulan asalkan pembicara merasa masih baru; beda dengan 〜たところ yang benar-benar barusan.',
      },
      {
        id: 'n3-mori-041',
        role: 'Kondisi baru terjadi dan masih terasa segar',
        relationLabel: 'Baru selesai (masih fresh)',
        diffNote:
          'Menekankan bahwa kejadiannya belum lama berlalu sehingga pengaruhnya masih terasa sekarang.',
      },
      {
        id: 'n3-sou-018',
        role: 'Hanya itu-itu melulu / terlalu dominan',
        relationLabel: 'Itu-itu melulu (negatif)',
        diffNote:
          'Menyoroti hal yang terlalu banyak atau berulang dengan nada mengeluh atau tidak suka.',
      },
      {
        id: 'n2-082',
        role: 'Kebiasaan terus-terusan melakukan V saja',
        relationLabel: 'Kerjanya V terus-terusan',
        diffNote:
          'Khusus mengkritik perilaku berulang yang tidak produktif ("main game terus", "mengeluh terus").',
      },
      {
        id: 'n3-mori-020',
        role: 'Perubahan satu arah yang terus berlanjut',
        relationLabel: 'Makin lama makin memburuk',
        diffNote:
          'Menunjukkan tren yang terus bergerak ke satu arah (biasanya negatif, mis. harga naik terus, badan makin lemah).',
      },
      {
        id: 'n3-sou-083',
        role: 'Bukan hanya A, bahkan B juga (mengejutkan)',
        relationLabel: 'Bukan hanya A, bahkan B',
        diffNote:
          'Lebih kuat dan bernuansa terkejut dibanding 〜だけでなく; menumpuk fakta kedua yang lebih ekstrem.',
      },
      {
        id: 'n3-mori-052',
        role: 'Tidak hanya A, tetapi juga B (formal)',
        relationLabel: 'Tidak hanya... tapi juga',
        diffNote:
          'Lebih formal dan netral daripada 〜ばかりか; menambah poin setara dalam tulisan atau pidato.',
      },
      {
        id: 'n2-043',
        role: 'Hanya gara-gara satu sebab, berujung sesal',
        relationLabel: 'Gara-gara 1 sebab (sesal)',
        diffNote:
          'Menekankan satu penyebab tunggal yang berakibat fatal atau sangat disesalkan.',
      },
      {
        id: 'n1-091',
        role: 'Tampak seakan-akan hampir pecah / terjadi',
        relationLabel: 'Seakan hampir terjadi (N1)',
        diffNote:
          'Menggambarkan ekspresi atau keadaan yang nyaris meledak/terjadi (mis. "seakan mau menangis").',
      },
    ],
  },
  {
    id: 'tokoro-family',
    title: 'Keluarga 〜ところ (Titik Waktu · Pas Sedang · Hampir · Ternyata)',
    shortTitle: 'Pola ところ',
    tone: 'blue',
    summary:
      'Pola 〜ところ menangkap momen tepat sebuah aksi: fase waktu (〜ところです), kejadian menyela (〜ところに), nyaris celaka (〜るところだった), hasil setelah dicoba (〜たところ), hingga sia-sia (〜たところで).',
    keyDifferences: [
      '〜ところです (N4): menandai titik waktu persis (baru mau / sedang / baru saja selesai).',
      '〜ところに (N3): tepat di momen A sedang berlangsung, kejadian B tiba-tiba datang menyela.',
      'Ｖるところだった (N3): nyaris terjadi hal buruk, tapi untung tidak jadi.',
      '〜たところ (N3/N2): setelah mencoba melakukan A, ternyata mendapat temuan/hasil B.',
    ],
    nodes: [
      {
        id: 'n4-067',
        role: 'Titik waktu tepat (baru mau / sedang / baru saja)',
        relationLabel: 'Fase waktu tepat',
        diffNote:
          'Berubah makna sesuai bentuk kata kerja: Vる (baru mau), Vている (sedang), Vた (baru saja selesai detik ini).',
      },
      {
        id: 'n3-mori-042',
        role: 'Tepat baru saja selesai dilakukan',
        relationLabel: 'Baru selesai detik ini',
        diffNote:
          'Jauh lebih dekat ke waktu sekarang (hitungan detik/menit) dibanding 〜たばかり yang subjektif.',
      },
      {
        id: 'n3-mori-039',
        role: 'Pas sedang A, tiba-tiba B menyela/terjadi',
        relationLabel: 'Tiba-tiba menyela momen',
        diffNote:
          'Menekankan kebetulan waktu saat B muncul persis ketika A sedang berlangsung (sering mengganggu/tak terduga).',
      },
      {
        id: 'n3-sou-115',
        role: 'Hampir saja celaka / nyaris terjadi hal buruk',
        relationLabel: 'Nyaris terjadi (untung tidak)',
        diffNote:
          'Kejadian buruk sudah di ambang terjadi, tetapi akhirnya berhasil lolos/selamat.',
      },
      {
        id: 'n3-sou-117',
        role: 'Setelah mencoba A, ternyata dapat hasil/temuan B',
        relationLabel: 'Dicoba lalu ternyata...',
        diffNote:
          'Bukan tentang waktu baru selesai, melainkan hasil atau respons yang baru diketahui setelah melakukan A.',
      },
      {
        id: 'n2-106',
        role: 'Menarik dugaan dari fakta yang terlihat',
        relationLabel: 'Dugaan dari fakta (みると)',
        diffNote:
          'Melihat situasi nyata A di depan mata, pembicara menyimpulkan dugaan B.',
      },
      {
        id: 'n1-007',
        role: 'Biarpun A dilakukan, hasilnya tetap percuma',
        relationLabel: 'Biarpun dicoba, percuma',
        diffNote:
          'Bernuansa pesimis/sia-sia; bahkan bila aksi A dilakukan, keadaan tidak akan berubah.',
      },
      {
        id: 'n1-063',
        role: 'Pembuka sopan saat merepotkan di waktu sibuk',
        relationLabel: 'Pembuka sopan (di tengah...)',
        diffNote:
          'Dipakai dalam surat/ucapan terima kasih resmi ("Di tengah kesibukan Anda, terima kasih...").',
      },
    ],
  },
];

// Validate curated IDs
const seenClusterIds = new Set();
for (const c of CLUSTERS) {
  if (seenClusterIds.has(c.id)) {
    throw new Error(`Duplicate cluster id: ${c.id}`);
  }
  seenClusterIds.add(c.id);
  const seenNodes = new Set();
  for (const n of c.nodes) {
    if (!validIds.has(n.id)) {
      throw new Error(`Invalid grammar ID "${n.id}" in cluster "${c.id}"`);
    }
    if (seenNodes.has(n.id)) {
      throw new Error(`Duplicate node "${n.id}" inside cluster "${c.id}"`);
    }
    seenNodes.add(n.id);
  }
}

// Automatically append small cross-level clusters for any crossLevelRefs not yet connected together
const nodeToClusters = {};
for (const c of CLUSTERS) {
  for (const n of c.nodes) {
    if (!nodeToClusters[n.id]) nodeToClusters[n.id] = [];
    if (!nodeToClusters[n.id].includes(c.id)) {
      nodeToClusters[n.id].push(c.id);
    }
  }
}

const edges = [];
const edgeKeySet = new Set();

function addEdge(from, to, clusterId, relationLabel) {
  if (from === to) return;
  const k = `${from}->${to}|${clusterId}`;
  if (edgeKeySet.has(k)) return;
  edgeKeySet.add(k);
  edges.push({ from, to, clusterId, relationLabel });
}

for (const c of CLUSTERS) {
  for (const a of c.nodes) {
    for (const b of c.nodes) {
      if (a.id !== b.id) {
        addEdge(a.id, b.id, c.id, b.relationLabel);
      }
    }
  }
}

// Add supplementary crossLevelRef edges where helpful (so navigating any crossLevelRef works in MindMap too)
const crossPairsAdded = new Set();
for (const entry of allEntries) {
  if (!entry.crossLevelRefs || entry.crossLevelRefs.length === 0) continue;
  const groupIds = [entry.id, ...entry.crossLevelRefs.map((r) => r.id)].filter((id) =>
    validIds.has(id),
  );
  if (groupIds.length < 2) continue;

  // Check if at least one member already exists in a cluster; if not, create a clean cross-level family cluster
  const anyCovered = groupIds.some((id) => Boolean(nodeToClusters[id]?.length));
  if (!anyCovered) {
    const key = [...groupIds].sort().join('|');
    if (!crossPairsAdded.has(key)) {
      crossPairsAdded.add(key);
      const cid = `cross-${entry.id}`;
      const baseItem = itemById.get(entry.id);
      CLUSTERS.push({
        id: cid,
        title: `Pola lintas level: ${baseItem?.grammar ?? entry.grammar}`,
        shortTitle: baseItem?.grammar ?? entry.grammar,
        tone: 'blue',
        summary: `Kelompok pola tata bahasa yang muncul berulang atau berkembang lintas level JLPT dari dasar hingga lanjutan.`,
        keyDifferences: groupIds.map((id) => {
          const it = itemById.get(id);
          return `${it?.level ?? ''} ${it?.grammar ?? id}: ${it?.meaningPlain ?? ''}`;
        }),
        nodes: groupIds.map((id) => {
          const it = itemById.get(id);
          return {
            id,
            role: `${it?.level ?? ''} — ${it?.meaningPlain ?? ''}`,
            relationLabel: `Pola sepadan (${it?.level ?? ''})`,
            diffNote: it?.meaningPlain ?? '',
          };
        }),
      });
      for (const id of groupIds) {
        if (!nodeToClusters[id]) nodeToClusters[id] = [];
        nodeToClusters[id].push(cid);
      }
      for (const a of groupIds) {
        for (const b of groupIds) {
          if (a !== b) {
            const targetItem = itemById.get(b);
            addEdge(a, b, cid, `Lintas ${targetItem?.level ?? ''}`);
          }
        }
      }
    }
  }
}

const out = {
  generatedAt: new Date().toISOString(),
  clusterCount: CLUSTERS.length,
  connectedGrammarCount: Object.keys(nodeToClusters).length,
  clusters: CLUSTERS,
  nodeToClusters,
  edges,
};

fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2), 'utf8');
console.log(
  `MindMap written: ${out.clusterCount} clusters, ${out.connectedGrammarCount} connected bunpou, ${edges.length} directed edges.`,
);
