"use client";

import Link from "next/link";
import { EditorialHeader } from "@/components/EditorialHeader";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

export default function PrivacyPolicyPage() {
  const liveBrand = useLiveBrand();
  const brandName = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora|studyholic/gi,
    "TitikFokus"
  );

  const sections = [
    {
      title: "1. Data yang Kami Kumpulkan",
      body: `Kami mengumpulkan informasi yang Anda berikan saat mendaftar dan menggunakan layanan ${brandName}, seperti nama lengkap, alamat email, nomor telepon, tanggal lahir, serta domisili (provinsi dan kota).`,
    },
    {
      title: "2. Penggunaan Informasi",
      body: "Data Anda digunakan untuk memproses reservasi meja dan ruang working space, mengelola saldo Poin Saya, mengirimkan kode OTP keamanan serta invoice QR Check-In, dan meningkatkan kualitas layanan kami.",
    },
    {
      title: "3. Perlindungan Data",
      body: `${brandName} menjaga keamanan data pribadi Anda dan tidak akan menjual atau membagikan informasi pribadi kepada pihak ketiga tanpa persetujuan Anda, kecuali diwajibkan oleh hukum.`,
    },
    {
      title: "4. Hak Pengguna",
      body: "Anda dapat memperbarui informasi profil kapan saja melalui halaman Edit Profil atau menghubungi layanan pelanggan kami jika memerlukan bantuan terkait data akun Anda.",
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
          / <strong className="text-[#111111]">Kebijakan Privasi</strong>
        </div>

        <div className="space-y-1.5 border-b border-neutral-200 pb-5">
          <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111]">
            Kebijakan Privasi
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
