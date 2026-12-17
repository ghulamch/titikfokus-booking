# Surface Brief: TitikFokus Landing Page

<!-- impeccable:surface-schema 1 -->

## Scope & Mode
- Target: `src/app/page.js`
- Mode: Persuade
- Dial: ENERGY 3 / RHYTHM 3 / MOTION 2

## Audience & Job
- Primary Visitor: Mahasiswa, remote worker, dan kelompok kerja di Tuban yang ingin mengecek ketersediaan meja coworking dan langsung memesan sesi per jam.
- Primary Action: Memahami mekanisme booking anti double-booking & membuka halaman denah `/ruang`.

## Direction Contract

THESIS: Halaman utama TitikFokus menampilkan ketegasan arsitektural ruang kerja modern (putih bersih, hitam obsidian, dan empat pita horizon hangat amber-ke-merah) alih-alih kartu generik yang seragam atau klaim sosial palsu.

OWN-WORLD:
- Palette: `#FFFFFF`, `#060608`, CTA `#0B0B0C`, dan pita horizon empat tingkat (`#F6B93B`, `#E87A24`, `#DF4A26`, `#9C231B`).
- Typography: `Playfair Display` untuk judul editorial dan `Plus Jakarta Sans` untuk antarmuka & angka tarif.
- Component language: Ilustrasi isometrik modul dua lantai (`HeroIsometricDeskArtifact`), pita horizon bertingkat (`HorizonBands`), diagram alur 3-node (`WorkflowDialArtifact`), serta kartu pilihan tempat dengan status loading/error/empty.

STORY:
1. Hero split memperkenalkan janji utama bebas bentrok jadwal dengan aksi langsung ke `/ruang`.
2. Pita horizon menghubungkan hero ke band hitam `#060608` yang menyajikan fakta operasional Studyholic Tuban (jam buka, Wi-Fi 1 Gbps, 2 lantai, PayBridge, cashback 10%).
3. Bagian alur menjelaskan penguncian 10 menit, pembayaran digital/poin, dan QR check-in.
4. Bagian Pilihan Tempat memuat harga real-time dari `/api/venue`, diikuti ledger fasilitas, blok poin loyalitas, FAQ spesifik produk, dan footer navigasi.

FIRST VIEWPORT:
Navbar putih sticky di atas split 12 kolom: H1 editorial, deskripsi singkat, CTA primer hitam `Booking Meja Sekarang` + link `Lihat Pilihan Ruang` di kiri, dan ilustrasi isometrik denah dua lantai di kanan, tepat di atas pita horizon hangat.

FORM:
Pinned Architectural Horizon Split. seed: none (pinned) "User-supplied visual reference media_1797485464539_74e58ade.jpg adapted for TitikFokus Studyholic Tuban".

FINISH:
unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
