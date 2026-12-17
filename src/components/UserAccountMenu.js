"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";

function getInitials(name, fallback = "U") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function UserAccountMenu({ user, pointsBalance = 0, showPointsPill = true }) {
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  if (!user) return null;

  const displayName = user.fullName || user.name || user.email || "Member";
  const initials = getInitials(displayName, "M");
  const formattedPoints = `Rp${Number(pointsBalance || 0).toLocaleString("id-ID")}`;

  const handleLogout = async () => {
    setOpen(false);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    if (typeof window !== "undefined") {
      localStorage.removeItem("cinepolos_user");
      localStorage.removeItem("mtixx_user");
      window.location.assign(localePath("/"));
      return;
    }
    router.push(localePath("/"));
    router.refresh();
  };

  return (
    <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
      {showPointsPill && (
        <Link
          href={localePath("/profil")}
          className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[40px] rounded border border-neutral-300 bg-neutral-50 px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-bold text-[#111111] hover:border-[#DF4A26] transition whitespace-nowrap shrink-0"
          title={isId ? "Saldo Poin Saya (1 Poin = Rp1)" : "My Points Balance"}
        >
          <span className="hidden sm:inline">{isId ? "Poin Saya:" : "My Points:"}</span>
          <span className="sm:hidden">{isId ? "Poin" : "Pts"}</span>
          <span className="tabular-nums">{formattedPoints}</span>
        </Link>
      )}

      <div ref={menuRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded bg-[#0B0B0C] text-[11px] sm:text-xs font-extrabold tracking-wide text-white hover:bg-[#DF4A26] transition cursor-pointer shrink-0"
          aria-label="Menu Akun"
          aria-expanded={open}
          title={displayName}
        >
          {initials}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-60 rounded-lg border border-neutral-200 bg-white shadow-xl overflow-hidden z-50">
            <div className="h-1 w-full bg-gradient-to-r from-[#F6B93B] via-[#E87A24] to-[#9C231B]" aria-hidden="true" />
            <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-200 space-y-0.5">
              <p className="text-xs font-extrabold text-[#111111] truncate">{displayName}</p>
              {user.email && (
                <p className="text-[11px] text-neutral-600 truncate">{user.email}</p>
              )}
              <p className="text-[11px] font-bold text-[#C2410C] pt-0.5 tabular-nums">
                {isId ? "Poin Saya:" : "Points:"} {formattedPoints}
              </p>
            </div>

            <Link
              href={localePath("/profil")}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-[#111111] border-b border-neutral-100 transition"
            >
              <span>{isId ? "Profil Saya" : "My Profile"}</span>
            </Link>

            <Link
              href={localePath("/pesanan")}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:text-[#111111] border-b border-neutral-100 transition"
            >
              <span>{isId ? "Pesanan Saya" : "My Bookings"}</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-left flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <span>{isId ? "Keluar (Logout)" : "Logout"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
