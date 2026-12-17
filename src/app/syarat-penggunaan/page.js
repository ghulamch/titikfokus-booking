"use client";

import Link from "next/link";
import { EditorialHeader } from "@/components/EditorialHeader";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function TermsPage() {
  const liveBrand = useLiveBrand();
  const brandName = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora|studyholic/gi,
    "TitikFokus"
  );

  const sections = [
    {
      title: "1. Ketentuan Umum",
      body: `Dengan mengakses dan menggunakan layanan ${brandName}, Anda menyetujui untuk terikat oleh syarat dan ketentuan penggunaan ini. Layanan ini ditujukan untuk reservasi meja dan ruang working space per jam, pengelolaan poin loyalitas, serta manajemen akun pelanggan.`,
    },
    {
      title: "2. Reservasi & Pembayaran",
      body: "Reservasi yang sudah dibayar dan dikonfirmasi tidak dapat dibatalkan, ditukar, atau dikembalikan dananya, kecuali terdapat kendala operasional resmi dari pihak pengelola. Pastikan tanggal, jam sewa, lantai, dan meja/kursi yang dipilih sudah sesuai sebelum menyelesaikan pembayaran.",
    },
    {
      title: "3. Akun, Poin & Keamanan",
      body: `Anda bertanggung jawab menjaga kerahasiaan password/PIN dan kode OTP akun Anda. ${brandName} tidak bertanggung jawab atas penyalahgunaan akun akibat kelalaian pengguna dalam menjaga informasi kredensial.`,
    },
    {
      title: "4. Tata Tertib Working Space",
      body: "Pengunjung wajib menunjukkan QR Check-In atau kode booking yang sah kepada kasir/resepsionis saat tiba di lokasi, menjaga ketenangan di zona fokus, serta menyelesaikan penggunaan meja sesuai durasi sewa yang dipesan.",
    },
  ];

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <EditorialHeader showHorizon />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 pt-8 pb-20 space-y-6">
        <div className="text-xs text-neutral-600">
          <Link href="/" className="hover:text-[#111111] hover:underline">
            Beranda
          </Link>{" "}
          / <strong className="text-[#111111]">Syarat Penggunaan</strong>
        </div>

        <div className="space-y-1.5 border-b border-neutral-200 pb-5">
          <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111]">
            Syarat Penggunaan
          </h1>
          <p className="text-xs text-neutral-600">Terakhir diperbarui: Desember 2026</p>
        </div>

        <div className="rounded-xl bg-white border border-dashed border-neutral-300 p-6 sm:p-8 space-y-6">
          {sections.map((sec) => (
            <section key={sec.title} className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#111111]">{sec.title}</h2>
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">{sec.body}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
