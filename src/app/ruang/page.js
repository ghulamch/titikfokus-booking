"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { DeskChairVisual, isFacilityCategory } from "@/components/DeskChairVisual";
import { EditorialHeader } from "@/components/EditorialHeader";
import { UserAccountMenu } from "@/components/UserAccountMenu";
import { CustomDatePicker, CustomOptionSelect } from "@/components/BookingPickers";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

function getLocalDateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const START_HOURS = Array.from({ length: 16 }, (_, idx) => `${String(8 + idx).padStart(2, "0")}:00`);
const END_HOURS = Array.from({ length: 16 }, (_, idx) => `${String(9 + idx).padStart(2, "0")}:00`);

const CATEGORY_META = {
  INDIVIDUAL_DESK: {
    label: "Individual Desk",
    short: "IND",
    badge: "bg-sky-50 border-sky-300 text-sky-900",
    dot: "bg-sky-500",
  },
  GROUP_DESK: {
    label: "Group Desk (Meja Bersama)",
    short: "GRP",
    badge: "bg-amber-50 border-amber-300 text-amber-900",
    dot: "bg-amber-500",
  },
};

export default function UserBookingDashboardPage() {
  const router = useRouter();
  const { localePath } = useLang();
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [venue, setVenue] = useState(null);
  const [floors, setFloors] = useState([]);
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [bookingDate, setBookingDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [todayStr, setTodayStr] = useState("");
  const [currentHourNow, setCurrentHourNow] = useState(null);
  const [startHour, setStartHour] = useState("09:00");
  const [endHour, setEndHour] = useState("11:00");

  const [selectedDeskIds, setSelectedDeskIds] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPmId, setSelectedPmId] = useState(null);
  const [userPoints, setUserPoints] = useState(0);
  const [usePoints, setUsePoints] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lockSessionId, setLockSessionId] = useState("");
  const [lockingDeskId, setLockingDeskId] = useState(null);
  const [lockExpiresAt, setLockExpiresAt] = useState(null);
  const [lockRemainingSec, setLockRemainingSec] = useState(0);

  useEffect(() => {
    const today = getLocalDateStr(0);
    const nowHour = new Date().getHours();
    setTodayStr(today);
    setCurrentHourNow(nowHour);

    if (nowHour >= 23) {
      const tomorrow = getLocalDateStr(1);
      setMinDate(tomorrow);
      setBookingDate(tomorrow);
      setStartHour("09:00");
      setEndHour("11:00");
    } else {
      setMinDate(today);
      setBookingDate(today);
      const nextH = Math.max(8, nowHour + 1);
      setStartHour(`${String(nextH).padStart(2, "0")}:00`);
      setEndHour(`${String(Math.min(24, nextH + 1)).padStart(2, "0")}:00`);
    }

    if (typeof window !== "undefined") {
      let sid = sessionStorage.getItem("selasar_lock_sid");
      if (!sid) {
        sid = `sid-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        sessionStorage.setItem("selasar_lock_sid", sid);
      }
      setLockSessionId(sid);

      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (!raw) {
        router.replace(localePath("/login?next=/ruang"));
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        setCurrentUser(parsed);
        setUserPoints(Number(parsed?.pointsBalance || 0));
      } catch {
        localStorage.removeItem("cinepolos_user");
        localStorage.removeItem("mtixx_user");
        router.replace(localePath("/login?next=/ruang"));
        return;
      }
      fetch("/api/auth/profile", { cache: "no-store" })
        .then(async (res) => {
          if (res.status === 401) {
            localStorage.removeItem("cinepolos_user");
            localStorage.removeItem("mtixx_user");
            router.replace(localePath("/login?next=/ruang"));
            return;
          }
          const prof = await res.json().catch(() => null);
          if (prof?.success && prof?.profile) {
            setUserPoints(Number(prof.profile.points_balance || 0));
          }
        })
        .catch(() => {});
    }

    fetch("/api/payment-methods", { cache: "no-store" })
      .then((r) => r.json())
      .then((pmRes) => {
        if (pmRes.success) {
          const list = pmRes.paymentMethods || pmRes.methods || [];
          const active = list.filter((m) => m.is_active !== false);
          setPaymentMethods(active);
          if (active.length > 0) setSelectedPmId(active[0].id);
        }
      })
      .catch(() => {});
  }, [localePath, router]);

  const loadAvailability = useCallback(
    async ({ silent = false } = {}) => {
      if (!bookingDate || !startHour || !endHour || startHour >= endHour) return;
      if (!silent) {
        setLoading(true);
        setErrorMsg("");
      }
      const sid =
        lockSessionId ||
        (typeof window !== "undefined" ? sessionStorage.getItem("selasar_lock_sid") || "" : "");
      try {
        const res = await fetch(
          `/api/availability?date=${encodeURIComponent(bookingDate)}&startHour=${encodeURIComponent(startHour)}&endHour=${encodeURIComponent(endHour)}&sessionId=${encodeURIComponent(sid)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (data.success) {
          setVenue(data.venue || null);
          const list = data.floors || [];
          setFloors(list);
          setSelectedFloorId((prev) =>
            list.some((f) => Number(f.id) === Number(prev)) ? prev : list[0]?.id || null
          );

          const allList = list.flatMap((f) => f.desks || []);
          const myLockedDesks = allList.filter((d) => d.isLockedByMe && !d.isBooked && !d.isPendingPayment);
          const availSet = new Set(
            allList.filter((d) => !d.isBooked && !d.isPendingPayment && !d.isLocked).map((d) => Number(d.id))
          );

          if (myLockedDesks.length > 0) {
            const serverLockedIds = myLockedDesks.map((d) => Number(d.id));
            setSelectedDeskIds(serverLockedIds);
            const minExp = Math.min(
              ...myLockedDesks
                .map((d) => (d.lockExpiresAt ? new Date(d.lockExpiresAt).getTime() : Infinity))
                .filter(Number.isFinite)
            );
            if (Number.isFinite(minExp)) {
              setLockExpiresAt(new Date(minExp).toISOString());
              setLockRemainingSec(Math.max(0, Math.floor((minExp - Date.now()) / 1000)));
            }
          } else {
            setSelectedDeskIds((prev) => prev.filter((id) => availSet.has(Number(id))));
          }
        }
      } catch {
        if (!silent) setErrorMsg("Gagal memuat ketersediaan meja.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [bookingDate, startHour, endHour, lockSessionId]
  );

  useEffect(() => {
    if (!bookingDate || !startHour || !endHour || startHour >= endHour) return;
    loadAvailability({ silent: false });
    const intervalId = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        loadAvailability({ silent: true });
      }
    }, 5000);
    return () => clearInterval(intervalId);
  }, [bookingDate, startHour, endHour, loadAvailability]);

  useEffect(() => {
    if (!lockExpiresAt || selectedDeskIds.length === 0) return;
    const timer = setInterval(() => {
      const rem = Math.max(0, Math.floor((new Date(lockExpiresAt).getTime() - Date.now()) / 1000));
      setLockRemainingSec(rem);
      if (rem === 0) {
        setSelectedDeskIds([]);
        setLockExpiresAt(null);
        loadAvailability({ silent: true });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lockExpiresAt, selectedDeskIds.length, loadAvailability]);

  const releaseAllLocks = useCallback(() => {
    const sid =
      lockSessionId ||
      (typeof window !== "undefined" ? sessionStorage.getItem("selasar_lock_sid") || "" : "");
    if (!sid) return;
    setSelectedDeskIds([]);
    setLockExpiresAt(null);
    setLockRemainingSec(0);
    fetch("/api/availability/lock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UNLOCK_ALL", sessionId: sid }),
    }).catch(() => {});
  }, [lockSessionId]);

  const isTodaySelected = Boolean(todayStr && bookingDate === todayStr && currentHourNow !== null);

  const isStartHourPast = (h) => {
    if (!isTodaySelected) return false;
    return Number(h.split(":")[0]) <= currentHourNow;
  };

  const handleDateChange = (val) => {
    if (val !== bookingDate) releaseAllLocks();
    setBookingDate(val);
    if (val === todayStr && currentHourNow !== null) {
      const curStart = Number(startHour.split(":")[0]);
      if (curStart <= currentHourNow) {
        const nextH = Math.min(23, Math.max(8, currentHourNow + 1));
        setStartHour(`${String(nextH).padStart(2, "0")}:00`);
        setEndHour(`${String(Math.min(24, nextH + 1)).padStart(2, "0")}:00`);
      }
    }
  };

  const handleStartHourChange = (val) => {
    if (val !== startHour) releaseAllLocks();
    setStartHour(val);
    const sh = Number(val.split(":")[0]);
    const eh = Number(endHour.split(":")[0]);
    if (eh <= sh) {
      setEndHour(`${String(Math.min(24, sh + 1)).padStart(2, "0")}:00`);
    }
  };

  const handleEndHourChange = (val) => {
    if (val !== endHour) releaseAllLocks();
    setEndHour(val);
  };

  const validEndHours = useMemo(() => {
    const sh = Number(startHour.split(":")[0]);
    return END_HOURS.filter((h) => Number(h.split(":")[0]) > sh);
  }, [startHour]);

  const durationHours = useMemo(() => {
    const sh = Number(startHour.split(":")[0]);
    const eh = Number(endHour.split(":")[0]);
    return Math.max(1, eh - sh);
  }, [startHour, endHour]);

  const currentFloor = useMemo(
    () => floors.find((f) => Number(f.id) === Number(selectedFloorId)) || floors[0] || null,
    [floors, selectedFloorId]
  );

  const floorDesks = useMemo(() => currentFloor?.desks || [], [currentFloor]);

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

  const toggleDesk = async (desk) => {
    if (desk.isBooked || desk.isPendingPayment || desk.isLocked || lockingDeskId === desk.id) return;
    if (!currentUser) {
      router.push(localePath("/login?next=/ruang"));
      return;
    }

    const exists = selectedDeskIds.includes(desk.id);
    if (!exists && selectedDeskIds.length >= 8) {
      setErrorMsg("Maksimal 8 meja/kursi per transaksi.");
      return;
    }

    const sid =
      lockSessionId ||
      (typeof window !== "undefined" ? sessionStorage.getItem("selasar_lock_sid") || "default-sid" : "default-sid");
    setErrorMsg("");
    setLockingDeskId(desk.id);

    try {
      const res = await fetch("/api/availability/lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: exists ? "UNLOCK" : "LOCK",
          deskId: desk.id,
          date: bookingDate,
          startHour,
          endHour,
          sessionId: sid,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json?.error || "Kursi sedang dikunci sementara oleh pengguna lain.");
        await loadAvailability({ silent: true });
        return;
      }

      if (exists) {
        setSelectedDeskIds((prev) => {
          const next = prev.filter((id) => id !== desk.id);
          if (next.length === 0) {
            setLockExpiresAt(null);
            setLockRemainingSec(0);
          }
          return next;
        });
      } else {
        setSelectedDeskIds((prev) => (prev.includes(desk.id) ? prev : [...prev, desk.id]));
        if (json.expiresAt) {
          setLockExpiresAt(json.expiresAt);
          setLockRemainingSec(600);
        }
      }
    } catch {
      setErrorMsg("Gagal mengunci kursi sementara. Periksa koneksi Anda.");
    } finally {
      setLockingDeskId(null);
    }
  };

  const allDesks = useMemo(
    () =>
      floors.flatMap((fl) =>
        (fl.desks || []).map((d) => ({
          ...d,
          floorId: fl.id,
          floorName: fl.name,
        }))
      ),
    [floors]
  );

  const selectedDesks = useMemo(
    () => allDesks.filter((d) => selectedDeskIds.includes(Number(d.id))),
    [allDesks, selectedDeskIds]
  );

  const selectedFloorsLabel = useMemo(() => {
    const names = [...new Set(selectedDesks.map((d) => d.floorName).filter(Boolean))];
    return names.length > 0 ? names.join(", ") : (currentFloor?.name || "-");
  }, [selectedDesks, currentFloor]);

  const selectedPm = useMemo(
    () => paymentMethods.find((m) => Number(m.id) === Number(selectedPmId)) || null,
    [paymentMethods, selectedPmId]
  );

  const subtotal = useMemo(
    () => selectedDesks.reduce((acc, d) => acc + Number(d.hourly_price || 25000) * durationHours, 0),
    [selectedDesks, durationHours]
  );
  const rawChannelFee = Number(selectedPm?.fee || 0);
  const isFullPoints = Boolean(usePoints && userPoints > 0 && subtotal > 0 && userPoints >= subtotal);
  const pointsUsed = usePoints && userPoints > 0 && subtotal > 0
    ? (isFullPoints ? subtotal : Math.min(userPoints, subtotal + rawChannelFee))
    : 0;
  const channelFee = isFullPoints ? 0 : rawChannelFee;
  const totalAmount = isFullPoints ? 0 : Math.max(0, subtotal + channelFee - pointsUsed);
  const estimatedPointsEarned = isFullPoints ? 0 : Math.floor(totalAmount * 0.1);

  const handleConfirmBooking = async () => {
    if (!currentUser) {
      router.push(localePath("/login?next=/ruang"));
      return;
    }
    if (!currentFloor || selectedDesks.length === 0) {
      setErrorMsg("Silakan pilih minimal 1 meja/kursi pada denah lantai.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingMode: "HOURLY",
          bookingDate,
          startHour,
          endHour,
          floorId: currentFloor.id,
          deskIds: selectedDesks.map((d) => d.id),
          sessionId:
            lockSessionId ||
            (typeof window !== "undefined" ? sessionStorage.getItem("selasar_lock_sid") || "" : ""),
          paymentMethodId: isFullPoints ? null : (selectedPm?.id || null),
          usePoints: Boolean(usePoints && pointsUsed > 0),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Gagal membuat booking.");
        return;
      }

      const code = encodeURIComponent(data.booking.booking_code);
      if (data.booking.status === "PENDING") {
        router.push(localePath(`/pembayaran/${code}`));
      } else {
        router.push(localePath(`/pesanan/${code}`));
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  };

  const venueTitle = String(venue?.name || `${brandDisplay} Hub SCBD`).replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );
  const gridCols = Number(currentFloor?.grid_cols) || 10;
  const gridRows = Number(currentFloor?.grid_rows) || 8;

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <EditorialHeader activeNav="ruang" showHorizon />

      <main className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#C2410C]">
              {venueTitle} · Booking Per Jam
            </p>
            <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111]">
              Pilih Tanggal, Jam &amp; Kursi
            </h1>
            <p className="text-sm text-neutral-600">
              Tentukan tanggal dan rentang jam sewa, lalu pilih kursi atau meja yang tersedia pada denah lantai.
            </p>
          </div>

          {currentUser && (
            <div className="rounded-lg border border-dashed border-neutral-300 bg-[#FAFAFA] px-4 py-2.5 text-xs">
              <span className="text-neutral-600">Booking atas nama: </span>
              <strong className="text-[#111111]">{currentUser.fullName}</strong>
              <span className="text-neutral-400"> · </span>
              <span className="text-neutral-600">{currentUser.email}</span>
            </div>
          )}
        </div>

        {/* Step 1: Date & Hour Range Picker + Floor Tabs */}
        <section className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                1. Tanggal Booking
              </label>
              <CustomDatePicker
                value={bookingDate}
                minDate={minDate}
                onChange={handleDateChange}
                ariaLabel="1. Tanggal Booking"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                2. Jam Mulai
              </label>
              <CustomOptionSelect
                value={startHour}
                onChange={handleStartHourChange}
                ariaLabel="2. Jam Mulai"
                options={START_HOURS.map((h) => ({
                  value: h,
                  label: `${h} WIB`,
                  disabled: isStartHourPast(h),
                  disabledLabel: "Lewat",
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                3. Jam Selesai ({durationHours} Jam)
              </label>
              <CustomOptionSelect
                value={endHour}
                onChange={handleEndHourChange}
                ariaLabel="3. Jam Selesai"
                options={validEndHours.map((h) => {
                  const sH = Number(startHour.split(":")[0] || 8);
                  const eH = Number(h.split(":")[0] || 9);
                  const diff = Math.max(1, eH - sH);
                  return {
                    value: h,
                    label: `${h} WIB`,
                    hint: `${diff} jam`,
                  };
                })}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                4. Filter Kategori
              </label>
              <CustomOptionSelect
                value={categoryFilter}
                onChange={setCategoryFilter}
                ariaLabel="4. Filter Kategori"
                options={[
                  { value: "ALL", label: "Semua Kategori" },
                  { value: "INDIVIDUAL_DESK", label: "Individual Desk" },
                  { value: "GROUP_DESK", label: "Group Desk" },
                ]}
              />
            </div>
          </div>

          {/* Floor Tabs */}
          {floors.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-200">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 mr-2">
                Pilih Lantai:
              </span>
              {floors.map((fl) => {
                const availCount = (fl.desks || []).filter((d) => !d.isBooked && !d.isPendingPayment && !d.isLocked && !isFacilityCategory(d.space_category)).length;
                const pickedCount = (fl.desks || []).filter((d) => selectedDeskIds.includes(Number(d.id))).length;
                const active = Number(fl.id) === Number(currentFloor?.id);
                return (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => {
                      setSelectedFloorId(fl.id);
                    }}
                    className={`min-h-[40px] rounded px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                      active
                        ? "bg-[#0B0B0C] text-white"
                        : "border border-neutral-300 bg-white text-neutral-700 hover:border-[#111111]"
                    }`}
                  >
                    {fl.name} ({availCount} tersedia){pickedCount > 0 ? ` · ${pickedCount} dipilih` : ""}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Main Grid: Floor Layout + Checkout Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          {/* Floor Map */}
          <section className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111111]">
                  Denah {currentFloor?.name || "Lantai"} · {startHour} - {endHour} WIB
                </h2>
                <p className="text-xs text-neutral-600">
                  Klik kursi atau meja yang tersedia untuk memilih. Warna menandakan kategori tempat.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-neutral-600">
                {Object.entries(CATEGORY_META)
                  .filter(([k]) =>
                    floorDesks.some((d) => String(d.space_category || "INDIVIDUAL_DESK").toUpperCase() === k)
                  )
                  .map(([k, meta]) => (
                    <span key={k} className="inline-flex items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                      {meta.label}
                    </span>
                  ))}
                {floorDesks.length > 0 && (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      Menunggu Bayar / Dikunci
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
                      Terisi
                    </span>
                  </>
                )}
              </div>
            </div>

            {loading ? (
              <div className="h-80 rounded-xl bg-neutral-100 animate-pulse" />
            ) : floorDesks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 bg-[#FAFAFA] p-12 text-center space-y-2">
                <p className="text-sm font-bold text-[#111111]">Denah lantai ini belum memiliki meja</p>
                <p className="text-xs text-neutral-600">
                  Admin dapat menggambar layout meja pada menu <strong>Admin &gt; Denah Lantai</strong>.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto pb-2">
                <div
                  className="grid gap-2 rounded-xl border border-neutral-200 bg-[#FAFAFA] p-4 min-w-[640px]"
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

                      const meta = CATEGORY_META[occ.space_category] || CATEGORY_META.INDIVIDUAL_DESK;
                      const isSelected = selectedDeskIds.includes(occ.id);
                      const isHeld = Boolean(occ.isPendingPayment || occ.isLocked);
                      const isUnavailable = Boolean(occ.isBooked || isHeld);
                      const dimmed =
                        categoryFilter !== "ALL" && occ.space_category !== categoryFilter;

                      return (
                        <button
                          key={occ.id}
                          type="button"
                          disabled={isUnavailable || lockingDeskId === occ.id}
                          onClick={() => toggleDesk(occ)}
                          style={{
                            gridColumn: `${x + 1} / span ${Number(occ.width_cells) || 1}`,
                            gridRow: `${y + 1} / span ${Number(occ.height_cells) || 1}`,
                          }}
                          className={`w-full h-full p-0.5 flex flex-col items-center justify-center text-center transition ${
                            isUnavailable
                              ? "opacity-65 cursor-not-allowed"
                              : isSelected
                                ? "scale-[1.03] cursor-pointer"
                                : "hover:scale-[1.03] cursor-pointer"
                          } ${dimmed ? "opacity-30" : ""}`}
                          title={
                            occ.isPendingPayment
                              ? `${occ.desk_number} menunggu pembayaran (otomatis terbuka dalam <= 5 menit jika belum dibayar)`
                              : occ.isLocked
                              ? `${occ.desk_number} sedang dikunci sementara (10 menit) oleh pengguna lain`
                              : `${occ.desk_number} · ${meta.label} (${occ.width_cells || 1}x${occ.height_cells || 1}) · ${formatRupiah(occ.hourly_price)}/jam`
                          }
                        >
                          <DeskChairVisual
                            category={occ.space_category}
                            label={occ.desk_number}
                            selected={isSelected}
                            booked={occ.isBooked}
                            locked={isHeld}
                            rotation={occ.rotation || 0}
                          />
                          <span
                            className={`text-[9px] font-semibold mt-0.5 leading-tight ${
                              occ.isBooked
                                ? "text-neutral-400"
                                : occ.isPendingPayment
                                  ? "text-amber-700 font-bold"
                                  : occ.isLocked
                                    ? "text-amber-700 font-bold"
                                    : isSelected
                                      ? "text-[#C2410C] font-bold"
                                      : "text-neutral-600"
                            }`}
                          >
                            {occ.isBooked
                              ? "Terisi"
                              : occ.isPendingPayment
                                ? "Menunggu Bayar"
                                : occ.isLocked
                                  ? "Dikunci"
                                  : `${formatRupiah(occ.hourly_price)}/j`}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Checkout Summary Panel */}
          <aside className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 sm:p-6 space-y-5 sticky top-24">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#111111]">Ringkasan Booking</h2>
              {selectedDeskIds.length > 0 && lockRemainingSec > 0 && (
                <span className="rounded border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 tabular-nums">
                  Hold {String(Math.floor(lockRemainingSec / 60)).padStart(2, "0")}:
                  {String(lockRemainingSec % 60).padStart(2, "0")}
                </span>
              )}
            </div>

            <div className="rounded-lg bg-[#060608] text-white p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400">Lantai</span>
                <span className="font-bold text-white text-right">{selectedFloorsLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Tanggal</span>
                <span className="font-bold text-white tabular-nums">{bookingDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Jam Sewa</span>
                <span className="font-bold text-white tabular-nums">
                  {startHour} - {endHour} WIB ({durationHours} jam)
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-1 border-t border-white/15">
                <span className="text-neutral-400 shrink-0">Kursi Dipilih</span>
                <span className="font-bold text-[#F59E0B] text-right">
                  {selectedDesks.length > 0
                    ? selectedDesks.map((d) => `${d.desk_number} (${d.floorName})`).join(", ")
                    : "Belum dipilih"}
                </span>
              </div>
            </div>

            {selectedDesks.length > 0 && (
              <div className="space-y-1.5 text-xs border-t border-neutral-200 pt-3">
                {selectedDesks.map((d) => {
                  const meta = CATEGORY_META[d.space_category] || CATEGORY_META.INDIVIDUAL_DESK;
                  return (
                    <div key={d.id} className="flex justify-between text-neutral-700">
                      <span>
                        <strong>{d.desk_number}</strong> · {d.floorName} ({meta.label} x {durationHours}j)
                      </span>
                      <span className="font-bold tabular-nums">
                        {formatRupiah(Number(d.hourly_price) * durationHours)}
                      </span>
                    </div>
                  );
                })}
                {channelFee > 0 && (
                  <div className="flex justify-between text-neutral-600">
                    <span>Biaya Layanan Pembayaran</span>
                    <span className="tabular-nums">{formatRupiah(channelFee)}</span>
                  </div>
                )}
                {pointsUsed > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Potongan Poin Saya</span>
                    <span className="tabular-nums">-{formatRupiah(pointsUsed)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Tukar Poin Saya */}
            <div className="rounded-lg border border-dashed border-neutral-300 bg-[#FAFAFA] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#111111]">Pakai Poin Saya</p>
                  <p className="text-[11px] text-neutral-600">
                    Saldo tersedia:{" "}
                    <strong className="text-[#C2410C] tabular-nums">{formatRupiah(userPoints)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={userPoints <= 0 || selectedDesks.length === 0}
                  onClick={() => setUsePoints((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    usePoints && userPoints > 0 ? "bg-[#0B0B0C]" : "bg-neutral-300"
                  }`}
                  aria-label="Gunakan Poin Saya"
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                      usePoints && userPoints > 0 ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
              {usePoints && pointsUsed > 0 && (
                <p className="text-[11px] font-semibold text-emerald-800">
                  {isFullPoints
                    ? `Total sewa dibayar penuh dengan ${formatRupiah(pointsUsed)} Poin.`
                    : `Memotong ${formatRupiah(pointsUsed)}, sisa ${formatRupiah(totalAmount)} dibayar metode lain.`}
                </p>
              )}
            </div>

            {!isFullPoints && (
              <div className="space-y-2 border-t border-neutral-200 pt-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#111111]">
                  {pointsUsed > 0 ? "Metode Pembayaran Sisa" : "Metode Pembayaran"}
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {paymentMethods.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSelectedPmId(pm.id)}
                      className={`min-h-[42px] rounded border px-3.5 py-2 text-left text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        Number(selectedPmId) === Number(pm.id)
                          ? "border-[#0B0B0C] bg-[#0B0B0C] text-white"
                          : "border-neutral-300 bg-white text-neutral-800 hover:border-[#111111]"
                      }`}
                    >
                      <span>{String(pm.name || "").replace(/\s*\bsimulator\b\s*/gi, " ").trim() || pm.name}</span>
                      <span className={Number(selectedPmId) === Number(pm.id) ? "text-[#F6B93B]" : "text-neutral-600"}>
                        {Number(pm.fee || 0) > 0 ? `+${formatRupiah(pm.fee)}` : "Gratis"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="rounded border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                {errorMsg}
              </div>
            )}

            <div className="border-t border-neutral-200 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-neutral-600">Total Bayar</span>
                <span className="text-xl font-extrabold text-[#111111] tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
              {selectedDesks.length > 0 && (
                <div className="flex items-center justify-between rounded bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
                  <span>Bonus Poin (10% pembayaran non-poin)</span>
                  <span className="font-bold tabular-nums">+{formatRupiah(estimatedPointsEarned)}</span>
                </div>
              )}

              <button
                type="button"
                disabled={submitting || selectedDesks.length === 0}
                onClick={handleConfirmBooking}
                className="w-full min-h-[46px] rounded bg-[#0B0B0C] py-3 text-xs font-bold uppercase tracking-[0.09em] text-white hover:bg-[#DF4A26] disabled:opacity-50 transition cursor-pointer"
              >
                {submitting ? "Memproses..." : "Bayar & Dapatkan QR Booking"}
              </button>
              <p className="text-[11px] text-center text-neutral-600">
                Setelah pembayaran lunas, invoice dan QR check-in dikirim otomatis ke email Anda.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
