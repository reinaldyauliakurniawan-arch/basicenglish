# Basic English by Just Speak

Aplikasi web untuk belajar kosakata dan frasa bahasa Inggris level A1–C2: mode hafalan (flashcard + spaced repetition) dan mode ujian. Lihat [PRD.md](PRD.md).

Isi: 6.840 kosakata dan 968 frasa.

## Upload ke InfinityFree (gratis, dengan login)

1. Daftar di https://infinityfree.com lalu buat akun hosting baru (pilih subdomain gratis, misalnya `basicenglish.infinityfreeapp.com`).
2. Di **Control Panel → MySQL Databases**, buat database baru. Catat *MySQL Hostname*, *Database Name*, *Username*, dan *Password* (password-nya sama dengan password akun hosting, lihat di halaman akun InfinityFree).
3. Klik **phpMyAdmin** di sebelah database tadi, buka tab **SQL**, tempel isi file `schema.sql`, lalu klik **Go**.
4. Salin `config.sample.php` jadi `config.php`, lalu isi empat nilai tadi.
5. Buka **File Manager** (atau FTP), masuk ke folder `htdocs`, lalu unggah:
   ```
   .htaccess  index.html  style.css  app.js  api.php  config.php  schema.sql  assets/  data/
   ```
6. Buka alamat situsmu. Tab **Akun** sekarang menampilkan form Masuk/Daftar.

Catatan:
- Jangan unggah `config.php` ke tempat publik lain (misalnya GitHub), karena isinya password database.
- InfinityFree tidak bisa mengirim email, jadi **belum ada fitur lupa password**. Kalau ada pengguna yang lupa, hapus akunnya lewat phpMyAdmin (tabel `users`) supaya dia bisa daftar ulang. Progresnya ikut terhapus.
- Halaman web dan `api.php` harus berada di situs yang sama. Pemeriksaan anti-bot InfinityFree akan memblokir permintaan dari domain lain.

## Update otomatis dari GitHub

Setiap kali ada push ke `main`, GitHub Actions (`.github/workflows/deploy.yml`) meng-upload file yang berubah ke folder `basicenglish.site.je/htdocs` lewat FTP (ubah `server-dir` di workflow kalau domainnya ganti). Setup sekali saja:

1. Di InfinityFree, buka **Control Panel → FTP Details** dan catat *FTP Hostname* (misalnya `ftpupload.net`), *FTP Username* (`if0_...`), dan *FTP Password*.
2. Di GitHub, buka repo lalu **Settings → Secrets and variables → Actions → New repository secret**. Buat tiga secret: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`.
3. Buka tab **Actions → Deploy ke InfinityFree → Run workflow** untuk upload pertama.

`config.php` tetap di-upload manual sekali lewat File Manager. File itu tidak ada di GitHub, jadi deploy tidak akan menimpa atau menghapusnya. Selama secret belum diisi, langkah upload dilewati dan tidak dianggap gagal.

## Tanpa login (GitHub Pages / Cloudflare Pages)

Unggah `index.html style.css app.js assets/ data/` saja. Aplikasi otomatis jalan dalam **mode tamu**: progres tersimpan di browser masing-masing pengguna, dan menu login tidak muncul.

## Tes di komputer sendiri

Pakai PHP bawaan Laragon (butuh MySQL yang menyala dan `config.php` yang menunjuk ke situ), lalu buka http://localhost:8766:

```
php -S 127.0.0.1:8766
```

Tanpa PHP pun bisa (`python -m http.server 8765`), hanya saja login tidak muncul. Membuka `index.html` dengan klik dua kali tidak akan jalan, karena browser memblokir pemuatan file materi.

## Mengubah materi

Materi ada di `data/*.json`. Untuk koreksi kecil, edit file itu langsung. Untuk membangun ulang dari sumber:

- **Frasa**: edit `tools/phrases/<level>.txt` (format `frasa|arti|contoh kalimat`), lalu jalankan `python tools/build_phrases.py`.
- **Kosakata**: koreksi terjemahan di `tools/manual_id.txt` (format `kata|terjemahan`; `-` artinya kata dibuang), lalu unduh bahan mentahnya ke `tools/raw/`:
  ```
  curl -L -o tools/raw/eng.tsv.bz2 https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2
  curl -L https://download.freedict.org/dictionaries/eng-ind/2026.12.07/freedict-eng-ind-2026.12.07.src.tar.xz | tar -xJ -C tools/raw
  python tools/build_vocab.py
  ```
  (`tools/raw/wikt_id.json` sudah berisi hasil ekstraksi Wiktionary. Script `tools/extract_wiktionary.py` hanya perlu dijalankan ulang kalau ingin memperbaruinya; untuk itu butuh unduhan ±500 MB.)
- Cek hasilnya: `python tools/check_data.py`.

## Sumber & lisensi materi

- Daftar kata dan level: CEFR-J Wordlist v1.5, Tono Laboratory, TUFS (A1–B2; bebas untuk riset dan komersial, wajib mencantumkan sumber) dan Octanove Vocabulary Profile C1/C2, Octanove Labs (CC BY-SA 4.0).
- Terjemahan: sebagian dari Wiktionary (CC BY-SA 4.0) dan FreeDict eng-ind, sisanya ditulis manual (termasuk sebagian besar kata C1/C2).
- Contoh kalimat kosakata: Tatoeba (CC BY 2.0 FR).
- Frasa dan contohnya ditulis khusus untuk aplikasi ini.

Karena memakai data Wiktionary, file `data/*.json` dirilis dengan lisensi CC BY-SA 4.0. Atribusi sudah ditampilkan di tab Akun.
