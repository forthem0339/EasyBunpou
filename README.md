<div align="center">

<img src="public/kuro-logo.svg" width="108" alt="EasyBunpou Kuro Mascot" />

# EasyBunpou

**Belajar Tata Bahasa (Bunpou) Jepang JLPT N5–N1 Interaktif**

*Aplikasi belajar bunpou bahasa Jepang lengkap dengan 609 pola JLPT N5–N1, adegan anime & audio asli, Flashcard SRS, Mind Map Pembeda, Peta N3, dan latihan konjugasi kata kerja — tersedia untuk Web & Android.*
*Interactive Japanese grammar (Bunpou) trainer covering 609 JLPT N5–N1 patterns with anime immersion scenes & audio, SRS flashcards, comparison mind maps, N3 reconciliation map, and verb conjugation drills — available on Web & Android.*

<br />

<!-- Direct Action Buttons -->
<a href="https://forthem0339.github.io/EasyBunpou/">
  <img src="https://img.shields.io/badge/OPEN_WEB_APP-Play_Now-14A8D8?style=for-the-badge&logo=googlechrome&logoColor=white" height="44" alt="Open EasyBunpou Web App" />
</a>
&nbsp;
<a href="https://github.com/forthem0339/EasyBunpou">
  <img src="https://img.shields.io/badge/SOURCE_CODE-GitHub-121416?style=for-the-badge&logo=github&logoColor=white" height="44" alt="GitHub Repository" />
</a>

<br /><br />

<!-- Metadata Badges -->
<img src="https://img.shields.io/badge/Bunpou-609_Pola_(N5%E2%80%93N1)-095F7D?style=flat-square" alt="609 Bunpou JLPT N5-N1" />
<img src="https://img.shields.io/badge/Vocab-4%2C229_Kata-1F7A45?style=flat-square" alt="4,229 Vocab Words" />
<img src="https://img.shields.io/badge/Platforms-Web_%26_Android-14A8D8?style=flat-square" alt="Web and Android" />
<img src="https://img.shields.io/badge/Stack-React_19_%2B_TS_%2B_Vite_%2B_Capacitor-121416?style=flat-square" alt="React 19, TypeScript, Vite, Capacitor" />

</div>

---

## Ringkasan Materi / Content Breakdown

Dataset bawaan di `public/data/` siap digunakan langsung (offline-ready untuk data & font):

| Level | Jumlah Pola Bunpou |
| :---: | :---: |
| **N5** | 85 |
| **N4** | 81 |
| **N3** | 189 |
| **N2** | 128 |
| **N1** | 126 |
| **Total** | **609** |

- **Kamus kosakata interaktif (`vocab.json`)**: 4.229 kata dasar & 2.922 bentuk turunan untuk popover arti/bacaan saat membaca kalimat contoh.
- **Media adegan anime (Web via `gh-pages` & Android APK)**: gambar `.webp` dan audio `.mp3` yang diekstrak dari deck referensi.

---

## 8 Fitur Utama / Key Views

1. **Belajar (Learn Path)** — jalur belajar bertahap per level JLPT (N5–N1) dengan sesi latihan interaktif (pilihan ganda, mencocokkan pasangan, contoh adegan).
2. **Flashcard (SRS)** — antrean ulasan harian, profil dek kustom, gestur swipe/flip 3D, dan pemutaran audio kalimat.
3. **Katalog Bunpou** — penjelajahan dan pencarian seluruh 609 pola lengkap dengan filter level, status penguasaan, catatan pribadi, serta detail multi-sense.
4. **Pembeda (Mind Map)** — peta visual untuk membandingkan pola tata bahasa yang mirip dan sering tertukar.
5. **Peta N3** — pemetaan rekonsiliasi pola N3 lintas sumber agar tidak ada materi yang tumpang tindih atau terlewat.
6. **JLPT Priority** — daftar prioritas belajar berdasarkan tingkat urgensi dan frekuensi kemunculan pola.
7. **Kata Kerja (Verb Conjugation)** — panduan dan latihan konjugasi kata kerja Jepang (Ichidan, Godan, Irregular) lengkap dengan penjelasan aturan dan TTS Jepang.
8. **Profil & Analitik** — ringkasan progres, streak harian, XP, target belajar, ekspor/impor progres JSON, serta pengaturan tema terang/gelap.

---

## Akses Web / Web Access

Buka langsung di browser tanpa instalasi:

- **URL:** [https://forthem0339.github.io/EasyBunpou/](https://forthem0339.github.io/EasyBunpou/)

Progres belajar tersimpan otomatis di `localStorage` browser. Gunakan menu **Profil / Pengaturan** untuk mengekspor atau mengimpor cadangan data JSON antar perangkat.

---

## Pengembangan & Build / Development & Build

### Prasyarat
- Node.js 20+
- (Opsional untuk Android) Android SDK & Java JDK

### Perintah Utama

```bash
# Pasang dependensi
npm install

# Jalankan server development lokal (menyajikan /media dari data/media jika tersedia)
npm run dev

# Jalankan unit test (konjugator kata kerja)
npm test

# Build produksi web ke dist/
npm run build

# Jalankan server Node.js produksi lokal (melayani dist/ dan data/media/)
npm start
```

### Deploy Web ke GitHub Pages

```bash
# Update bundle aplikasi web saja ke branch gh-pages (media/ tetap dipertahankan)
npm run web:deploy

# Update bundle web sekaligus menyinkronkan ulang data/media/ (chunked push)
powershell -ExecutionPolicy Bypass -File scripts/deploy-web.ps1 -SyncMedia
```

### Build APK Android (Capacitor)

```bash
npm run android:build
```

> Catatan: skrip `scripts/build-android.ps1` membutuhkan folder `data/media/` lokal jika ingin menyertakan seluruh aset gambar/audio offline ke dalam APK.

---

## Struktur Proyek / Project Structure

```text
easybunpou/
├── public/
│   ├── data/              # Dataset JSON (609 bunpou, vocab, mindmap, exercises, priority)
│   ├── fonts/             # Font Inter & Source Han Serif JP
│   └── kuro-logo.svg      # Maskot Kuro
├── src/
│   ├── components/        # Komponen UI & 8 view utama
│   ├── data/              # Data kata kerja bawaan
│   ├── lib/               # Loader data/media, vocab lookup, SRS storage, TTS, konjugator
│   ├── styles/            # Token desain & stylesheet responsif
│   └── types/             # Definisi tipe TypeScript
├── scripts/               # Skrip build Android, deploy Web, dan ingest dataset
├── tests/                 # Unit test
├── android/               # Proyek native Android (Capacitor)
├── server.mjs             # Server statis lokal (dist/ + data/media/)
└── vite.config.ts         # Konfigurasi Vite (base './' + middleware /media/)
```

---

<div align="center">

<sub>Built with React 19, TypeScript, Vite &amp; Capacitor · Hosted on GitHub Pages</sub><br />
<sub><a href="https://forthem0339.github.io/EasyBunpou/">Open Web App</a> · <a href="https://github.com/forthem0339">forthem0339</a></sub>

</div>
