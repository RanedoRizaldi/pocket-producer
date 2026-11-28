# BUILD-NOTE — Pocket Producer scaffold

**Tanggal:** Kamis, 26 Nov 2026 (sesi scaffold Plan B)
**Konteks:** Gerbang Gemini Nano GAGAL di semua browser BMW (Env 1, Env 2,
Chrome Android owner). Plan B owner: build jalan sekarang; rekaman demo
on-device dilakukan owner di PC desktop **Jumat 27 Nov malam**. Scaffold
ini = kerangka + alur inti demo-ready, BUKAN seluruh fitur.

## Yang dibangun

```
app/
  firebase.json / .firebaserc   Hosting config + project placeholder
  LICENSE                       Apache-2.0 (untuk deteksi lisensi repo publik)
  README.md                     cara jalan lokal + checklist setup owner
  public/
    index.html                  halaman + import map Firebase JS SDK 13.3.0
    styles.css                  tema gelap, badge BESAR (terbaca di video demo)
    js/config.js                SATU file config placeholder (pengganti saat proyek owner ada)
    js/core.js                  prompt + parser JSON + engine MODE LOKAL (murni, teruji Node)
    js/firebase-init.js         bootstrap Firebase lazy; App Check aktif hanya bila site key terisi;
                                debug token dibaca dari localStorage (TIDAK pernah di-commit)
    js/ai-logic.js              SEMUA inferensi lewat Firebase AI Logic:
                                  analyze  = PREFER_ON_DEVICE (hybrid)
                                  private  = ONLY_ON_DEVICE (gagal jujur, tanpa fallback diam-diam)
                                  rewrite  = ONLY_IN_CLOUD
                                badge dari response.inferenceSource (SDK ≥12.5) — bukan hardcode
    js/store.js                 Firestore + Anonymous Auth bila config terisi; localStorage bila tidak
    js/main.js                  wiring UI: textarea → Analisa → 3 hook + ringkasan + perbaikan pembuka,
                                badge, toggle Private Mode, tombol Deep rewrite, Simpan, Riwayat,
                                chip status Nano (LanguageModel.availability()) + tombol Prepare model
```

Keputusan teknis penting:
- **SDK 13.3.0 via import map CDN resmi** (gstatic) — tanpa build step.
  Keberadaan modul + ekspor kunci (`InferenceMode`, `inferenceSource`,
  `initializeDeviceModel`, `GoogleAIBackend`, `Schema`) diverifikasi
  langsung dari file CDN yang diunduh.
- **Model dibuat di dalam handler klik** — dokumen hybrid mewajibkan
  `getGenerativeModel` dipanggil setelah interaksi pengguna.
- **Output terstruktur**: prompt analyze meminta JSON murni; parser
  defensif (fence ```json / blok {...}); bila model menjawab teks bebas,
  UI menampilkan raw reply apa adanya (tidak berpura-pura terparse).
- **MODE LOKAL**: config placeholder → seluruh alur UI jalan dengan engine
  heuristik deterministik di `core.js`, selalu ber-badge "LOCAL DEMO ·
  no AI model ran". App tidak pernah berpura-pura sebagai AI.
- **Private Mode jujur**: pre-check `LanguageModel.availability()`; bila
  unavailable/unsupported → pesan jelas, TIDAK ada fallback cloud. Tombol
  Deep rewrite dinonaktifkan selama Private Mode aktif.

## Uji lokal yang dijalankan (26 Nov 2026)

1. `node --check` untuk semua modul JS (sebagai .mjs) — lolos.
2. Unit test Node atas `core.js`: analyzeLocally menghasilkan tepat 3 hook
   + ringkasan + saran; parseModelJson lolos untuk JSON murni, JSON dalam
   fence, dan menolak teks non-JSON; buildAnalyzePrompt/buildRewritePrompt
   memuat naskah; clampScript memotong di 12.000 char — lolos.
3. Server statis lokal (python http.server) — index.html + semua aset
   200 OK.
4. URL import map (firebase-app/ai/auth/firestore/app-check @13.3.0) —
   semua 200 OK dari gstatic.
5. **Batasan uji**: tidak ada browser sungguhan yang bisa dijalankan dari
   VM ini (binary Chrome terkelola menolak start di luar layanan browser —
   lihat STATE.md), jadi render DOM + error konsol TIDAK terverifikasi
   otomatis. Verifikasi visual pertama terjadi saat app dibuka di browser
   sungguhan (PC owner 27 Nov malam / sesi browser BMW berikutnya).

## Yang MASIH kurang (untuk deploy & submit)

Butuh langkah akun owner (belum dilakukan — sesuai batas tugas):
1. Proyek Firebase dibuat di akun Google owner + Web app terdaftar.
2. Config asli ditempel ke `public/js/config.js` + `.firebaserc`.
3. AI Logic diaktifkan (backend Gemini Developer API, free tier).
4. App Check diaktifkan (reCAPTCHA Enterprise) → site key ke config;
   debug token didaftarkan untuk pengujian/submisi.
5. Anonymous Auth diaktifkan + Firestore dibuat (+ rules `scripts`).
6. `firebase deploy --only hosting`.
7. Repo GitHub/GitLab publik (folder `app/` ini) — LICENSE sudah siap.
8. Akun Devpost + submisi (deskripsi Inggris, URL repo + Hosting, video).

Jadwal lanjutan (dari STATE.md): deploy-ready paling lambat **27 Nov
sore** → sesi PC owner 27 Nov malam (flag Chrome → probe Nano = gerbang
sebenarnya → rekam demo) → 28 Nov polish + edit video → **29 Nov submit**.

## Risiko yang diketahui

- Hardware PC owner belum terbukti memenuhi syarat Nano — probe di PC
  adalah gerbang final (bila UNAVAILABLE di PC → Firebase berhenti).
- Model cloud default SDK 13 = `gemini-3.5-flash-lite`; untuk rewrite
  lebih dalam, set `CLOUD_MODEL` di config.js setelah model dikonfirmasi
  tersedia di proyek (satu baris).
- Structured output resmi hybrid (responseSchema untuk cloud +
  responseConstraint untuk on-device) belum dipakai — jalur prompt-JSON +
  parser defensif dipilih demi ketahanan scaffold; bisa dirapikan 28 Nov.
