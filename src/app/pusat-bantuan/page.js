"use client";

import { useState } from "react";
import Link from "next/link";
import { EditorialHeader } from "@/components/EditorialHeader";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function HelpCenterPage() {
  const liveBrand = useLiveBrand();
  const brandName = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora|studyholic/gi,
    "TitikFokus"
  );
  const [openIdx, setOpenIdx] = useState(0);

  const faqs = [
    {
      q: `Bagaimana cara booking meja di ${brandName}?`,
      a: "Buka menu Booking Meja (/ruang), pilih tanggal serta jam mulai dan jam selesai, pilih lantai pada denah interaktif, klik meja/kursi yang tersedia (bisa lintas lantai), lalu selesaikan pembayaran. QR Check-In akan langsung muncul di menu Pesanan Saya.",
    },
    {
      q: "Bagaimana cara kerja Poin Saya?",
      a: "Setiap pembayaran non-poin yang lunas otomatis memberi poin 10% dalam Rupiah. Anda bisa mengaktifkan opsi Pakai Poin Saya saat checkout untuk memotong total sewa atau membayar penuh jika saldo mencukupi.",
    },
    {
      q: "Bagaimana cara mengganti Password akun?",
      a: "Buka halaman Profil > Keamanan akun. Sistem akan mengirimkan kode OTP 6 digit ke email Anda untuk verifikasi sebelum Anda dapat membuat Password baru.",
    },
    {
      q: "Bagaimana cara check-in saat tiba di lokasi?",
      a: "Buka menu Pesanan Saya, pilih booking aktif Anda, lalu tunjukkan kode QR Check-In atau kode booking STD-XXXXXX kepada kasir/resepsionis untuk dipindai.",
    },
  ];

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <EditorialHeader activeNav="bantuan" showHorizon />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 pt-8 pb-20 space-y-6">
        <div className="text-xs text-neutral-600">
          <Link href="/" className="hover:text-[#111111] hover:underline">
            Beranda
          </Link>{" "}
          / <strong className="text-[#111111]">Pusat Bantuan</strong>
        </div>

        <div className="space-y-1.5 border-b border-neutral-200 pb-5">
          <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111]">
            Pusat Bantuan
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600">
            Pertanyaan yang sering diajukan seputar reservasi meja, Poin Saya, dan akun {brandName}.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl bg-white border border-dashed border-neutral-300 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full min-h-[48px] px-5 py-4 flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-bold text-[#111111] hover:bg-neutral-50 transition cursor-pointer"
                >
                  <span>{item.q}</span>
                  <span className="text-[#C2410C] text-base font-bold shrink-0" aria-hidden="true">{isOpen ? "-" : "+"}</span>
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-neutral-600 leading-relaxed border-t border-neutral-200 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
