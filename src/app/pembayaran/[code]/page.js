"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useLang } from "@/lib/i18n";
import { EditorialHeader } from "@/components/EditorialHeader";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function formatRemaining(ms) {
  if (ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function PaymentPageContent() {
  const params = useParams();
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );

  const code = decodeURIComponent(String(params?.code || ""));
  const [booking, setBooking] = useState(null);
  const [serviceFeePerTicket, setServiceFeePerTicket] = useState(0);
  const [loading, setLoading] = useState(true);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [generatedQrUrl, setGeneratedQrUrl] = useState("");
  const [qrImgStage, setQrImgStage] = useState(0); // 0: qr_data_uri, 1: qr_code_url, 2: generated
  const [copiedVa, setCopiedVa] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const loadBooking = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch("/api/bookings", { cache: "no-store" });
      if (res.status === 401) {
        router.replace(localePath("/login"));
        return;
      }
      if (res.status === 403) {
        router.replace("/403");
        return;
      }
      if (res.status >= 500) {
        router.replace("/500");
        return;
      }
      const data = await res.json();
      if (data?.success) {
        if (typeof data.serviceFeePerTicket === "number") {
          setServiceFeePerTicket(data.serviceFeePerTicket);
        }
        const found = (data.bookings || []).find(
          (b) => String(b.booking_code).toUpperCase() === code.toUpperCase()
        );
        if (!found) {
          router.replace("/404");
          return;
        }
        setBooking(found);
        setQrImgStage(0);
        if (found?.qr_string) {
          try {
            const url = await QRCode.toDataURL(found.qr_string, {
              width: 320,
              margin: 2,
              color: { dark: "#0F172A", light: "#FFFFFF" },
            });
            setGeneratedQrUrl(url);
          } catch {
            setGeneratedQrUrl("");
          }
        }
      }
    } catch {
      router.replace("/500");
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    loadBooking(true);
  }, [code]);

  const handleCheckStatus = async (silent = false) => {
    if (!booking?.booking_code || checkingStatus) return;
    if (!silent) setCheckingStatus(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_code)}/status`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data?.success && data?.status && data.status !== booking.status) {
        await loadBooking(false);
      }
    } catch {
      // ignore transient polling error
    } finally {
      if (!silent) setCheckingStatus(false);
    }
  };

  // Poll payment status every 4 seconds while PENDING
  useEffect(() => {
    if (!booking || booking.status !== "PENDING") return;
    const timer = setInterval(() => {
      handleCheckStatus(true);
    }, 4000);
    return () => clearInterval(timer);
  }, [booking?.booking_code, booking?.status]);

  // Countdown tick every second while PENDING & auto-expire check at 00:00
  useEffect(() => {
    if (!booking || booking.status !== "PENDING") return;
    const tick = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const rawExp = booking?.payment_expired_at || booking?.expires_at;
      if (rawExp && now >= new Date(rawExp).getTime()) {
        handleCheckStatus(true);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [booking?.booking_code, booking?.status, booking?.payment_expired_at, booking?.expires_at]);

  // Auto-redirect to E-Ticket once PAID
  useEffect(() => {
    if (!booking) return;
    if (booking.status === "PAID" || booking.status === "CONFIRMED") {
      const timer = setTimeout(() => {
        router.replace(localePath(`/pesanan/${encodeURIComponent(booking.booking_code)}`));
      }, 1800);
      return () => clearTimeout(timer);
    }
  }, [booking?.status, booking?.booking_code]);

  const handleDownloadQr = async () => {
    if (!activeQrSrc && !booking?.qr_string) return;
    const filename = `QR-${booking?.booking_code || "TitikFokus"}.png`;
    try {
      let pngDataUrl = "";
      if (booking?.qr_string) {
        pngDataUrl = await QRCode.toDataURL(booking.qr_string, {
          width: 512,
          margin: 3,
          color: { dark: "#0F172A", light: "#FFFFFF" },
        });
      } else if (String(activeQrSrc).startsWith("data:image/png")) {
        pngDataUrl = activeQrSrc;
      } else {
        // Render SVG / WebP / JPEG / remote URL onto a clean white-background PNG canvas
        pngDataUrl = await new Promise((resolve, reject) => {
          const img = new Image();
          if (!String(activeQrSrc).startsWith("data:")) {
            img.crossOrigin = "anonymous";
          }
          img.onload = () => {
            const size = 512;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, size, size);
            ctx.drawImage(img, 24, 24, size - 48, size - 48);
            try {
              resolve(canvas.toDataURL("image/png"));
            } catch (e) {
              reject(e);
            }
          };
          img.onerror = reject;
          img.src = activeQrSrc;
        });
      }

      const res = await fetch(pngDataUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Fallback: open original image in a new tab if cross-origin canvas is restricted
      if (activeQrSrc) {
        window.open(activeQrSrc, "_blank", "noopener,noreferrer");
      }
    }
  };

  const qrSources = useMemo(() => {
    const list = [];
    if (booking?.qr_data_uri && String(booking.qr_data_uri).startsWith("data:")) {
      list.push(booking.qr_data_uri);
    }
    if (booking?.qr_code_url) {
      list.push(booking.qr_code_url);
    }
    if (generatedQrUrl) {
      list.push(generatedQrUrl);
    }
    return list;
  }, [booking?.qr_data_uri, booking?.qr_code_url, generatedQrUrl]);

  const activeQrSrc = qrSources[qrImgStage] || null;

  const isPending = booking?.status === "PENDING";
  const isPaid = booking?.status === "PAID" || booking?.status === "CONFIRMED";
  const isFailed = ["FAILED", "EXPIRED", "CANCELLED"].includes(String(booking?.status || "").toUpperCase());

  const expiryTimeMs = useMemo(() => {
    const rawExp = booking?.payment_expired_at || booking?.expires_at;
    if (!rawExp) return null;
    const t = new Date(rawExp).getTime();
    return Number.isNaN(t) ? null : t;
  }, [booking?.payment_expired_at, booking?.expires_at]);

  const remainingMs = expiryTimeMs ? Math.max(0, expiryTimeMs - nowMs) : null;

  const seatsArr = booking?.seats_list
    ? String(booking.seats_list).split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  const seatCount = Number(booking?.seat_count || 0) > 0 ? Number(booking.seat_count) : Math.max(1, seatsArr.length);
  const unitPrice = Number(booking?.ticket_price || 0) || Math.round(Number(booking?.total_amount || 0) / seatCount);
  const dbTicketSubtotal = Number(booking?.ticket_subtotal || 0);
  const subtotal = dbTicketSubtotal > 0 ? dbTicketSubtotal : unitPrice * seatCount;
  const totalPaid = Number(booking?.total_amount ?? subtotal);
  const serviceFeeTotal = seatCount * serviceFeePerTicket;
  const channelFeeTotal = Number(booking?.channel_fee || 0);
  const pointsUsed = Number(booking?.points_used || 0);
  const pointsEarned = Number(booking?.points_earned || 0);
  const discountAmount = Math.max(0, subtotal + serviceFeeTotal + channelFeeTotal - pointsUsed - totalPaid);

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <EditorialHeader activeNav="pesanan" showHorizon />

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 pb-24 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push(localePath("/pesanan"))}
              className="w-10 h-10 rounded border border-neutral-300 bg-white hover:border-[#111111] flex items-center justify-center text-[#111111] cursor-pointer"
              aria-label={isId ? "Kembali" : "Back"}
            >
              ←
            </button>
            <div>
              <h1 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-semibold text-[#111111]">
                {isId ? "Pembayaran Booking" : "Booking Payment"}
              </h1>
              <p className="text-xs text-neutral-600">
                {isId
                  ? "Selesaikan pembayaran sebelum batas waktu berakhir agar kursi tidak terlepas."
                  : "Complete payment before expiration to secure your seats."}
              </p>
            </div>
          </div>

          {isPending && remainingMs !== null && (
            <div className="rounded bg-[#060608] px-3.5 py-2 text-xs font-bold text-[#F59E0B] tabular-nums">
              {isId ? "Batas waktu: " : "Expires in: "}
              <span>{formatRemaining(remainingMs)}</span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-80 rounded-xl bg-neutral-100 border border-dashed border-neutral-300 animate-pulse" />
        ) : !booking ? (
          <div className="rounded-xl bg-white border border-dashed border-neutral-300 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#111111]">
              {isId ? "Transaksi pembayaran tidak ditemukan" : "Payment transaction not found"}
            </p>
            <Link
              href={localePath("/pesanan")}
              className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] px-5 text-xs font-bold uppercase tracking-wider text-white"
            >
              {isId ? "Kembali ke Pesanan Saya" : "Back to My Orders"}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            {/* Left 3 cols: QR Code & Gateway Payment Box */}
            <div className="lg:col-span-3 rounded-xl bg-white border border-dashed border-neutral-300 p-6 text-center space-y-5">
              {isPaid ? (
                <div className="py-8 space-y-4">
                  <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl font-bold">
                    ✓
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-[#111111]">
                      {isId ? "Pembayaran Berhasil!" : "Payment Successful!"}
                    </h2>
                    <p className="text-xs text-neutral-600">
                      {isId
                        ? "Pembayaran telah dikonfirmasi. Mengalihkan ke Booking Pass Anda..."
                        : "Your payment is confirmed. Redirecting to your Booking Pass..."}
                    </p>
                  </div>
                  <Link
                    href={localePath(`/pesanan/${encodeURIComponent(booking.booking_code)}`)}
                    className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] hover:bg-[#27272A] px-6 text-xs font-bold uppercase tracking-wider text-white transition"
                  >
                    {isId ? "Lihat Booking Pass & QR" : "View Booking Pass & QR"}
                  </Link>
                </div>
              ) : isFailed ? (
                <div className="py-8 space-y-4">
                  <div className="mx-auto w-14 h-14 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-2xl font-bold">
                    ✕
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-[#111111]">
                      {isId ? `Pembayaran ${booking.status}` : `Payment ${booking.status}`}
                    </h2>
                    <p className="text-xs text-neutral-600">
                      {isId
                        ? "Transaksi tidak berhasil atau kedaluwarsa. Kursi telah dilepaskan kembali."
                        : "Transaction failed or expired. Your seats have been released."}
                    </p>
                  </div>
                  <Link
                    href="/ruang"
                    className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] hover:bg-[#27272A] px-6 text-xs font-bold uppercase tracking-wider text-white transition"
                  >
                    Booking Meja Lagi
                  </Link>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
                      <span className="w-2 h-2 rounded-full bg-[#DF4A26]" />
                      {String(booking.payment_method || "QRIS").replace(/\s*\bsimulator\b\s*/gi, " ").trim() || "QRIS"} · {isId ? "Menunggu Pembayaran" : "Awaiting Payment"}
                    </span>
                    <div className="pt-1">
                      <span className="block text-[11px] text-neutral-600">
                        {isId ? "Total Tagihan" : "Total Amount"}
                      </span>
                      <p className="text-2xl sm:text-3xl font-extrabold text-[#111111] tabular-nums">
                        {formatRupiah(totalPaid)}
                      </p>
                    </div>
                  </div>

                  {/* QR Code Image Section */}
                  {activeQrSrc ? (
                    <div className="space-y-3">
                      <div className="mx-auto w-64 h-64 sm:w-72 sm:h-72 rounded-xl border-2 border-[#0B0B0C] bg-white p-4 flex items-center justify-center">
                        <img
                          src={activeQrSrc}
                          alt={`QR Pembayaran ${booking.gateway_reference || booking.booking_code}`}
                          width={256}
                          height={256}
                          className="w-full h-full object-contain"
                          onError={() => {
                            if (qrImgStage + 1 < qrSources.length) {
                              setQrImgStage((s) => s + 1);
                            }
                          }}
                        />
                      </div>
                      <p className="text-xs text-neutral-600 max-w-sm mx-auto">
                        {isId
                          ? "Pindai kode QR di atas menggunakan aplikasi e-wallet (GoPay, OVO, Dana, ShopeePay) atau mobile banking."
                          : "Scan the QR code above using your e-wallet or mobile banking app."}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadQr}
                          className="min-h-[42px] rounded border border-neutral-300 bg-white hover:border-[#111111] px-5 py-2 text-xs font-bold text-[#111111] transition cursor-pointer"
                        >
                          Unduh QR (.png)
                        </button>
                      </div>
                    </div>
                  ) : booking.va_number ? (
                    <div className="space-y-4 text-left">
                      <div className="rounded-xl border border-dashed border-neutral-300 bg-[#FAFAFA] p-5 space-y-3 text-center">
                        <div className="inline-flex items-center gap-2 rounded bg-[#060608] px-3 py-1 text-[11px] font-bold text-[#F59E0B]">
                          <span>{booking.bank_code || booking.payment_method || "VIRTUAL ACCOUNT"}</span>
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-neutral-600">
                            {isId ? "Nomor Virtual Account" : "Virtual Account Number"}
                          </span>
                          <p className="mt-1 font-mono text-xl sm:text-2xl font-black tracking-wider text-[#111111] select-all">
                            {booking.va_number}
                          </p>
                        </div>
                        <div>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(String(booking.va_number));
                                setCopiedVa(true);
                                setTimeout(() => setCopiedVa(false), 2000);
                              } catch {}
                            }}
                            className="min-h-[42px] rounded border border-neutral-300 bg-white hover:border-[#111111] px-5 py-2 text-xs font-bold text-[#111111] transition"
                          >
                            {copiedVa
                              ? isId ? "Nomor VA Tersalin ✓" : "VA Number Copied ✓"
                              : isId ? "Salin Nomor VA" : "Copy VA Number"}
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-neutral-200 bg-[#FAFAFA] p-4 space-y-2 text-xs text-neutral-600">
                        <p className="font-bold text-[#111111]">
                          {isId ? "Cara Pembayaran Transfer Virtual Account:" : "How to Pay via Virtual Account:"}
                        </p>
                        <ol className="list-decimal pl-4 space-y-1">
                          <li>
                            {isId
                              ? `Buka aplikasi mobile banking atau ATM ${booking.bank_code || "bank pilihan Anda"}.`
                              : `Open your ${booking.bank_code || "bank"} mobile banking app or ATM.`}
                          </li>
                          <li>
                            {isId
                              ? "Pilih menu Transfer / Pembayaran Virtual Account."
                              : "Select Transfer / Virtual Account payment menu."}
                          </li>
                          <li>
                            {isId
                              ? `Masukkan nomor Virtual Account ${booking.va_number} dan periksa total tagihan ${formatRupiah(totalPaid)}.`
                              : `Enter Virtual Account number ${booking.va_number} and verify total ${formatRupiah(totalPaid)}.`}
                          </li>
                          <li>
                            {isId
                              ? "Konfirmasi transaksi. Booking Pass & QR Anda akan otomatis aktif setelah pembayaran diterima."
                              : "Confirm payment. Your Booking Pass & QR will activate automatically once payment is received."}
                          </li>
                        </ol>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-neutral-200 bg-[#FAFAFA] p-5 text-xs text-neutral-600 space-y-3">
                      <p>
                        {isId
                          ? "Silakan selesaikan pembayaran sesuai metode yang Anda pilih."
                          : "Please complete your payment using your selected payment method."}
                      </p>
                      {booking.checkout_url && (
                        <a
                          href={booking.checkout_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] hover:bg-[#27272A] px-5 text-xs font-bold uppercase tracking-wider text-white transition"
                        >
                          {isId ? "Lanjutkan Pembayaran" : "Continue Payment"}
                        </a>
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      disabled={checkingStatus}
                      onClick={() => handleCheckStatus(false)}
                      className="w-full min-h-[46px] rounded bg-[#0B0B0C] hover:bg-[#DF4A26] py-3 text-xs font-bold uppercase tracking-[0.09em] text-white disabled:opacity-50 transition cursor-pointer"
                    >
                      {checkingStatus
                        ? isId ? "Memeriksa Status..." : "Checking Status..."
                        : isId ? "Cek Status Pembayaran" : "Check Payment Status"}
                    </button>

                    {!confirmCancel ? (
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(true)}
                        className="w-full min-h-[42px] rounded border border-rose-300 bg-rose-50 hover:bg-rose-600 hover:text-white py-2 text-xs font-bold uppercase tracking-wider text-rose-700 transition cursor-pointer"
                      >
                        {isId ? "Batalkan Pesanan Ini" : "Cancel This Order"}
                      </button>
                    ) : (
                      <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 space-y-2 text-left">
                        <p className="text-[11px] font-semibold text-rose-800">
                          {isId
                            ? "Batalkan pembayaran sekarang? Kursi akan langsung dilepaskan dan poin yang terpakai dikembalikan."
                            : "Cancel payment now? Desks will be released immediately and used points refunded."}
                        </p>
                        {cancelError && <p className="text-[11px] font-bold text-rose-700">{cancelError}</p>}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={cancelling}
                            onClick={async () => {
                              setCancelling(true);
                              setCancelError("");
                              try {
                                const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_code)}/manage`, {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ action: "CANCEL" }),
                                });
                                const json = await res.json();
                                if (!res.ok || !json?.success) {
                                  setCancelError(json?.error || "Gagal membatalkan pesanan.");
                                } else {
                                  setConfirmCancel(false);
                                  await loadBooking(false);
                                }
                              } catch {
                                setCancelError("Gagal menghubungi server.");
                              } finally {
                                setCancelling(false);
                              }
                            }}
                            className="min-h-[36px] rounded bg-rose-700 hover:bg-rose-800 px-3 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer"
                          >
                            {cancelling ? "Membatalkan..." : "Ya, Batalkan"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancel(false)}
                            className="min-h-[36px] rounded border border-neutral-300 bg-white px-3 text-[11px] font-semibold text-neutral-700 cursor-pointer"
                          >
                            Kembali
                          </button>
                        </div>
                      </div>
                    )}

                    <p className="text-[11px] text-neutral-600">
                      {isId
                        ? "Masa aktif QRIS & pembayaran adalah 5 menit. Jika pembayaran gagal atau melewati batas waktu, pesanan otomatis berakhir, poin dikembalikan, dan kursi terbuka lagi."
                        : "QRIS payment window is 5 minutes. If payment fails or expires, the order is cancelled, points refunded, and desks released."}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Right 2 cols: Booking & Invoice Breakdown Summary */}
            <div className="lg:col-span-2 rounded-xl bg-white border border-dashed border-neutral-300 overflow-hidden">
              <div className="p-5 bg-[#060608] text-white flex items-start gap-3.5">
                <div className="min-w-0 space-y-1">
                  <span className="inline-block font-mono text-[11px] font-bold rounded bg-[#F59E0B] px-2 py-0.5 text-[#060608]">
                    {booking.booking_code}
                  </span>
                  <h2 className="text-sm font-bold text-white leading-snug pt-1">
                    {booking.space_title || booking.movie_title || `${brandDisplay} Space`}
                  </h2>
                  <p className="text-[11px] font-semibold text-neutral-300">
                    {booking.venue_name || booking.cinema_name || brandDisplay} · {booking.room_name || booking.studio_name || "Lantai 1"}
                  </p>
                  <p className="text-[11px] text-neutral-400 tabular-nums">
                    {booking.show_date
                      ? new Date(booking.show_date).toLocaleDateString(isId ? "id-ID" : "en-US", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "-"}{" "}
                    · {booking.show_time
                      ? booking.end_time
                        ? `${String(booking.show_time).slice(0, 5)} - ${String(booking.end_time).slice(0, 5)} WIB`
                        : `${String(booking.show_time).slice(0, 5)} WIB`
                      : "-"}
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-2.5 text-xs text-neutral-600">
                <div className="flex justify-between gap-3">
                  <span>{isId ? "Kursi Dipilih" : "Selected Seats"}</span>
                  <strong className="text-[#C2410C] text-right">{booking.seats_list || booking.desks_list || "-"}</strong>
                </div>
                <div className="flex justify-between">
                  <span>
                    {isId ? "Sewa Kursi / Ruang" : "Space Rental"} ({seatCount}x)
                  </span>
                  <span className="font-semibold text-[#111111] tabular-nums">{formatRupiah(subtotal)}</span>
                </div>
                {serviceFeeTotal > 0 && (
                  <div className="flex justify-between">
                    <span>
                      {isId ? "Biaya Layanan" : "Service Fee"} ({seatCount}x)
                    </span>
                    <span className="font-semibold text-[#111111] tabular-nums">{formatRupiah(serviceFeeTotal)}</span>
                  </div>
                )}
                {channelFeeTotal > 0 && (
                  <div className="flex justify-between">
                    <span>{isId ? "Biaya Pembayaran" : "Payment Fee"}</span>
                    <span className="font-semibold text-[#111111] tabular-nums">{formatRupiah(channelFeeTotal)}</span>
                  </div>
                )}
                {pointsUsed > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>{isId ? "Potongan Poin Saya" : "Points Redeemed"}</span>
                    <span className="tabular-nums">-{formatRupiah(pointsUsed)}</span>
                  </div>
                )}
                <div className="pt-2.5 border-t border-dashed border-neutral-300 flex justify-between items-center text-sm font-extrabold text-[#111111]">
                  <span>{isId ? "Total" : "Total"}</span>
                  <span className="tabular-nums">{formatRupiah(totalPaid)}</span>
                </div>
                {pointsEarned > 0 && (
                  <div className="rounded bg-emerald-50 border border-emerald-200 px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold text-emerald-800">
                    <span>{isId ? "Bonus Poin (10%)" : "Points Earned (10%)"}</span>
                    <span className="font-bold tabular-nums">+{formatRupiah(pointsEarned)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <PaymentPageContent />
    </Suspense>
  );
}
