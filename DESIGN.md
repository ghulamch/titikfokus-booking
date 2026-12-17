# Design System

<!-- impeccable:design-schema 1 -->

## Visual World

TitikFokus Editorial Horizon (Landing Page): Estetika arsitektural kontras tinggi dengan permukaan putih bersih (`#FFFFFF`), blok showcase hitam obsidian (`#060608`), dan pita horizon empat warna hangat bertingkat (`#F6B93B`, `#E87A24`, `#DF4A26`, `#9C231B`) yang menyatukan ilustrasi isometrik denah dua lantai.

## Colors

- **Primary Light Surface:** `#FFFFFF` (White) dan `#FAFAFA` (Section alternate)
- **Primary Dark Surface:** `#060608` (Deep Obsidian Showcase Band)
- **Horizon Ribbon Accent Ramp:** `#F6B93B` (Amber), `#E87A24` (Warm Orange), `#DF4A26` (Coral Crimson), `#9C231B` (Deep Brick)
- **Primary Interactive CTA:** `#0B0B0C` dengan teks `#FFFFFF` (rasio kontras 19.67:1)
- **Text Primary (Light):** `#111111` (18.88:1)
- **Text Secondary (Light):** `#525252` / `#4B5563` (>= 7.5:1)
- **Text on Dark:** `#FFFFFF` (20.24:1) dan `#D4D4D8` (13.70:1), sorotan `#F59E0B` (9.43:1)
- **Borders & Dividers:** `#E5E5E5` (`border-neutral-200`)

## Typography

- **Display Headings:** `Playfair Display`, serif (bobot 600, tracking rapat `-0.03em`)
- **Body & Controls:** `Plus Jakarta Sans`, sans-serif dengan `tabular-nums` untuk harga Rupiah & jam operasional
- **Nav & CTA Labels:** Uppercase compact tracking (`0.08em`-`0.12em`), bold

## Key Surfaces & Components

- **Top Header:** Sticky `#FFFFFF` dengan logo brand dinamis (`liveBrand.logoUrl`), link navigasi nyata ke section/halaman, kontrol akun/login, tombol hitam `Booking Meja`, dan drawer mobile yang dapat ditutup via `Escape`.
- **Hero & Horizon Band:** Tata letak split asimetris (serif H1 + dua aksi nyata di kiri, ilustrasi SVG isometrik denah Lantai 1 & 2 di kanan) turun ke 4 pita warna hangat menuju band hitam `#060608` berisi ringkasan operasional nyata Studyholic Tuban.
- **Model Section:** Split terbalik dengan diagram 3-node alur reservasi (`10m Lock`, `10% Poin`) di kiri dan penjelasan alur booking di kanan, diakhiri pita horizon kedua.
- **Pilihan Tempat, Fasilitas, Poin, FAQ & Footer:** Variasi ritme terstruktur dengan status loading/error/empty pada data ruang dan akordion FAQ yang ramah keyboard.
