"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { HorizonBands } from "@/components/HorizonBands";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

function VerifyOtpInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { localePath } = useLang();
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(/cin[eé]mora|workmora/gi, "TitikFokus");

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    const qEmail = searchParams.get("email");
    if (qEmail) setEmail(qEmail);
  }, [searchParams]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!email.trim() || code.trim().length !== 6) {
      setErrorMsg("Masukkan email dan 6 digit kode OTP.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Kode OTP salah atau kedaluwarsa.");
        return;
      }
      if (typeof window !== "undefined") {
        localStorage.setItem("cinepolos_user", JSON.stringify(data.user));
        localStorage.setItem("mtixx_user", JSON.stringify(data.user));
      }
      router.push(localePath("/"));
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim() || resending) return;
    setResending(true);
    setErrorMsg("");
    setInfoMsg("");
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), purpose: "login" }),
      });
      const data = await res.json();
      if (data.success) {
        setInfoMsg("Kode OTP baru telah dikirim ke email Anda.");
      } else {
        setErrorMsg(data.error || "Gagal mengirim ulang OTP.");
      }
    } catch {
      setErrorMsg("Gagal mengirim ulang OTP.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#111111] flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-3.5 flex items-center justify-between">
          <Link href={localePath("/")} className="flex items-center min-h-[44px]">
            <img src={liveBrand.logoUrl || BRAND.logoUrl || "/logo_selasar.png"} alt={brandDisplay} width={132} height={36} className="h-8 sm:h-9 w-auto" />
          </Link>
          <Link href={localePath("/login")} className="inline-flex items-center min-h-[44px] text-xs font-bold uppercase tracking-wider text-neutral-600 hover:text-[#111111] transition">
            Kembali ke Login
          </Link>
        </div>
        <HorizonBands thin />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12 bg-[#FAFAFA]">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center">
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111]">
              Verifikasi Email
            </h1>
            <p className="text-sm text-neutral-600">
              Masukkan 6 digit kode OTP yang kami kirimkan ke kotak masuk email Anda.
            </p>
          </div>

          <form
            onSubmit={handleVerify}
            className="rounded-xl bg-white border border-dashed border-neutral-300 p-6 sm:p-8 space-y-4"
          >
            {errorMsg && (
              <div role="alert" className="rounded bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="rounded bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800">
                {infoMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="otp-email" className="block text-xs font-bold uppercase tracking-wider text-[#111111]">
                Email
              </label>
              <input
                id="otp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full min-h-[44px] rounded border border-neutral-300 bg-white px-4 py-2.5 text-sm text-[#111111] focus:border-[#0B0B0C] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="otp-code" className="block text-xs font-bold uppercase tracking-wider text-[#111111]">
                Kode OTP
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="w-full min-h-[48px] rounded border border-neutral-300 bg-white px-4 py-3 text-center font-mono text-xl tracking-[0.45em] text-[#111111] focus:border-[#0B0B0C] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded bg-[#0B0B0C] py-3 text-xs font-bold uppercase tracking-[0.09em] text-white hover:bg-[#27272A] transition disabled:opacity-50"
            >
              {loading ? "Memverifikasi..." : "Verifikasi & Masuk"}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="min-h-[44px] text-xs font-bold text-[#C2410C] hover:underline disabled:opacity-50"
              >
                {resending ? "Mengirim..." : "Kirim ulang kode OTP"}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <VerifyOtpInner />
    </Suspense>
  );
}
