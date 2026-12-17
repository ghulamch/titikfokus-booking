"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DeskChairVisual, isFacilityCategory } from "@/components/DeskChairVisual";
import { exportShiftClosingExcel } from "@/lib/excel-export";
import { CustomDatePicker, CustomOptionSelect } from "@/components/BookingPickers";

const formatRupiah = (n) => "Rp " + (Number(n) || 0).toLocaleString("id-ID");

const NON_BOOKABLE = new Set([
  "TOILET",
  "STAIRS",
  "ELEVATOR",
  "ENTRANCE",
  "PANTRY",
  "MUSHOLLA",
  "PRINTER",
]);

function getTodayJakartaStr() {
  const now = new Date();
  const jakarta = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const y = jakarta.getFullYear();
  const m = String(jakarta.getMonth() + 1).padStart(2, "0");
  const d = String(jakarta.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCurrentJakartaHour() {
  const now = new Date();
  const jakarta = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  return jakarta.getHours();
}

export default function AdminPosTab({ selectedDate, onBookingComplete }) {
  const todayStr = getTodayJakartaStr();
  const currentHour = getCurrentJakartaHour();

  const defaultStartHour = useMemo(() => {
    const nextH = Math.max(8, Math.min(23, currentHour + 1));
    return `${String(nextH).padStart(2, "0")}:00`;
  }, [currentHour]);

  const [posDate, setPosDate] = useState(selectedDate || todayStr);
  const [startHour, setStartHour] = useState(defaultStartHour);
  const [durationHours, setDurationHours] = useState(1);

  const [floors, setFloors] = useState([]);
  const [activeFloorId, setActiveFloorId] = useState(null);
  const [loadingMap, setLoadingMap] = useState(false);
  const [selectedDesks, setSelectedDesks] = useState([]);

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPayment, setSelectedPayment] = useState("Tunai");
  const [cashReceived, setCashReceived] = useState("");
  const [exportingShift, setExportingShift] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const startHourNum = Number(String(startHour).split(":")[0]) || 9;
  const maxDuration = Math.max(1, 24 - startHourNum);
  const effectiveDuration = Math.min(durationHours, maxDuration);
  const endHourNum = Math.min(24, startHourNum + effectiveDuration);
  const endHour = `${String(endHourNum).padStart(2, "0")}:00`;

  const availableHours = useMemo(() => {
    const list = [];
    for (let h = 8; h <= 23; h++) {
      const disabled = posDate === todayStr && h <= currentHour;
      list.push({
        value: `${String(h).padStart(2, "0")}:00`,
        label: `${String(h).padStart(2, "0")}:00 WIB`,
        disabled,
      });
    }
    return list;
  }, [posDate, todayStr, currentHour]);

  useEffect(() => {
    if (posDate === todayStr && startHourNum <= currentHour) {
      const nextH = Math.max(8, Math.min(23, currentHour + 1));
      setStartHour(`${String(nextH).padStart(2, "0")}:00`);
    }
  }, [posDate, todayStr, startHourNum, currentHour]);

  useEffect(() => {
    fetch("/api/payment-methods", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list = d.paymentMethods || d.methods;
        if (d.success && Array.isArray(list)) {
          setPaymentMethods(list.filter((m) => m.is_active !== false));
        }
      })
      .catch(() => { });
  }, []);

  const loadAvailability = useCallback(async () => {
    if (!posDate || !startHour || !endHour || startHour >= endHour) return;
    setLoadingMap(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams({
        date: posDate,
        startHour,
        endHour,
      });
      const res = await fetch(`/api/availability?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.floors)) {
        setFloors(data.floors);
        setActiveFloorId((prev) => {
          if (prev && data.floors.some((f) => Number(f.id) === Number(prev))) return prev;
          return data.floors[0]?.id ?? null;
        });
        setSelectedDesks((prev) => {
          const allDesks = data.floors.flatMap((f) => f.desks || []);
          const byId = new Map(allDesks.map((d) => [Number(d.id), d]));
          return prev.filter((s) => {
            const fresh = byId.get(Number(s.id));
            return fresh && !fresh.isBooked;
          });
        });
      } else {
        setErrorMsg(data.error || "Gagal memuat denah lantai.");
      }
    } catch {
      setErrorMsg("Gagal menghubungi server untuk ketersediaan meja.");
    } finally {
      setLoadingMap(false);
    }
  }, [posDate, startHour, endHour]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const activeFloor = useMemo(
    () => floors.find((f) => Number(f.id) === Number(activeFloorId)) || floors[0] || null,
    [floors, activeFloorId]
  );

  const floorDesks = useMemo(() => activeFloor?.desks || [], [activeFloor]);
  const gridCols = Number(activeFloor?.grid_cols) || 10;
  const gridRows = Number(activeFloor?.grid_rows) || 8;

  const occupiedMap = useMemo(() => {
    const map = new Map();
    for (const d of floorDesks) {
      const w = Number(d.width_cells) || 1;
      const h = Number(d.height_cells) || 1;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          map.set(`${Number(d.pos_x) + dx},${Number(d.pos_y) + dy}`, d);
        }
      }
    }
    return map;
  }, [floorDesks]);

  const toggleDesk = (desk, floor) => {
    const cat = String(desk.space_category || "").toUpperCase();
    if (NON_BOOKABLE.has(cat) || desk.isBooked) return;
    setErrorMsg("");
    setReceipt(null);
    setSelectedDesks((prev) => {
      const exists = prev.some((s) => Number(s.id) === Number(desk.id));
      if (exists) return prev.filter((s) => Number(s.id) !== Number(desk.id));
      if (prev.length >= 8) {
        setErrorMsg("Maksimal 8 meja/kursi per transaksi.");
        return prev;
      }
      return [...prev, { ...desk, floorName: floor?.name || "Lantai 1" }];
    });
  };

  const selectedDeskPrices = useMemo(
    () => selectedDesks.map((d) => Number(d.hourly_price || 5000) * effectiveDuration),
    [selectedDesks, effectiveDuration]
  );

  const subtotal = useMemo(
    () => selectedDeskPrices.reduce((sum, p) => sum + p, 0),
    [selectedDeskPrices]
  );

  const selectedPmObj =
    selectedPayment === "Tunai"
      ? null
      : paymentMethods.find((m) => m.name === selectedPayment) || null;
  const channelFee = selectedPayment === "Tunai" ? 0 : Number(selectedPmObj?.fee || 0);
  const totalPayable = Math.max(0, subtotal + channelFee);
  const cashNum = Number(String(cashReceived).replace(/\D/g, "")) || 0;
  const changeAmount = selectedPayment === "Tunai" ? Math.max(0, cashNum - totalPayable) : 0;

  const handleRefreshReceiptStatus = async () => {
    if (!receipt?.bookingCode || isCheckingStatus) return;
    setIsCheckingStatus(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(receipt.bookingCode)}/status`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && data.success && data.status) {
        setReceipt((prev) => (prev ? { ...prev, status: data.status || prev.status } : prev));
        loadAvailability();
      }
    } catch (err) {
      console.error("Failed checking POS status:", err);
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleCheckout = async () => {
    if (!activeFloor || selectedDesks.length === 0 || isSubmitting) return;
    if (posDate === todayStr && startHourNum <= currentHour) {
      setErrorMsg("Jam mulai sudah lewat. Silakan pilih jam berikutnya.");
      return;
    }
    if (selectedPayment === "Tunai" && cashReceived !== "" && cashNum < totalPayable) {
      setErrorMsg("Uang tunai yang diterima kurang dari total tagihan.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    try {
      const primaryFloorId = selectedDesks[0]?.room_id || activeFloor.id;
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingDate: posDate,
          startHour,
          endHour,
          floorId: Number(primaryFloorId),
          deskIds: selectedDesks.map((d) => Number(d.id)),
          paymentMethodId: selectedPmObj?.id || null,
          paymentMethodCode: selectedPmObj?.code || null,
          paymentMethod: selectedPayment,
          isWalkIn: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal memproses transaksi POS.");
        loadAvailability();
      } else {
        const floorNames = Array.from(
          new Set(selectedDesks.map((d) => d.floorName).filter(Boolean))
        ).join(", ");
        setReceipt({
          bookingCode: data.booking?.booking_code,
          status: data.booking?.status || "PAID",
          checkoutUrl: data.payment?.checkout_url || data.booking?.checkout_url || null,
          qrDataUri: data.payment?.qr_data_uri || data.booking?.qr_data_uri || null,
          qrCodeUrl: data.payment?.qr_code_url || data.booking?.qr_code_url || null,
          qrString: data.payment?.qr_string || data.booking?.qr_string || null,
          vaNumber: data.payment?.va_number || data.booking?.va_number || null,
          bankCode: data.payment?.bank_code || data.booking?.bank_code || null,
          paymentType: data.payment?.payment_type || data.booking?.payment_type || null,
          reference: data.payment?.reference || data.booking?.gateway_reference || null,
          floorName: floorNames || activeFloor.name,
          bookingDate: posDate,
          timeRange: `${startHour} – ${endHour} WIB (${effectiveDuration} jam)`,
          desks: selectedDesks.map((d) => `${d.desk_number || `${d.row_label}${d.seat_number}`} (${d.floorName})`),
          paymentMethod: selectedPayment,
          totalAmount: Number(data.booking?.total_amount ?? totalPayable),
          cashReceived: selectedPayment === "Tunai" && cashNum > 0 ? cashNum : null,
          changeAmount: selectedPayment === "Tunai" && cashNum >= totalPayable ? cashNum - totalPayable : 0,
        });
        setSelectedDesks([]);
        setCashReceived("");
        if (onBookingComplete) onBookingComplete();
        loadAvailability();
      }
    } catch {
      setErrorMsg("Koneksi terputus saat memproses transaksi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Filter Waktu Coworking */}
      <div className="rounded-2xl bg-white p-5 border border-dashed border-neutral-300 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C2410C]">
              Point of Sale (Walk-In)
            </p>
            <h2 className="font-['Playfair_Display',Georgia,serif] text-xl font-bold text-[#0B0B0C]">Kasir POS Reservasi Ruang (Walk-In)</h2>
            <p className="text-[11px] text-neutral-500">
              Pilih tanggal, jam sewa, dan lantai, lalu pilih meja yang tersedia dan selesaikan pembayaran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <CustomDatePicker
                value={posDate}
                minDate={todayStr}
                onChange={setPosDate}
                ariaLabel="Tanggal POS"
              />
            </div>
            <div className="w-36">
              <CustomOptionSelect
                value={startHour}
                onChange={setStartHour}
                ariaLabel="Jam Mulai POS"
                options={availableHours.map((h) => ({
                  value: h.value,
                  label: h.label,
                  disabled: h.disabled,
                  disabledLabel: "Lewat",
                }))}
              />
            </div>
            <div className="w-44">
              <CustomOptionSelect
                value={effectiveDuration}
                onChange={(val) => setDurationHours(Number(val))}
                ariaLabel="Durasi POS"
                options={Array.from({ length: Math.min(6, maxDuration) }, (_, idx) => idx + 1).map((dur) => ({
                  value: dur,
                  label: `${dur} Jam (s/d ${String(Math.min(24, startHourNum + dur)).padStart(2, "0")}:00)`,
                }))}
              />
            </div>
            <button
              type="button"
              onClick={loadAvailability}
              disabled={loadingMap}
              className="px-3 py-1.5 rounded-xl border border-neutral-300 bg-[#FAFAFA] hover:bg-neutral-100 text-xs font-semibold text-[#0B0B0C] transition cursor-pointer"
            >
              {loadingMap ? "Memuat..." : "Segarkan Denah"}
            </button>
            <button
              type="button"
              disabled={exportingShift}
              onClick={async () => {
                setExportingShift(true);
                try {
                  await exportShiftClosingExcel({ date: posDate });
                } catch (err) {
                  setErrorMsg(err?.message || "Gagal mengekspor laporan shift.");
                } finally {
                  setExportingShift(false);
                }
              }}
              className="px-3.5 py-1.5 rounded-xl border border-[#0B0B0C] bg-[#0B0B0C] hover:bg-[#DF4A26] hover:border-[#DF4A26] text-xs font-bold text-white disabled:opacity-50 transition cursor-pointer"
            >
              {exportingShift ? "Menyiapkan..." : "Tutup Shift (.xlsx)"}
            </button>
          </div>
        </div>

        {/* Floor Tabs */}
        {floors.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {floors.map((f) => {
              const isSelected = Number(f.id) === Number(activeFloor?.id);
              const bookableDesks = (f.desks || []).filter(
                (d) => !NON_BOOKABLE.has(String(d.space_category || "").toUpperCase())
              );
              const availableCount = bookableDesks.filter((d) => !d.isBooked).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFloorId(f.id)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer flex items-center gap-2 ${isSelected
                    ? "bg-[#0B0B0C] text-white border-[#0B0B0C] shadow-xs"
                    : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                    }`}
                >
                  <span>{f.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${isSelected ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-600"
                      }`}
                  >
                    {availableCount}/{bookableDesks.length} tersedia
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Split Grid: Floor Map (Left) + Cashier Checkout (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Denah Meja */}
        <div className="lg:col-span-7 rounded-2xl bg-white p-5 border border-dashed border-neutral-300 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100">
            <div>
              <h3 className="text-sm font-bold text-[#0B0B0C]">
                Denah {activeFloor?.name || "Lantai"} • {startHour}–{endHour} WIB
              </h3>
              <p className="text-[11px] text-neutral-500">
                Klik meja tersedia untuk memilih (bisa memilih meja lintas lantai).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-neutral-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                Individual Desk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
                Group Desk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DF4A26]" />
                Dipilih
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-neutral-300" />
                Terisi
              </span>
            </div>
          </div>

          {loadingMap ? (
            <div className="py-16 text-center text-xs text-neutral-400">
              Memuat ketersediaan meja...
            </div>
          ) : !activeFloor || (activeFloor.desks || []).length === 0 ? (
            <div className="py-16 text-center text-xs text-neutral-400">
              Belum ada meja pada lantai ini.
            </div>
          ) : (
            <div className="overflow-x-auto pb-2">
              <div
                className="grid gap-2 rounded-2xl border border-dashed border-neutral-300 bg-[#FAFAFA] p-4 min-w-[640px]"
                style={{
                  gridTemplateColumns: `repeat(${gridCols}, minmax(60px, 1fr))`,
                  gridTemplateRows: `repeat(${gridRows}, 72px)`,
                }}
              >
                {Array.from({ length: gridRows }).map((_, y) =>
                  Array.from({ length: gridCols }).map((__, x) => {
                    const occ = occupiedMap.get(`${x},${y}`);
                    if (occ && (Number(occ.pos_x) !== x || Number(occ.pos_y) !== y)) {
                      return null;
                    }
                    if (!occ) {
                      return (
                        <div
                          key={`${x}-${y}`}
                          style={{
                            gridColumn: `${x + 1} / span 1`,
                            gridRow: `${y + 1} / span 1`,
                          }}
                        />
                      );
                    }

                    if (isFacilityCategory(occ.space_category)) {
                      return (
                        <div
                          key={occ.id}
                          style={{
                            gridColumn: `${x + 1} / span ${Number(occ.width_cells) || 1}`,
                            gridRow: `${y + 1} / span ${Number(occ.height_cells) || 1}`,
                          }}
                          className="p-1 flex flex-col items-center justify-center text-center text-neutral-600 select-none"
                          title={occ.desk_number}
                        >
                          <DeskChairVisual category={occ.space_category} />
                          <span className="text-[10px] font-bold leading-tight mt-0.5">
                            {occ.desk_number}
                          </span>
                        </div>
                      );
                    }

                    const isSelected = selectedDesks.some((s) => Number(s.id) === Number(occ.id));
                    const isGroup = String(occ.space_category || "").toUpperCase() === "GROUP_DESK";
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        disabled={Boolean(occ.isBooked || occ.isPendingPayment || occ.isLocked)}
                        onClick={() => toggleDesk(occ, activeFloor)}
                        title={
                          occ.isPendingPayment
                            ? `${occ.desk_number} menunggu pembayaran (maks 5 menit)`
                            : occ.isLocked
                            ? `${occ.desk_number} sedang dikunci sementara (10 menit)`
                            : `${occ.desk_number} • ${isGroup ? "Group Desk" : "Individual Desk"} • ${formatRupiah(occ.hourly_price)}/jam`
                        }
                        style={{
                          gridColumn: `${x + 1} / span ${Number(occ.width_cells) || 1}`,
                          gridRow: `${y + 1} / span ${Number(occ.height_cells) || 1}`,
                        }}
                        className={`w-full h-full p-0.5 flex flex-col items-center justify-center text-center transition ${occ.isBooked || occ.isPendingPayment || occ.isLocked
                          ? "opacity-55 cursor-not-allowed"
                          : isSelected
                            ? "scale-[1.03] cursor-pointer"
                            : "hover:scale-[1.03] cursor-pointer"
                          }`}
                      >
                        <DeskChairVisual
                          category={occ.space_category}
                          label={occ.desk_number}
                          selected={isSelected}
                          booked={occ.isBooked}
                          locked={Boolean(occ.isPendingPayment || occ.isLocked)}
                          rotation={occ.rotation || 0}
                        />
                        <span
                          className={`text-[9px] font-semibold mt-0.5 ${occ.isBooked
                            ? "text-neutral-400"
                            : occ.isPendingPayment || occ.isLocked
                              ? "text-amber-700 font-bold"
                              : isSelected
                                ? "text-[#C2410C] font-bold"
                                : "text-neutral-600"
                            }`}
                        >
                          {occ.isBooked ? "Terisi" : occ.isPendingPayment ? "Menunggu Bayar" : occ.isLocked ? "Dikunci" : `${formatRupiah(occ.hourly_price)}/j`}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Ringkasan & Pembayaran */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white p-5 border border-dashed border-neutral-300 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h3 className="text-sm font-bold text-[#0B0B0C]">Ringkasan Kasir</h3>
              {selectedDesks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedDesks([])}
                  className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Kosongkan ({selectedDesks.length})
                </button>
              )}
            </div>

            {selectedDesks.length === 0 ? (
              <div className="py-6 text-center text-xs text-neutral-400 border border-dashed border-neutral-300 rounded-xl">
                Pilih minimal 1 meja pada denah di sebelah kiri.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {selectedDesks.map((d) => {
                  const unitTotal = Number(d.hourly_price || 5000) * effectiveDuration;
                  return (
                    <div
                      key={d.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFAFA] border border-dashed border-neutral-300 text-xs"
                    >
                      <div>
                        <span className="font-bold text-[#0B0B0C]">
                          {d.desk_number || `${d.row_label}${d.seat_number}`}
                        </span>
                        <span className="text-[11px] text-neutral-500 ml-1.5">
                          ({d.floorName}) • {effectiveDuration} jam
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold tabular-nums text-[#0B0B0C]">
                          {formatRupiah(unitTotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleDesk(d, { name: d.floorName })}
                          className="text-neutral-400 hover:text-rose-600 text-xs font-bold cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Metode Pembayaran */}
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700 mb-1.5">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPayment("Tunai")}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${selectedPayment === "Tunai"
                    ? "bg-[#0B0B0C] text-white border-[#0B0B0C]"
                    : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                    }`}
                >
                  Tunai (Cash)
                </button>
                {paymentMethods.map((pm) => {
                  const pmLabel = String(pm.name || "").replace(/\s*\bsimulator\b\s*/gi, " ").trim() || pm.name;
                  return (
                    <button
                      key={pm.id || pm.name}
                      type="button"
                      onClick={() => setSelectedPayment(pmLabel)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold truncate transition cursor-pointer ${selectedPayment === pmLabel || selectedPayment === pm.name
                        ? "bg-[#0B0B0C] text-white border-[#0B0B0C]"
                        : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                        }`}
                    >
                      {pmLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedPayment === "Tunai" && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    Uang Diterima
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder={String(totalPayable || 0)}
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs tabular-nums bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    Kembalian
                  </label>
                  <div className="px-3 py-2 rounded-xl border border-neutral-200 bg-[#FAFAFA] text-xs font-bold tabular-nums text-emerald-700">
                    {formatRupiah(changeAmount)}
                  </div>
                </div>
              </div>
            )}

            {/* Total Breakdown */}
            <div className="pt-3 border-t border-neutral-100 space-y-1.5 text-xs">
              <div className="flex justify-between text-neutral-500">
                <span>Subtotal ({selectedDesks.length} meja × {effectiveDuration} jam)</span>
                <span className="tabular-nums font-semibold">{formatRupiah(subtotal)}</span>
              </div>
              {channelFee > 0 && (
                <div className="flex justify-between text-neutral-500">
                  <span>Biaya Layanan Pembayaran</span>
                  <span className="tabular-nums font-semibold">{formatRupiah(channelFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black text-[#0B0B0C] pt-1">
                <span>Total Bayar</span>
                <span className="tabular-nums text-[#C2410C]">{formatRupiah(totalPayable)}</span>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleCheckout}
              disabled={selectedDesks.length === 0 || isSubmitting}
              className="w-full py-3 rounded-xl bg-[#0B0B0C] hover:bg-[#DF4A26] text-white font-bold text-xs shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? "Memproses..." : "Proses Pembayaran & Buat Reservasi"}
            </button>
          </div>

          {/* Struk / Receipt */}
          {receipt && (
            <div className="rounded-2xl bg-white p-5 border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
                    KODE RESERVASI
                  </span>
                  <span className="text-lg font-black tabular-nums text-[#0B0B0C]">
                    {receipt.bookingCode}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${receipt.status === "PAID"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}
                >
                  {receipt.status === "PAID" ? "LUNAS" : receipt.status}
                </span>
              </div>

              <div className="text-xs space-y-1 text-neutral-600 border-t border-neutral-100 pt-2.5">
                <div className="flex justify-between">
                  <span>Lantai</span>
                  <span className="font-semibold text-[#0B0B0C]">{receipt.floorName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tanggal &amp; Jam</span>
                  <span className="font-semibold text-[#0B0B0C] tabular-nums">
                    {receipt.bookingDate} • {receipt.timeRange}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Meja / Kursi</span>
                  <span className="font-semibold text-[#0B0B0C] text-right">{receipt.desks.join(", ")}</span>
                </div>
                <div className="flex justify-between">
                  <span>Metode</span>
                  <span className="font-semibold text-[#0B0B0C]">{receipt.paymentMethod}</span>
                </div>
                <div className="flex justify-between font-bold text-[#0B0B0C] pt-1">
                  <span>Total</span>
                  <span className="tabular-nums text-[#C2410C]">{formatRupiah(receipt.totalAmount)}</span>
                </div>
                {receipt.changeAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Kembalian</span>
                    <span className="tabular-nums">{formatRupiah(receipt.changeAmount)}</span>
                  </div>
                )}
              </div>

              {(receipt.qrDataUri || receipt.qrCodeUrl) && receipt.status !== "PAID" && (
                <div className="pt-2 text-center space-y-2">
                  <img
                    src={receipt.qrDataUri || receipt.qrCodeUrl}
                    alt="QR Pembayaran"
                    className="w-40 h-40 mx-auto rounded-xl border border-neutral-300 p-1 bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleRefreshReceiptStatus}
                    disabled={isCheckingStatus}
                    className="px-3.5 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-xs font-bold text-[#0B0B0C] transition cursor-pointer"
                  >
                    {isCheckingStatus ? "Memeriksa..." : "Cek Status Pembayaran"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
