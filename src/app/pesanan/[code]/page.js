"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useLang } from "@/lib/i18n";
import { EditorialHeader } from "@/components/EditorialHeader";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { CustomDatePicker, CustomOptionSelect } from "@/components/BookingPickers";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function isShowExpired(booking) {
  if (!booking?.show_date) return false;
  const d = new Date(booking.show_date);
  if (Number.isNaN(d.getTime())) return false;
  const endOfShowDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return endOfShowDay.getTime() < Date.now();
}

function TicketDetailContent() {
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
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [payQrDataUrl, setPayQrDataUrl] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [todayWib, setTodayWib] = useState("");
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleStart, setRescheduleStart] = useState("09:00");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [manageBusy, setManageBusy] = useState(false);
  const [manageFeedback, setManageFeedback] = useState({ type: "", text: "" });
  const [ratingVal, setRatingVal] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [savedFeedback, setSavedFeedback] = useState(null);
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState("");
  const [sendingInvoice, setSendingInvoice] = useState(false);
  const [invoiceNotice, setInvoiceNotice] = useState({ type: "", text: "" });

  const loadBooking = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (!raw) {
        router.replace(localePath("/login"));
        return;
      }
      const parsed = JSON.parse(raw);
      const q = new URLSearchParams();
      if (parsed.id) q.set("userId", String(parsed.id));
      if (parsed.phoneNumber) q.set("phoneNumber", String(parsed.phoneNumber));

      const httpRes = await fetch(`/api/bookings?${q.toString()}`, { cache: "no-store" });
      if (httpRes.status === 401) {
        router.replace(localePath("/login"));
        return;
      }
      if (httpRes.status === 403) {
        router.replace("/403");
        return;
      }
      if (httpRes.status >= 500) {
        router.replace("/500");
        return;
      }
      const res = await httpRes.json();
      setNowMs(Date.now());
      setTodayWib(
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Jakarta",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date())
      );
      if (res?.success) {
        if (typeof res.serviceFeePerTicket === "number") {
          setServiceFeePerTicket(res.serviceFeePerTicket);
        }
        const found = (res.bookings || []).find(
          (b) => String(b.booking_code).toUpperCase() === code.toUpperCase()
        );
        if (!found) {
          router.replace("/404");
          return;
        }
        setBooking(found);
        setRescheduleDate(String(found.show_date || "").slice(0, 10));
        setRescheduleStart(String(found.show_time || "09:00").slice(0, 5));
        if (found && (found.status === "PAID" || found.status === "CONFIRMED")) {
          fetch(`/api/bookings/${encodeURIComponent(found.booking_code)}/feedback`, { cache: "no-store" })
            .then((r) => r.json())
            .then((fb) => {
              if (fb?.success && fb.feedback) {
                setSavedFeedback(fb.feedback);
                setRatingVal(Number(fb.feedback.rating || 5));
                setFeedbackComment(fb.feedback.comment || "");
              }
            })
            .catch(() => {});
        }
        if (found && (found.status === "PAID" || found.status === "CONFIRMED") && !isShowExpired(found)) {
          try {
            const url = await QRCode.toDataURL(found.booking_code, {
              width: 260,
              margin: 1,
              color: { dark: "#0F172A", light: "#FFFFFF" },
            });
            setQrDataUrl(url);
          } catch {}
        } else if (found?.qr_string && !found?.qr_data_uri) {
          try {
            const payUrl = await QRCode.toDataURL(found.qr_string, {
              width: 260,
              margin: 1,
              color: { dark: "#0F172A", light: "#FFFFFF" },
            });
            setPayQrDataUrl(payUrl);
          } catch {}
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

  const handleCheckPaymentStatus = async (silent = false) => {
    if (!booking?.booking_code || checkingStatus) return;
    if (!silent) setCheckingStatus(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_code)}/status`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success && data.status && data.status !== booking.status) {
        await loadBooking(false);
      }
    } catch {
      // ignore transient poll error
    } finally {
      if (!silent) setCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (!booking || booking.status !== "PENDING") return;
    const timer = setInterval(() => {
      handleCheckPaymentStatus(true);
    }, 5000);
    return () => clearInterval(timer);
  }, [booking?.booking_code, booking?.status]);

  const expired = booking ? isShowExpired(booking) : false;
  const isPendingPayment = booking?.status === "PENDING";
  const isFailedOrExpired = ["FAILED", "EXPIRED", "CANCELLED"].includes(String(booking?.status || "").toUpperCase());
  const seatsArr = booking?.seats_list
    ? String(booking.seats_list)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const seatsDetail = Array.isArray(booking?.seats_detail) ? booking.seats_detail : [];
  const seatCount = Number(booking?.seat_count || 0) > 0 ? Number(booking.seat_count) : Math.max(1, seatsArr.length);
  const unitPrice = Number(booking?.ticket_price || 0) || Math.round(Number(booking?.total_amount || 0) / seatCount);
  const dbTicketSubtotal = Number(booking?.ticket_subtotal || 0);
  const subtotal = dbTicketSubtotal > 0 ? dbTicketSubtotal : unitPrice * seatCount;
  const totalPaid = Number(booking?.total_amount ?? subtotal);
  const serviceFeeTotal = seatCount * serviceFeePerTicket;
  const channelFeeTotal = Number(booking?.channel_fee || 0);
  const discountAmount = Math.max(0, subtotal + serviceFeeTotal + channelFeeTotal - totalPaid);
  const uniqueSeatPrices = new Set(seatsDetail.map((s) => Number(s.price || 0)).filter((p) => p > 0));
  const uniformSeatPrice = uniqueSeatPrices.size === 1 ? [...uniqueSeatPrices][0] : uniqueSeatPrices.size === 0 ? unitPrice : null;

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!booking?.booking_code || manageBusy) return;
    setManageBusy(true);
    setManageFeedback({ type: "", text: "" });
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_code)}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESCHEDULE",
          bookingDate: rescheduleDate,
          startTime: rescheduleStart,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setManageFeedback({ type: "error", text: json?.error || "Gagal memindahkan jadwal." });
      } else {
        setManageFeedback({ type: "success", text: json.message });
        setShowReschedule(false);
        await loadBooking(false);
      }
    } catch {
      setManageFeedback({ type: "error", text: "Koneksi gagal saat mengubah jadwal." });
    } finally {
      setManageBusy(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!booking?.booking_code || manageBusy) return;
    setManageBusy(true);
    setManageFeedback({ type: "", text: "" });
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_code)}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCEL" }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setManageFeedback({ type: "error", text: json?.error || "Gagal membatalkan pesanan." });
      } else {
        setManageFeedback({ type: "success", text: json.message });
        setConfirmCancel(false);
        await loadBooking(false);
      }
    } catch {
      setManageFeedback({ type: "error", text: "Koneksi gagal saat membatalkan pesanan." });
    } finally {
      setManageBusy(false);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!booking?.booking_code || savingFeedback) return;
    setSavingFeedback(true);
    setFeedbackNotice("");
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_code)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: ratingVal, comment: feedbackComment }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setFeedbackNotice(json?.error || "Gagal menyimpan ulasan.");
      } else {
        setSavedFeedback(json.feedback);
        setFeedbackNotice(json.message);
      }
    } catch {
      setFeedbackNotice("Gagal menghubungi server ulasan.");
    } finally {
      setSavingFeedback(false);
    }
  };

  const handleSendInvoiceEmail = async () => {
    if (!booking?.booking_code || sendingInvoice) return;
    setSendingInvoice(true);
    setInvoiceNotice({ type: "", text: "" });
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.booking_code)}/invoice`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setInvoiceNotice({ type: "error", text: json?.error || "Gagal mengirim invoice ke email." });
      } else {
        setInvoiceNotice({ type: "success", text: json.message });
      }
    } catch {
      setInvoiceNotice({ type: "error", text: "Koneksi gagal saat mengirim invoice email." });
    } finally {
      setSendingInvoice(false);
    }
  };

  const durationHoursNum = Math.max(1, Number(booking?.duration_hours || 1));
  const maxStartHour = 23 - durationHoursNum;
  const startTimeOptions = [];
  for (let h = 8; h <= maxStartHour; h += 1) {
    startTimeOptions.push(`${String(h).padStart(2, "0")}:00`);
  }

  let canSelfManage = false;
  if (booking && ["PENDING", "PAID", "CONFIRMED"].includes(String(booking.status || "").toUpperCase()) && !expired) {
    if (booking.status === "PENDING") {
      canSelfManage = true;
    } else if (nowMs > 0 && booking.show_date && booking.show_time) {
      const startMs = new Date(`${String(booking.show_date).slice(0, 10)}T${String(booking.show_time).slice(0, 5)}:00+07:00`).getTime();
      canSelfManage = Number.isFinite(startMs) ? startMs - nowMs >= 2 * 60 * 60 * 1000 : false;
    }
  }

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <div className="print:hidden">
        <EditorialHeader activeNav="pesanan" showHorizon />
      </div>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 pb-24 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push(localePath("/pesanan"))}
              className="print:hidden w-10 h-10 rounded border border-neutral-300 bg-white hover:border-[#111111] flex items-center justify-center text-[#111111] cursor-pointer"
              aria-label={isId ? "Kembali" : "Back"}
            >
              ←
            </button>
            <h1 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-semibold text-[#111111]">
              {expired
                ? isId ? "Detail Transaksi" : "Transaction Details"
                : isId ? "Detail & QR Booking" : "Booking Details & QR"}
            </h1>
          </div>

          {booking && (
            <div className="print:hidden flex flex-wrap items-center gap-2">
              {["PAID", "CONFIRMED"].includes(String(booking.status || "").toUpperCase()) && (
                <button
                  type="button"
                  disabled={sendingInvoice}
                  onClick={handleSendInvoiceEmail}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded bg-[#0B0B0C] hover:bg-[#DF4A26] px-4 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50 transition cursor-pointer"
                >
                  <i className="fi fi-rr-envelope text-sm leading-none" aria-hidden="true" />
                  {sendingInvoice
                    ? isId ? "Mengirim..." : "Sending..."
                    : isId ? "Kirim Invoice ke Email" : "Email Invoice"}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 min-h-[42px] rounded border border-[#0B0B0C] bg-white hover:bg-[#0B0B0C] hover:text-white px-4 text-xs font-bold uppercase tracking-wider text-[#111111] transition cursor-pointer"
              >
                <i className="fi fi-rr-print text-sm leading-none" aria-hidden="true" />
                {isId ? "Cetak / PDF Invoice" : "Print / PDF Invoice"}
              </button>
            </div>
          )}
        </div>

        {invoiceNotice.text && (
          <div
            className={`print:hidden rounded-lg border px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 ${
              invoiceNotice.type === "error"
                ? "border-rose-300 bg-rose-50 text-rose-700"
                : "border-emerald-300 bg-emerald-50 text-emerald-700"
            }`}
          >
            <span>{invoiceNotice.text}</span>
            <button
              type="button"
              onClick={() => setInvoiceNotice({ type: "", text: "" })}
              className="text-[11px] font-bold underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {loading ? (
          <div className="h-72 rounded-xl bg-neutral-100 border border-dashed border-neutral-300 animate-pulse" />
        ) : !booking ? (
          <div className="rounded-xl bg-white border border-dashed border-neutral-300 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#111111]">
              {isId ? "Booking tidak ditemukan" : "Booking not found"}
            </p>
            <Link
              href={localePath("/pesanan")}
              className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] px-5 text-xs font-bold uppercase tracking-wider text-white"
            >
              {isId ? "Kembali ke Pesanan Saya" : "Back to My Orders"}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Left 2 Columns: Ticket Info & Cost Breakdown */}
            <div className="lg:col-span-2 rounded-xl bg-white border border-dashed border-neutral-300 overflow-hidden">
              {/* Top Space Header */}
              <div className="p-5 sm:p-6 bg-[#060608] text-white">
                <div className="min-w-0 space-y-2">
                  <span
                    className={`inline-block rounded px-2.5 py-0.5 text-[10px] font-bold border ${
                      isFailedOrExpired
                        ? "bg-rose-500/20 text-rose-200 border-rose-400/40"
                        : isPendingPayment
                        ? "bg-amber-400/20 text-amber-200 border-amber-400/40"
                        : expired
                        ? "bg-white/10 text-neutral-300 border-white/20"
                        : "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
                    }`}
                  >
                    {isFailedOrExpired
                      ? isId ? `Pembayaran ${booking.status}` : `Payment ${booking.status}`
                      : isPendingPayment
                      ? isId ? "Menunggu Pembayaran" : "Awaiting Payment"
                      : expired
                      ? isId ? "Sesi Berakhir" : "Ended"
                      : isId ? "Booking Aktif · Siap Check-In" : "Active · Ready to Check-In"}
                  </span>
                  <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
                    {booking.space_title || booking.movie_title || `${BRAND.brandName} Space`}
                  </h2>
                  <p className="text-xs font-semibold text-neutral-300">
                    {String(booking.venue_name || booking.cinema_name || brandDisplay).replace(/cin[eé]mora|workmora/gi, "TitikFokus")} · {booking.room_name || booking.studio_name || "Lantai 1"}
                  </p>
                  <p className="text-xs text-neutral-400 tabular-nums">
                    {booking.show_date
                      ? new Date(booking.show_date).toLocaleDateString(isId ? "id-ID" : "en-US", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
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

              {/* Seats & Booking Meta */}
              <div className="p-5 sm:p-6 grid grid-cols-2 sm:grid-cols-3 gap-4 border-b border-neutral-200 bg-[#FAFAFA] text-xs">
                <div>
                  <span className="block text-[11px] text-neutral-600 mb-0.5">
                    {isId ? "Kode Booking" : "Booking Code"}
                  </span>
                  <strong className="font-mono text-sm text-[#111111]">{booking.booking_code}</strong>
                </div>
                <div>
                  <span className="block text-[11px] text-neutral-600 mb-0.5">
                    {isId ? "Kursi Dipilih" : "Selected Seats"}
                  </span>
                  <strong className="text-sm text-[#C2410C]">{booking.seats_list || "-"}</strong>
                </div>
                <div>
                  <span className="block text-[11px] text-neutral-600 mb-0.5">
                    {isId ? "Waktu Transaksi" : "Transaction Time"}
                  </span>
                  <strong className="text-[#111111] tabular-nums">
                    {booking.created_at
                      ? new Date(booking.created_at).toLocaleString(isId ? "id-ID" : "en-US", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </strong>
                </div>
              </div>

              {/* Rincian Biaya */}
              <div className="p-5 sm:p-6 space-y-3">
                <h3 className="text-sm font-bold text-[#111111]">
                  {isId ? "Rincian Biaya" : "Payment Breakdown"}
                </h3>
                <div className="space-y-2 text-xs text-neutral-600">
                  <div className="flex justify-between gap-4">
                    <div>
                      <span>
                        {isId ? "Biaya Sewa" : "Rental Fee"}{" "}
                        {uniformSeatPrice !== null
                          ? `(${seatCount}x ${formatRupiah(uniformSeatPrice)})`
                          : `(${seatCount} ${isId ? "kursi" : "seats"})`}
                      </span>
                      {uniformSeatPrice === null && seatsDetail.length > 0 && (
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          {seatsDetail.map((s) => `${s.code} (${formatRupiah(s.price)})`).join(", ")}
                        </p>
                      )}
                    </div>
                    <span className="font-semibold text-[#111111] tabular-nums shrink-0">{formatRupiah(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {isId ? "Biaya Layanan" : "Service Fee"} ({seatCount}x {formatRupiah(serviceFeePerTicket)})
                    </span>
                    <span className="font-semibold text-[#111111] tabular-nums">
                      {formatRupiah(serviceFeeTotal)}
                    </span>
                  </div>
                  {channelFeeTotal > 0 && (
                    <div className="flex justify-between">
                      <span>
                        {isId ? "Biaya Pembayaran" : "Payment Fee"} ({booking.payment_method || "Gateway"})
                      </span>
                      <span className="font-semibold text-[#111111] tabular-nums">
                        {formatRupiah(channelFeeTotal)}
                      </span>
                    </div>
                  )}
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>{isId ? "Potongan Poin" : "Points Deduction"}</span>
                      <span className="tabular-nums">-{formatRupiah(discountAmount)}</span>
                    </div>
                  )}
                  <div className="pt-2.5 border-t border-dashed border-neutral-300 flex justify-between items-center text-sm">
                    <span className="font-bold text-[#111111]">
                      {isPendingPayment
                        ? isId ? "Total Tagihan" : "Total Due"
                        : isId ? "Total Dibayar" : "Total Paid"}
                    </span>
                    <span className="font-extrabold text-[#111111] tabular-nums">
                      {formatRupiah(totalPaid)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Payment Gateway Checkout OR E-Ticket QR Stub */}
            <div className="rounded-xl bg-white border border-dashed border-neutral-300 p-5 sm:p-6 text-center space-y-4">
              {isFailedOrExpired ? (
                <div className="py-6 space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-700 font-bold text-lg">
                    ✕
                  </div>
                  <h3 className="text-sm font-bold text-[#111111]">
                    {isId ? "Pembayaran Tidak Berhasil" : "Payment Unsuccessful"}
                  </h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    {isId
                      ? `Status transaksi ini adalah ${booking.status}. Silakan buat pesanan baru.`
                      : `This transaction is ${booking.status}. Please place a new booking.`}
                  </p>
                </div>
              ) : isPendingPayment ? (
                <>
                  <div className="space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded bg-[#060608] text-[#F59E0B] text-[10px] font-bold">
                      {booking.payment_method || "QRIS"}
                    </span>
                    <h3 className="text-sm font-bold text-[#111111]">
                      {isId ? "Selesaikan Pembayaran" : "Complete Payment"}
                    </h3>
                    <p className="text-[11px] text-neutral-600">
                      {booking.va_number
                        ? isId
                          ? "Transfer ke nomor Virtual Account berikut untuk menyelesaikan pembayaran."
                          : "Transfer to the following Virtual Account number to complete payment."
                        : isId
                        ? "Pindai kode QR untuk menyelesaikan pembayaran."
                        : "Scan the QR code to complete payment."}
                    </p>
                  </div>

                  {booking.va_number && (
                    <div className="rounded-xl border border-dashed border-neutral-300 bg-[#FAFAFA] p-4 space-y-2">
                      <span className="inline-block rounded bg-[#060608] px-2.5 py-0.5 text-[10px] font-bold text-[#F59E0B]">
                        {booking.bank_code || booking.payment_method || "VIRTUAL ACCOUNT"}
                      </span>
                      <div>
                        <span className="block text-[10px] text-neutral-600">
                          {isId ? "Nomor Virtual Account" : "Virtual Account Number"}
                        </span>
                        <strong className="block font-mono text-base tracking-wider text-[#111111] select-all">
                          {booking.va_number}
                        </strong>
                      </div>
                    </div>
                  )}

                  {(booking.qr_data_uri || booking.qr_code_url || payQrDataUrl) && (
                    <div className="space-y-2.5">
                      <div className="mx-auto w-48 h-48 rounded-xl border-2 border-[#0B0B0C] bg-white p-3 flex items-center justify-center">
                        <img
                          src={booking.qr_data_uri || booking.qr_code_url || payQrDataUrl}
                          alt={`QR Pembayaran ${booking.booking_code}`}
                          width={180}
                          height={180}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <a
                        href={booking.qr_data_uri || booking.qr_code_url || payQrDataUrl}
                        download={`QR-${booking.booking_code}.svg`}
                        className="inline-flex items-center justify-center min-h-[38px] rounded border border-neutral-300 bg-white hover:border-[#111111] px-4 py-1.5 text-[11px] font-bold text-[#111111] transition"
                      >
                        {isId ? "Unduh QR" : "Download QR"}
                      </a>
                    </div>
                  )}

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={checkingStatus}
                      onClick={() => handleCheckPaymentStatus(false)}
                      className="w-full min-h-[44px] rounded bg-[#0B0B0C] hover:bg-[#DF4A26] py-2.5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50 transition"
                    >
                      {checkingStatus
                        ? isId ? "Memeriksa Status..." : "Checking Status..."
                        : isId ? "Cek Status Pembayaran" : "Check Payment Status"}
                    </button>
                  </div>
                </>
              ) : expired ? (
                <div className="py-6 space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600">
                    <i className="fi fi-rr-clock text-xl leading-none" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold text-[#111111]">
                    {isId ? "Sesi Booking Telah Berakhir" : "Booking Session Has Ended"}
                  </h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    {isId
                      ? "Sesi booking ini sudah berakhir sehingga QR check-in tidak lagi aktif."
                      : "This booking session has ended, so the check-in QR code is no longer active."}
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[#111111]">
                      {isId ? "QR Check-In Booking" : "Booking Check-In QR"}
                    </h3>
                    <p className="text-[11px] text-neutral-600">
                      {isId
                        ? "Tunjukkan kepada petugas resepsionis saat check-in."
                        : "Present this code to the receptionist at check-in."}
                    </p>
                  </div>

                  <div className="mx-auto w-48 h-48 rounded-xl border-2 border-[#0B0B0C] bg-white p-3 flex items-center justify-center">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt={`QR ${booking.booking_code}`} width={180} height={180} className="w-full h-full object-contain" />
                    ) : (
                      <div className="w-full h-full rounded bg-neutral-100 animate-pulse" />
                    )}
                  </div>

                  <div className="rounded bg-[#060608] py-2.5 px-3">
                    <span className="block text-[10px] text-neutral-400 uppercase tracking-wider">
                      {isId ? "Kode Booking" : "Booking Code"}
                    </span>
                    <strong className="font-mono text-sm tracking-wider text-[#F59E0B]">
                      {booking.booking_code}
                    </strong>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {booking && !isFailedOrExpired && (
          <div className="print:hidden grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Self-service Reschedule & Cancel */}
            {!expired && (
              <div className="rounded-xl bg-white border border-dashed border-neutral-300 p-5 space-y-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C2410C]">
                    MANAJEMEN MANDIRI
                  </span>
                  <h2 className="font-['Playfair_Display',Georgia,serif] text-lg font-semibold text-[#111111] mt-0.5">
                    {isId ? "Ubah Jadwal & Pembatalan" : "Reschedule & Cancellation"}
                  </h2>
                  <p className="text-xs text-neutral-600 mt-1">
                    {isId
                      ? "Berlaku maksimal H-2 jam sebelum sesi dimulai. Pembatalan otomatis mengembalikan dana ke Poin Selasar."
                      : "Available up to 2 hours before session start. Cancellations refund to Selasar Points."}
                  </p>
                </div>

                {manageFeedback.text && (
                  <div
                    className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                      manageFeedback.type === "error"
                        ? "border-rose-300 bg-rose-50 text-rose-700"
                        : "border-emerald-300 bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {manageFeedback.text}
                  </div>
                )}

                {!canSelfManage ? (
                  <p className="text-xs text-neutral-500 rounded-lg border border-dashed border-neutral-200 bg-[#FAFAFA] px-3.5 py-2.5">
                    {isId
                      ? "Batas waktu perubahan mandiri (H-2 jam sebelum mulai) sudah terlewat. Hubungi resepsionis untuk bantuan."
                      : "Self-service cutoff (2h before start) has passed. Please contact front desk."}
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2.5">
                      {["PAID", "CONFIRMED"].includes(String(booking.status || "").toUpperCase()) && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowReschedule((v) => !v);
                            setConfirmCancel(false);
                          }}
                          className="min-h-[44px] rounded border border-neutral-300 bg-white hover:border-[#0B0B0C] px-4 text-xs font-bold uppercase tracking-wider text-[#111111] transition cursor-pointer"
                        >
                          {showReschedule ? "Tutup Form Jadwal" : "Ubah Jadwal (H-2h)"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmCancel((v) => !v);
                          setShowReschedule(false);
                        }}
                        className="min-h-[44px] rounded border border-rose-300 bg-rose-50 hover:bg-rose-600 hover:text-white px-4 text-xs font-bold uppercase tracking-wider text-rose-700 transition cursor-pointer"
                      >
                        {confirmCancel ? "Batal Konfirmasi" : "Batalkan & Refund Poin"}
                      </button>
                    </div>

                    {showReschedule && (
                      <form onSubmit={handleRescheduleSubmit} className="rounded-lg border border-dashed border-neutral-300 bg-[#FAFAFA] p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1 text-xs font-semibold text-neutral-700">
                            <span className="block">Tanggal Baru</span>
                            <CustomDatePicker
                              value={rescheduleDate}
                              minDate={todayWib || undefined}
                              onChange={setRescheduleDate}
                              ariaLabel="Tanggal Baru"
                            />
                          </div>
                          <div className="space-y-1 text-xs font-semibold text-neutral-700">
                            <span className="block">Jam Mulai ({durationHoursNum} jam)</span>
                            <CustomOptionSelect
                              value={rescheduleStart}
                              onChange={setRescheduleStart}
                              ariaLabel="Jam Mulai"
                              options={startTimeOptions.map((opt) => ({
                                value: opt,
                                label: `${opt} WIB`,
                              }))}
                            />
                          </div>
                        </div>
                        <button
                          type="submit"
                          disabled={manageBusy}
                          className="min-h-[42px] rounded bg-[#0B0B0C] hover:bg-[#DF4A26] px-4 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50 transition cursor-pointer"
                        >
                          {manageBusy ? "Menyimpan..." : "Simpan Jadwal Baru"}
                        </button>
                      </form>
                    )}

                    {confirmCancel && (
                      <div className="rounded-lg border border-rose-300 bg-rose-50/80 p-4 space-y-3">
                        <p className="text-xs font-semibold text-rose-800">
                          Konfirmasi pembatalan pesanan {booking.booking_code}? Nilai pembayaran & poin yang digunakan akan dikembalikan menjadi Poin Selasar.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={manageBusy}
                            onClick={handleCancelBooking}
                            className="min-h-[40px] rounded bg-rose-700 hover:bg-rose-800 px-4 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50 cursor-pointer"
                          >
                            {manageBusy ? "Memproses..." : "Ya, Batalkan Sekarang"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancel(false)}
                            className="min-h-[40px] rounded border border-neutral-300 bg-white px-4 text-xs font-semibold text-neutral-700 cursor-pointer"
                          >
                            Kembali
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Rating & Ulasan Member */}
            {["PAID", "CONFIRMED"].includes(String(booking.status || "").toUpperCase()) && (
              <div className="rounded-xl bg-white border border-dashed border-neutral-300 p-5 space-y-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C2410C]">
                    ULASAN PENGALAMAN
                  </span>
                  <h2 className="font-['Playfair_Display',Georgia,serif] text-lg font-semibold text-[#111111] mt-0.5">
                    {isId ? "Nilai Ruang Kerja & Layanan" : "Rate Workspace & Service"}
                  </h2>
                  <p className="text-xs text-neutral-600 mt-1">
                    {savedFeedback
                      ? "Ulasan Anda telah tercatat dan membantu kami menjaga kualitas Selasar."
                      : "Bagikan kesan Anda mengenai kenyamanan meja, koneksi, dan fasilitas."}
                  </p>
                </div>

                <form onSubmit={handleSubmitFeedback} className="space-y-3">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingVal(star)}
                        className={`min-h-[44px] min-w-[44px] rounded border text-base font-bold transition cursor-pointer ${
                          star <= ratingVal
                            ? "border-[#DF4A26] bg-[#FFF5F2] text-[#DF4A26]"
                            : "border-neutral-300 bg-white text-neutral-400 hover:border-neutral-400"
                        }`}
                        aria-label={`Beri ${star} bintang`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-bold text-[#111111]">{ratingVal}/5</span>
                  </div>

                  <textarea
                    rows={3}
                    maxLength={500}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder={isId ? "Tulis komentar singkat (opsional)..." : "Write a short review (optional)..."}
                    className="w-full rounded border border-neutral-300 bg-white px-3 py-2 text-xs text-[#111111] focus:border-[#0B0B0C] focus:outline-none"
                  />

                  {feedbackNotice && (
                    <p className="text-xs font-medium text-emerald-700">{feedbackNotice}</p>
                  )}

                  <button
                    type="submit"
                    disabled={savingFeedback}
                    className="min-h-[44px] rounded bg-[#0B0B0C] hover:bg-[#DF4A26] px-5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50 transition cursor-pointer"
                  >
                    {savingFeedback
                      ? "Mengirim..."
                      : savedFeedback
                      ? "Perbarui Ulasan"
                      : "Kirim Ulasan"}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function TicketDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <TicketDetailContent />
    </Suspense>
  );
}
