# Rebut Wilayah

Game kelas multiplayer: murid main di HP masing-masing, merebut blok untuk timnya, dan mengisi bensin dengan menjawab soal dari guru.

- Halaman murid: `/` (bisa langsung `/?r=KODE`)
- Halaman guru: `/#guru`
- Uji lokal tanpa Firebase (beberapa tab satu browser): tambahkan `?mock`

## Isi

- `index.html` – seluruh game (guru + murid) dalam satu file
- `qris.png` – gambar QRIS untuk pop-up traktir kopi (tambahkan sendiri)
- `netlify.toml` – Netlify langsung menyajikan folder ini, tanpa build

## Versi 2

- **5 map**: Padang Hijau, Gua Lava, Negeri Awan, Menara Emas, Kota Hantu. Semua ada di objek `MAPS`; `p(baris, dari, sampai, jenis)` menaruh blok dan otomatis dicerminkan ke sisi kanan supaya adil.
- **Sundul**: blok bisa direbut dari bawah (`headbutt`). Simbol skill tampil 0,55 detik di atas kepala sebelum keluar (`CAST`).
- **Penyelamat**: kena lava atau duri 3x beruntun memindahkan pemain ke tempat aman (`rescue`).
- **Musik** jalan di semua perangkat, ketukannya disamakan lewat jam server (`MUSIC.at`). Tombol suara murid mematikan musik juga.
- **3 mode** (`MODES`): Klasik, Kilat, Balapan 7 bendera.
- **5 skill** (`SK`): didapat dari 2 jawaban benar berturut-turut atau kotak tanda tanya. Bisa dimatikan guru.
- **Main sendiri**: `/#solo`, lawan bot. Kekuatan bot diatur di `BOTLV`.
- **Ronde berikutnya**: ruang dan murid tetap, map dan mode bisa diganti. Laporan menjumlah semua ronde.
- **Level dan topi** disimpan di perangkat murid (`localStorage`, kunci `rw.prog`).

## Data

Firebase Realtime Database, satu ruang per kode di `rooms/{kode}`: `meta`, `q`, `players`, `pos`, `tiles`, `stats`, `ans`. Versi 2 menambah isi di dalam jalur yang sama (`meta/map`, `meta/mode`, `meta/seed`, `players/*/h`, `stats/*/f`), tanpa jalur baru.

## Rebut Langit (`/langit/`)

Game kedua: jet tempur 3D. Soal muncul di atas layar, pilihan jawaban melayang sebagai balon udara, murid menembak balon yang benar. Satu menit = satu sektor langit, direbut tim dengan rata-rata skor tertinggi di menit itu.

- Halaman murid `/langit/` (atau `/langit/?r=KODE`), halaman guru `/langit/#guru`, uji tanpa Firebase `/langit/?mock`, paksa grafik `?q=tinggi|sedang|hemat`.
- Tanpa build: Netlify langsung menyajikan berkasnya. Semua gambar 3D, tekstur, dan suara dibuat dari kode.
- `js/game.js`: aturan main. Angka penting ada di `TUNE` dan `LEVELS` paling atas.
- `js/world.js`: lembah, sungai, langit, awan, pohon. Suasana tiap sektor ada di `MOODS`.
- `js/models.js`: jet, balon, misil. `js/fx.js`: ledakan dan asap. `js/post.js`: efek kamera dan tingkat grafik (`TIERS`).
- `js/main.js`: semua layar murid dan guru. `js/net.js`, `js/soal.js`: diambil dari Rebut Wilayah, set soal guru ikut terbaca.
- `js/audio.js`: suara mesin, efek, dan musik.
- Data memakai jalur yang sama, `rooms/{kode}`, dengan tanda `meta/game = "langit"`. Kode yang salah kamar otomatis dialihkan ke game yang tepat.
