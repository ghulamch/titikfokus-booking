# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Pelanggan Coworking (Primary):** Mahasiswa, pekerja jarak jauh (remote workers), dan kelompok diskusi di Tuban yang memesan meja kerja per jam (`INDIVIDUAL_DESK` atau `GROUP_DESK`) lintas Lantai 1 dan Lantai 2 melalui denah interaktif, membayar secara digital, dan check-in menggunakan QR Code.
- **Kasir & Administrator (Secondary):** Petugas resepsionis (`KASIR`) yang melayani transaksi POS walk-in, memantau sisa durasi sewa secara real-time, dan memindai QR Check-In; serta pengelola (`ADMIN`) yang mengatur denah lantai, tarif kategori meja, kanal PayBridge, pengguna, branding (termasuk logo web), ekspor laporan Excel, dan Audit Log.

## Product Purpose

Sistem informasi reservasi working space berbasis web untuk operasional Single-Tenant Hub Studyholic Tuban (**TitikFokus**). Menghilangkan risiko bentrokan jadwal (double booking) melalui penguncian slot 10 menit dan integrasi penuh antara pemesanan daring pelanggan dan transaksi walk-in kasir.

## Positioning

Platform reservasi ruang kerja tunggal (single-tenant hub) berbasis denah grid interaktif lintas lantai dengan tarif flat per kategori meja, poin loyalitas Rupiah (cashback 10%), pembayaran QRIS/VA via PayBridge, dan pengiriman invoice email otomatis.

## Operating Context

- **Consumer Environment:** Browser seluler dan desktop dengan tata letak responsif dan keterbacaan kontras tinggi.
- **Physical Integration:** QR Check-In pelanggan dipindai di meja resepsionis pada panel `/admin` (tab Check-In QR).
- **Backend & Data:** PostgreSQL (Supabase) dengan 16 tabel relasional aktif.

## Capabilities and Constraints

- **Confirmed Capabilities:**
  - Denah meja interaktif Lantai 1 & Lantai 2 dengan status real-time dan kunci sementara 10 menit (`desk_locks`).
  - Pembayaran QRIS & Virtual Account via PayBridge serta penukaran saldo poin Rupiah (`point_transactions`).
  - Pengiriman invoice HTML otomatis ke email pengguna setelah transaksi `PAID`.
  - Panel terpadu satu pintu (`/login`) untuk peran `USER`, `KASIR`, dan `ADMIN`.
- **Technical Stack:** Next.js 16 (App Router), React 19, Tailwind CSS v4, PostgreSQL (`pg`), PayBridge, Nodemailer, ExcelJS.
