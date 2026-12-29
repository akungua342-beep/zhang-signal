# ZHANG SIGNAL XAUUSD - Server 24 Jam (gratis, tanpa API key)

Server ini menjalankan mesin sinyal tiap 5 menit lewat GitHub Actions, walau web Anda sedang tidak dibuka.
Hasilnya disimpan di `data/signals.json` dan dibaca oleh panel ZHANG SIGNAL di `index.html`.
Riwayat HANYA ditambah dan diperbarui statusnya (TP, SL, tidak direspek). Mesin tidak pernah menghapusnya, dan GitHub menyimpan setiap versi di tab Commits.

## Aturan sinyal
- SL minimal 50 pips (500 poin; 1 pip = $0,10, jadi jarak harga $5).
- TP1/TP2/TP3 minimal 100/150/200 pips dan selalu minimal 2R/3R/4R dari SL.
- Setelah TP1 kena, SL digeser ke entry.
- Dua gaya: Scalping (bias M15, entry M5) dan Intraday (bias H1, entry M15).
- Angka bisa diubah di bagian atas `engine.mjs` (PV, SLMIN, TPMIN, SLMAX).

## Pasang (sekitar 10 menit)
1. Buat akun di github.com. Klik New repository, nama `zhang-signal`, pilih **Public**, klik Create.
2. Klik Add file > Upload files. Unggah `engine.mjs` dan `README.md`. Untuk folder data: Add file > Create new file, ketik nama `data/signals.json`, isi dengan `{"signals":[]}`, klik Commit.
3. Add file > Create new file, ketik nama `.github/workflows/signal.yml` (garis miring membuat folder), tempel isi file `signal.yml`, klik Commit.
4. Settings > Actions > General > Workflow permissions > pilih **Read and write permissions** > Save.
5. Buka tab **Actions**, pilih `zhang-signal`, klik **Run workflow**. Bila ada tombol "I understand my workflows, go ahead and enable them", klik.
6. Tunggu tanda centang hijau. Buka `data/signals.json`, klik **Raw**, salin alamatnya. Bentuknya:
   `https://raw.githubusercontent.com/USERNAME/zhang-signal/main/data/signals.json`
7. Di `index.html` cari tulisan `var SERVER_URL=''` dan isi alamat tadi di antara tanda kutip. Unggah `index.html` ke hosting Anda.
8. Buka menu ZHANG SIGNAL. Harus muncul tulisan **MODE SERVER 24 JAM**.

## Hal yang perlu Anda tahu
- Jadwal GitHub Actions tiap 5 menit adalah batas terkecil dan tidak dijamin tepat. Saat ramai bisa terlambat 5 sampai 30 menit. Entry adalah harga close candle pemicu, jadi bila terlambat harga sudah bergerak. Cek harga di broker sebelum entry.
- GitHub bisa menonaktifkan jadwal otomatis pada repo publik yang lama tanpa aktivitas. Cek tab Actions sebulan sekali, dan klik Enable bila berhenti.
- Web membaca `raw.githubusercontent.com` yang punya cache sekitar 5 menit.
- Repo Public berarti siapa pun bisa melihat riwayat sinyal. Itu juga membuat jejaknya tidak bisa diubah diam-diam.
- Harga memakai PAXG (token emas) dari Kraken, Coinbase, Gate.io, atau Binance sebagai pengganti XAUUSD. Isi kolom "Selisih broker" di web agar angkanya sama dengan platform Anda.
- Strategi belum diuji dengan data historis dan bisa rugi. Bukan saran investasi. Jangan hapus `data/signals.json` secara manual.
