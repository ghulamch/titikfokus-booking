"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { UserAccountMenu } from "@/components/UserAccountMenu";
import { HorizonBands } from "@/components/HorizonBands";

export function EditorialHeader({ activeNav = "", showHorizon = false }) {
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora|studyholic/gi,
    "TitikFokus"
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [userPoints, setUserPoints] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active || typeof window === "undefined") return;
      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        setCurrentUser(parsed);
        setUserPoints(Number(parsed?.pointsBalance || 0));
        fetch("/api/auth/profile", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((prof) => {
            if (active && prof?.success && prof?.profile) {
              setUserPoints(Number(prof.profile.points_balance || 0));
            }
          })
          .catch(() => {});
      } catch {
        // Ignore malformed user payload
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const navItems = [
    { href: "/ruang", key: "ruang", label: "Booking Meja" },
    { href: "/pesanan", key: "pesanan", label: "Pesanan Saya" },
    { href: "/lokasi", key: "lokasi", label: "Lokasi" },
    { href: "/pusat-bantuan", key: "bantuan", label: "Pusat Bantuan" },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
      <div className="mx-auto max-w-7xl flex items-center justify-between gap-3 px-4 sm:px-8 lg:px-12 py-3">
        <Link
          href="/"
          className="flex items-center shrink-0 min-h-[44px] rounded focus-visible:outline-2 focus-visible:outline-[#DF4A26]"
        >
          <img
            src={liveBrand.logoUrl || BRAND.logoUrl || "/logo_selasar.png"}
            alt={brandDisplay}
            width={132}
            height={36}
            className="h-7 sm:h-9 w-auto"
          />
        </Link>

        <nav
          aria-label="Navigasi Halaman"
          className="hidden md:flex items-center gap-7 text-[11px] font-bold uppercase tracking-[0.08em] text-neutral-600"
        >
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={
                activeNav === item.key
                  ? "py-2 text-[#111111] underline underline-offset-4 decoration-[#DF4A26] decoration-2"
                  : "py-2 hover:text-[#111111] transition-colors"
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {currentUser ? (
            <UserAccountMenu user={currentUser} pointsBalance={userPoints} />
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:inline-flex items-center min-h-[44px] px-3 text-xs font-bold uppercase tracking-wider text-neutral-700 hover:text-[#111111] transition-colors whitespace-nowrap"
              >
                Masuk
              </Link>
              <Link
                href="/ruang"
                className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] px-3.5 sm:px-5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0"
              >
                Booking Meja
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            className="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded border border-neutral-300 bg-white text-[#111111] hover:border-[#111111] transition-colors"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {mobileOpen ? (
                <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Navigasi Mobile"
          className="md:hidden border-t border-neutral-200 bg-white px-4 py-3 space-y-1"
        >
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center min-h-[44px] px-2 text-sm font-semibold border-b border-neutral-100 last:border-b-0 ${
                activeNav === item.key ? "text-[#DF4A26]" : "text-[#111111]"
              }`}
            >
              {item.label}
            </Link>
          ))}
          {!currentUser && (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[44px] px-2 text-sm font-semibold text-[#111111]"
            >
              Masuk
            </Link>
          )}
        </nav>
      )}

      {showHorizon && <HorizonBands thin />}
    </header>
  );
}
