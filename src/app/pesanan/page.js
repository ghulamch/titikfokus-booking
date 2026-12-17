"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { EditorialHeader } from "@/components/EditorialHeader";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { UserAccountMenu } from "@/components/UserAccountMenu";
import { exportUserHistoryToExcel } from "@/lib/excel-export";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function isBookingExpired(booking) {
  if (!booking?.show_date) return false;
  const d = new Date(booking.show_date);
  if (Number.isNaN(d.getTime())) return false;
  const endOfShowDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return endOfShowDay.getTime() < Date.now();
}

function formatDateLabel(dateStr, isId) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr).slice(0, 10);
  return d.toLocaleDateString(isId ? "id-ID" : "en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function MyOrdersPage() {
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [userPoints, setUserPoints] = useState(0);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("active"); // "active" | "history"
  const [historyRange, setHistoryRange] = useState("2_MONTHS");
  const [nowMs, setNowMs] = useState(0);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportFeedback, setExportFeedback] = useState("");

  useEffect(() => {
    setNowMs(Date.now());
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (!raw) {
      router.replace(localePath("/login?next=/pesanan"));
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setCurrentUser(parsed);
      setUserPoints(Number(parsed?.pointsBalance || 0));
      fetch("/api/auth/profile", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((prof) => {
          if (prof?.success && prof?.profile) {
            setUserPoints(Number(prof.profile.points_balance || 0));
          }
        })
        .catch(() => {});
      const params = new URLSearchParams();
      if (parsed.id) params.set("userId", String(parsed.id));
      if (parsed.phoneNumber) params.set("phoneNumber", String(parsed.phoneNumber));

      fetch(`/api/bookings?${params.toString()}`, { cache: "no-store" })
        .then((r) => {
          if (r.status === 401) {
            localStorage.removeItem("cinepolos_user");
            localStorage.removeItem("mtixx_user");
            router.replace(localePath("/login?next=/pesanan"));
            return null;
          }
          return r.json();
        })
        .then((bookRes) => {
          if (bookRes?.success) setBookings(bookRes.bookings || []);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } catch {
      router.replace(localePath("/login?next=/pesanan"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeBookings = useMemo(() => {
    return bookings.filter(
      (b) => (b.status === "PAID" || b.status === "CONFIRMED" || b.status === "PENDING") && !isBookingExpired(b)
    );
  }, [bookings]);

  const historyBookings = useMemo(() => {
    return bookings.filter((b) => {
      const isHist =
        isBookingExpired(b) ||
        ["FAILED", "EXPIRED", "CANCELLED"].includes(String(b.status || "").toUpperCase());
      if (!isHist) return false;
      if (historyRange === "ALL" || !nowMs) return true;
      const days = historyRange === "30_DAYS" ? 30 : 60;
      const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
      return new Date(b.created_at).getTime() >= cutoff;
    });
  }, [bookings, historyRange, nowMs]);

  const listToRender = viewMode === "active" ? activeBookings : historyBookings;

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <EditorialHeader activeNav="pesanan" showHorizon />

      <main className="w-full max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#C2410C]">
              {brandDisplay} · Riwayat &amp; QR Check-In
            </p>
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111]">
              {isId ? "Pesanan Saya" : "My Bookings"}
            </h1>
            <p className="text-sm text-neutral-600">
              {isId
                ? "Pantau jadwal sewa meja, status pembayaran, serta tampilkan QR booking saat check-in."
                : "Track your desk reservations, payment status, and check-in QR code."}
            </p>
          </div>

          <Link
            href={localePath("/ruang")}
            className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#DF4A26] transition"
          >
            + Booking Meja Baru
          </Link>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded border border-neutral-300 bg-[#FAFAFA] p-1">
            <button
              type="button"
              onClick={() => setViewMode("active")}
              className={`min-h-[38px] rounded px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                viewMode === "active"
                  ? "bg-[#0B0B0C] text-white"
                  : "text-neutral-600 hover:text-[#111111]"
              }`}
            >
              {isId ? `Aktif (${activeBookings.length})` : `Active (${activeBookings.length})`}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("history")}
              className={`min-h-[38px] rounded px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                viewMode === "history"
                  ? "bg-[#0B0B0C] text-white"
                  : "text-neutral-600 hover:text-[#111111]"
              }`}
            >
              {isId ? "Riwayat" : "History"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {viewMode === "history" && (
              <select
                value={historyRange}
                onChange={(e) => setHistoryRange(e.target.value)}
                className="min-h-[42px] rounded border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-[#111111]"
              >
                <option value="30_DAYS">{isId ? "30 Hari Terakhir" : "Last 30 Days"}</option>
                <option value="2_MONTHS">{isId ? "2 Bulan Terakhir" : "Last 2 Months"}</option>
                <option value="ALL">{isId ? "Semua Riwayat" : "All History"}</option>
              </select>
            )}

            <button
              type="button"
              disabled={exportingExcel || loading}
              onClick={async () => {
                setExportingExcel(true);
                setExportFeedback("");
                try {
                  await exportUserHistoryToExcel({
                    view: viewMode,
                    range: viewMode === "history" ? historyRange : "ALL",
                  });
                  setExportFeedback(
                    isId ? "File Excel riwayat booking berhasil diunduh." : "Excel history file downloaded."
                  );
                } catch (err) {
                  setExportFeedback(err?.message || (isId ? "Gagal mengekspor Excel." : "Failed to export Excel."));
                } finally {
                  setExportingExcel(false);
                }
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded border border-[#0B0B0C] bg-white hover:bg-[#0B0B0C] hover:text-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#111111] disabled:opacity-50 transition cursor-pointer"
            >
              <i className="fi fi-rr-file-spreadsheet text-sm leading-none" aria-hidden="true" />
              {exportingExcel
                ? isId ? "Menyiapkan Excel..." : "Preparing Excel..."
                : isId ? "Ekspor Riwayat (.xlsx)" : "Export History (.xlsx)"}
            </button>
          </div>
        </div>

        {exportFeedback && (
          <div className="rounded-lg border border-dashed border-neutral-300 bg-[#FAFAFA] px-4 py-2.5 text-xs font-medium text-[#111111] flex items-center justify-between gap-3">
            <span>{exportFeedback}</span>
            <button
              type="button"
              onClick={() => setExportFeedback("")}
              className="text-[11px] font-bold text-neutral-500 hover:text-[#111111] cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Orders List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-32 rounded-xl bg-neutral-100 border border-dashed border-neutral-300 animate-pulse" />
            ))}
          </div>
        ) : listToRender.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-white py-14 px-6 text-center space-y-3">
            <h2 className="font-['Playfair_Display',Georgia,serif] text-xl font-semibold text-[#111111]">
              {viewMode === "active"
                ? isId ? "Belum ada booking aktif" : "No active bookings yet"
                : isId ? "Belum ada riwayat booking" : "No booking history yet"}
            </h2>
            <p className="text-xs text-neutral-600 max-w-md mx-auto">
              {isId
                ? "Pilih tanggal, rentang jam, dan kursi favorit Anda di denah lantai TitikFokus."
                : "Pick your date, hour range, and favorite seat on the TitikFokus floor map."}
            </p>
            <div className="pt-2">
              <Link
                href={localePath("/ruang")}
                className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#DF4A26] transition"
              >
                {isId ? "Booking Meja Sekarang" : "Book a Desk Now"}
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {listToRender.map((b) => {
              const expired = isBookingExpired(b);
              const isPending = b.status === "PENDING";
              const isFailed = ["FAILED", "EXPIRED", "CANCELLED"].includes(
                String(b.status || "").toUpperCase()
              );
              const detailHref = localePath(
                isPending
                  ? `/pembayaran/${encodeURIComponent(b.booking_code)}`
                  : `/pesanan/${encodeURIComponent(b.booking_code)}`
              );
              const timeRange = b.show_time
                ? b.end_time
                  ? `${String(b.show_time).slice(0, 5)} - ${String(b.end_time).slice(0, 5)} WIB`
                  : `${String(b.show_time).slice(0, 5)} WIB`
                : "-";

              return (
                <Link
                  key={b.id}
                  href={detailHref}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-white border border-dashed border-neutral-300 p-5 hover:border-[#111111] transition"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold rounded bg-[#060608] px-2.5 py-1 text-white">
                        {b.booking_code}
                      </span>
                      <span
                        className={`rounded px-2.5 py-0.5 text-[10px] font-bold border ${
                          isFailed
                            ? "bg-rose-50 text-rose-800 border-rose-200"
                            : isPending
                              ? "bg-amber-50 text-amber-900 border-amber-300"
                              : expired
                                ? "bg-neutral-100 text-neutral-700 border-neutral-300"
                                : "bg-emerald-50 text-emerald-800 border-emerald-200"
                        }`}
                      >
                        {isFailed
                          ? b.status
                          : isPending
                            ? isId ? "Menunggu Pembayaran" : "Awaiting Payment"
                            : expired
                              ? isId ? "Selesai" : "Ended"
                              : isId ? "Lunas · Siap Check-In" : "Paid · Ready"}
                      </span>
                      {Number(b.points_used || 0) > 0 && (
                        <span className="rounded bg-[#FAFAFA] border border-neutral-300 px-2.5 py-0.5 text-[10px] font-bold text-[#C2410C] tabular-nums">
                          Pakai Poin -{formatRupiah(b.points_used)}
                        </span>
                      )}
                      {Number(b.points_earned || 0) > 0 && !isFailed && (
                        <span className="rounded bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 tabular-nums">
                          +{formatRupiah(b.points_earned)} Poin
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#111111]">
                      {b.room_name || b.studio_name || "Lantai 1"} · Kursi{" "}
                      <span className="text-[#C2410C]">{b.seats_list || b.desks_list || "-"}</span>
                    </h3>

                    <p className="text-xs text-neutral-600 tabular-nums">
                      {formatDateLabel(b.show_date, isId)} · {timeRange}
                      {b.duration_hours ? ` (${b.duration_hours} jam)` : ""}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-neutral-200">
                    <div className="text-base font-extrabold text-[#111111] tabular-nums">
                      {formatRupiah(b.total_amount)}
                    </div>
                    <span className="rounded border border-neutral-300 bg-[#FAFAFA] group-hover:bg-[#0B0B0C] group-hover:border-[#0B0B0C] group-hover:text-white px-3.5 py-1.5 text-[11px] font-bold text-[#111111] transition">
                      {isPending
                        ? isId ? "Bayar Sekarang" : "Pay Now"
                        : isId ? "Lihat QR & Invoice" : "View QR & Invoice"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
