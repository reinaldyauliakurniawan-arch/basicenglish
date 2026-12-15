# PRD — Basic English by Just Speak

Aplikasi web untuk orang Indonesia yang belajar bahasa Inggris secara mandiri, level CEFR A1, A2, B1, B2, C1, dan C2.

Status: disetujui lewat sesi grilling, 15 Des 2026.

## 1. Tujuan

- Pengguna bisa menghafal kosakata dan frasa per level dengan metode yang terbukti efektif (spaced repetition).
- Pengguna bisa menguji diri per level dan melihat progresnya.
- Gratis total, tanpa iklan, dan bisa jalan di hosting gratis.

Bukan tujuan (di luar scope): audio/pengucapan, leaderboard, kelas guru–murid, halaman admin konten, login Google, aplikasi native, mode offline (PWA).

## 2. Pengguna

Penutur bahasa Indonesia, dari pemula sampai menengah-atas, yang belajar di HP (sebentar-sebentar) dan di laptop (sesi lebih panjang). Bukan orang teknis.

## 3. Keputusan inti

| Topik | Keputusan |
|---|---|
| Bahasa UI | Indonesia |
| Arti kata/frasa | Bahasa Indonesia, plus 1 contoh kalimat bahasa Inggris |
| Level | A1, A2, B1, B2, C1, C2, bebas dipilih (tidak dikunci) |
| Akun | Opsional. Tamu bisa langsung pakai; login dengan email + password menyinkronkan progres antar device. Tanpa reset password (InfinityFree tidak bisa kirim email) |
| Hosting | InfinityFree: halaman + `api.php` (PHP) + MySQL di satu situs. GitHub/Cloudflare Pages tetap bisa, tapi hanya mode tamu |
| Konten | File data JSON di dalam aplikasi, ribuan entri, disusun dari sumber open source + kurasi |
| Tech | HTML + CSS + JavaScript murni, tanpa build step |
| Device | HP dan laptop (responsif) |

## 4. Fitur

### 4.1 Pilih level & jenis materi
- Pilihan level: A1 / A2 / B1 / B2 / C1 / C2. Pilihan terakhir diingat.
- Pilihan jenis: Kosakata atau Frasa.
- Tiap level menampilkan ringkasan: jumlah item, berapa yang sudah hafal, skor ujian terbaik.

### 4.2 Mode hafalan (kosakata & frasa)
Flashcard dengan sistem Leitner 5 kotak.

- Kartu depan: kata/frasa bahasa Inggris (+ jenis kata untuk kosakata).
- Kartu belakang: arti bahasa Indonesia + contoh kalimat.
- Tap/klik atau Spasi untuk membalik kartu.
- **Kartu saya**: tombol di tiap kartu mode Hafalan membuka daftar semua kartu yang sudah pernah dipelajari (kata, arti, status Hafal/Belajar) dan tombol "Latih ulang" untuk mengulang 20 kartu acak kapan saja. Latihan ini tidak memajukan jadwal kartu yang dijawab Hafal; kartu yang dijawab Belum kembali ke kotak 1.
- Pengguna menilai diri, boleh tanpa membalik kartu dulu: **Hafal** (geser kartu ke kiri seperti "next" di media sosial / tombol "Hafal →" di kanan / panah →) atau **Belum** (geser ke kanan / tombol "← Belum" di kiri / panah ←).
- Aturan kotak:
  - Kartu baru masuk kotak 1.
  - Hafal → naik satu kotak (maksimal 5). Belum → kembali ke kotak 1.
  - Jadwal muncul lagi: kotak 1 = sesi yang sama/hari ini, 2 = 1 hari, 3 = 3 hari, 4 = 7 hari, 5 = 14 hari.
  - Item dianggap **hafal** jika berada di kotak 4 atau 5.
- Satu sesi: semua kartu yang jatuh tempo dulu (maks 20), lalu ditambah kartu baru sampai 20 kartu (maks 10 kartu baru per sesi).
- Kartu yang dinilai "Belum" diulang di akhir sesi yang sama.
- Akhir sesi: ringkasan (berapa hafal, berapa diulang) dan tombol "Lanjut lagi".

### 4.3 Mode ujian (kosakata & frasa)
- 20 soal acak dari level dan jenis yang dipilih, tanpa timer.
- Tipe soal:
  - Kosakata: pilihan ganda Inggris→Indonesia dan Indonesia→Inggris (4 opsi), dicampur.
  - Frasa: pilihan ganda dua arah + kalimat rumpang (contoh kalimat dengan frasa dikosongkan, pilih frasa yang tepat).
- Pengecoh diambil dari item lain di level yang sama.
- Setelah menjawab langsung ada feedback benar/salah dan jawaban yang benar.
- Hasil: skor, lulus jika ≥ 80%, daftar soal yang salah.
- Disimpan: skor terbaik per level & jenis, status lulus, dan riwayat 50 ujian terakhir.

### 4.4 Progres
- Streak harian: jumlah hari berturut-turut ada aktivitas (sesi hafalan atau ujian).
- Per level × jenis: total item, jumlah hafal, skor ujian terbaik, status lulus.
- Riwayat ujian terakhir.

### 4.5 Akun
- Daftar & masuk dengan email + password lewat `api.php` (password di-hash bcrypt, sesi pakai cookie PHP). Belum ada "lupa password".
- Tamu: progres disimpan di browser (localStorage).
- Saat login pertama, progres tamu digabung ke akun (per kartu ambil kotak tertinggi, skor ambil yang terbaik, riwayat digabung).
- Saat login, progres otomatis tersimpan ke database setiap ada perubahan dan dimuat di device lain.
- Keluar akun: data lokal dibersihkan dari device.
- Jika `api.php` tidak tersedia (hosting statis), aplikasi tetap jalan penuh dalam mode tamu dan form login disembunyikan.

## 5. Konten

Isi saat ini (semua kata A1–B2 dari CEFR-J dan C1–C2 dari Octanove Vocabulary Profile, kecuali bentuk infleksi seperti "is" dan "did"):

| Level | Kosakata | Frasa |
|---|---|---|
| A1 | 1.050 | 242 |
| A2 | 1.240 | 243 |
| B1 | 2.139 | 239 |
| B2 | 2.411 | 244 |
| C1 | 912 | 260 |
| C2 | 871 | 220 |

Isi frasa per level:
- A1–A2: ungkapan sehari-hari (sapaan, meminta tolong, belanja, arah, dll).
- B1–B2: collocation, phrasal verb, dan sebagian idiom.
- C1–C2: idiom lanjutan, kolokasi formal, ungkapan akademik, dan ungkapan sastra/Latin.

Format data (`data/<level>-<jenis>.json`), array objek:

```json
{ "en": "apple", "pos": "noun", "id": "apel", "ex": "She eats an apple every morning." }
{ "en": "give up", "id": "menyerah", "ex": "Don't give up on your dreams." }
```

Sumber: daftar kata open source yang ditandai level CEFR, terjemahan dan contoh dari sumber berlisensi terbuka, ditambah kurasi. Atribusi dicantumkan di halaman "Tentang". Daftar berhak cipta (Oxford 3000/5000, English Vocabulary Profile) tidak dipakai.

## 6. Data di database (MySQL)

```
users(id PK, email UNIQUE, pass (bcrypt), created_at)
progress(user_id PK → users.id, data MEDIUMTEXT (JSON), updated_at)
```

`api.php` hanya membaca/menulis baris milik pengguna yang sedang login (dari sesi). `data` berisi kotak Leitner per kartu, statistik ujian, riwayat, dan streak, dalam format yang sama dengan localStorage.

## 7. Desain

- Mobile-first. Di HP navigasi pakai tab bar bawah (Belajar, Ujian, Progres, Akun); di layar lebar tab pindah ke atas dan konten dibatasi lebarnya.
- Ciri khas: kartu hafalan bisa digeser (swipe) mengikuti jari 1:1, dilempar ke kanan/kiri dengan momentum, dan kembali dengan efek pegas kalau tidak jadi.
- Warna utama Just Speak #00a982, font Montserrat, logo Just Speak (versi putih di mode gelap).
- Mode terang dan gelap mengikuti setelan sistem.
- Aksesibilitas: kontras teks ≥ 4.5:1, target sentuh ≥ 44px, semua fungsi bisa dipakai dengan keyboard, menghormati setelan "reduce motion" dan "reduce transparency".

## 8. Struktur proyek

```
index.html       satu halaman, semua layar
style.css
app.js           logika aplikasi
api.php          backend akun & sinkron (PHP + MySQL)
config.sample.php  contoh kredensial database (disalin jadi config.php)
schema.sql       skrip pembuatan tabel
data/*.json      konten
tools/           skrip penyusun data (tidak di-deploy)
README.md        cara deploy ke InfinityFree
```

## 9. Kriteria selesai

- Keempat mode (hafal kosakata, hafal frasa, ujian kosakata, ujian frasa) jalan di semua level.
- Progres tamu bertahan setelah reload; progres akun tersinkron antar dua browser.
- Tampilan rapi di lebar 375px dan 1280px, terang dan gelap.
- Bisa di-deploy dengan mengunggah folder ke Cloudflare Pages / GitHub Pages tanpa build.

## 10. Fase berikutnya (belum dikerjakan)

Reset password lewat email (butuh SMTP luar), mode offline (PWA), halaman admin konten, audio pengucapan, tipe soal ketik jawaban, leaderboard.
