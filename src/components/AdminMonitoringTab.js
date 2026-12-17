"use client";

import { useEffect, useMemo, useState } from "react";

const CATEGORY_LABELS = {
  INDIVIDUAL_DESK: "Individual Desk",
  GROUP_DESK: "Group Desk",
};

function formatCountdown(ms) {
  if (ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export default function AdminMonitoringTab() {
  const [floors, setFloors] = useState([]);
  const [desks, setDesks] = useState([]);
  const [selectedFloorId, setSelectedFloorId] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | ACTIVE | ENDING_SOON | AVAILABLE
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [extendingKey, setExtendingKey] = useState("");
  const [extendNotice, setExtendNotice] = useState({ type: "", text: "" });

  const handleExtendSession = async (bookingCode, addHours) => {
    if (!bookingCode || extendingKey) return;
    setExtendingKey(`${bookingCode}-${addHours}`);
    setExtendNotice({ type: "", text: "" });
    try {
      const res = await fetch("/api/admin/monitoring/extend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingCode, addHours }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setExtendNotice({ type: "error", text: json?.error || "Gagal memperpanjang sesi." });
      } else {
        setExtendNotice({ type: "ok", text: json.message });
        await fetchMonitoring(false);
      }
    } catch {
      setExtendNotice({ type: "error", text: "Koneksi gagal saat memperpanjang sesi." });
    } finally {
      setExtendingKey("");
    }
  };

  const fetchMonitoring = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch("/api/admin/monitoring", { cache: "no-store" }).then((r) => r.json());
      if (res.success) {
        setFloors(res.floors || []);
        setDesks(res.desks || []);
      }
    } catch {
      // Ignore transient refresh error
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchMonitoring(true);
    const poll = setInterval(() => fetchMonitoring(false), 30000);
    return () => clearInterval(poll);
  }, []);

  useEffect(() => {
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const enrichedDesks = useMemo(() => {
    return desks.map((d) => {
      const sessions = d.todaySessions || [];
      const activeSession =
        sessions.find((s) => {
          const st = new Date(s.start_iso).getTime();
          const en = new Date(s.end_iso).getTime();
          return nowMs >= st && nowMs < en;
        }) || null;

      const nextSession =
        !activeSession
          ? sessions.find((s) => new Date(s.start_iso).getTime() > nowMs) || null
          : null;

      let remainingMs = 0;
      let progressPct = 0;
      let state = "AVAILABLE";

      if (activeSession) {
        const st = new Date(activeSession.start_iso).getTime();
        const en = new Date(activeSession.end_iso).getTime();
        remainingMs = Math.max(0, en - nowMs);
        const totalMs = Math.max(1, en - st);
        progressPct = Math.min(100, Math.max(0, Math.round(((nowMs - st) / totalMs) * 100)));
        state = remainingMs <= 15 * 60 * 1000 ? "ENDING_SOON" : "ACTIVE";
      } else if (nextSession) {
        state = "UPCOMING";
      }

      return {
        ...d,
        activeSession,
        nextSession,
        remainingMs,
        progressPct,
        state,
      };
    });
  }, [desks, nowMs]);

  const counts = useMemo(() => {
    let active = 0;
    let endingSoon = 0;
    let available = 0;
    for (const d of enrichedDesks) {
      if (d.state === "ENDING_SOON") {
        endingSoon++;
        active++;
      } else if (d.state === "ACTIVE") {
        active++;
      } else {
        available++;
      }
    }
    return { active, endingSoon, available, total: enrichedDesks.length };
  }, [enrichedDesks]);

  const filteredDesks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedDesks.filter((d) => {
      if (selectedFloorId !== "ALL" && Number(d.room_id) !== Number(selectedFloorId)) return false;
      if (statusFilter === "ACTIVE" && d.state !== "ACTIVE" && d.state !== "ENDING_SOON") return false;
      if (statusFilter === "ENDING_SOON" && d.state !== "ENDING_SOON") return false;
      if (statusFilter === "AVAILABLE" && d.state !== "AVAILABLE" && d.state !== "UPCOMING") return false;
      if (q) {
        const hay = `${d.desk_number} ${d.floor_name} ${d.activeSession?.customer_name || ""} ${d.activeSession?.booking_code || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedDesks, selectedFloorId, statusFilter, searchQuery]);

  const groupedByFloor = useMemo(() => {
    const floorOrder = floors.length > 0
      ? floors
      : Array.from(
          new Map(filteredDesks.map((d) => [Number(d.room_id), { id: d.room_id, name: d.floor_name || "Lantai 1" }])).values()
        );
    return floorOrder
      .filter((fl) => selectedFloorId === "ALL" || Number(fl.id) === Number(selectedFloorId))
      .map((fl) => {
        const floorDesks = filteredDesks.filter((d) => Number(d.room_id) === Number(fl.id));
        const activeCount = floorDesks.filter((d) => d.state === "ACTIVE" || d.state === "ENDING_SOON").length;
        const endingCount = floorDesks.filter((d) => d.state === "ENDING_SOON").length;
        const emptyCount = floorDesks.length - activeCount;
        return {
          ...fl,
          desks: floorDesks,
          activeCount,
          endingCount,
          emptyCount,
        };
      })
      .filter((grp) => grp.desks.length > 0);
  }, [floors, filteredDesks, selectedFloorId]);

  if (loading) {
    return <div className="p-8 text-center text-sm text-neutral-500">Memuat monitoring meja live...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dashed border-neutral-300 pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C2410C]">
            Live Floor Monitoring
          </p>
          <h1 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold text-[#0B0B0C]">
            Monitoring Waktu Meja
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Pantau sisa waktu sewa setiap meja secara real-time dengan countdown otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchMonitoring(false)}
          className="rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-[#0B0B0C] hover:border-[#0B0B0C] hover:bg-[#FAFAFA] transition cursor-pointer"
        >
          ↻ Refresh Data
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-4 border border-dashed border-neutral-300">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Sedang Dipakai</span>
          <div className="mt-1.5 text-2xl font-extrabold text-[#0B0B0C] tabular-nums">{counts.active}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-rose-200">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Hampir Habis (&lt; 15m)</span>
          <div className="mt-1.5 text-2xl font-extrabold text-rose-600 tabular-nums">{counts.endingSoon}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-dashed border-neutral-300">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Kosong Sekarang</span>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums">{counts.available}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-dashed border-neutral-300">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Total Unit Aktif</span>
          <div className="mt-1.5 text-2xl font-extrabold text-[#0B0B0C] tabular-nums">{counts.total}</div>
        </div>
      </div>

      {/* Filters */}
      {extendNotice.text && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
            extendNotice.type === "error"
              ? "border-rose-300 bg-rose-50 text-rose-700"
              : "border-emerald-300 bg-emerald-50 text-emerald-700"
          }`}
        >
          <span>{extendNotice.text}</span>
          <button
            type="button"
            onClick={() => setExtendNotice({ type: "", text: "" })}
            className="text-[11px] font-bold underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-neutral-300 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedFloorId("ALL")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              selectedFloorId === "ALL" ? "bg-[#0B0B0C] text-white" : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
            }`}
          >
            Semua Lantai
          </button>
          {floors.map((fl) => (
            <button
              key={fl.id}
              type="button"
              onClick={() => setSelectedFloorId(fl.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                Number(selectedFloorId) === Number(fl.id)
                  ? "bg-[#0B0B0C] text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {fl.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-neutral-300 bg-[#FAFAFA] px-3 py-1.5 text-xs font-bold text-[#0B0B0C]"
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Sedang Dipakai</option>
            <option value="ENDING_SOON">Hampir Habis (&lt; 15m)</option>
            <option value="AVAILABLE">Kosong Sekarang</option>
          </select>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kursi / tamu / kode..."
            className="rounded-xl border border-neutral-300 px-3 py-1.5 text-xs text-[#0B0B0C] w-48"
          />
        </div>
      </div>

      {/* Live Desk Countdown Grid Grouped Per Floor */}
      {groupedByFloor.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-xs text-neutral-500">
          Tidak ada unit meja yang sesuai filter.
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByFloor.map((floorGroup) => (
            <section key={floorGroup.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white border border-dashed border-neutral-300 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#DF4A26]" />
                  <h2 className="text-sm font-extrabold text-[#0B0B0C]">{floorGroup.name}</h2>
                  <span className="text-[11px] font-semibold text-neutral-500 tabular-nums">
                    ({floorGroup.desks.length} meja)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
                  <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-0.5">
                    {floorGroup.activeCount} Dipakai
                  </span>
                  {floorGroup.endingCount > 0 && (
                    <span className="rounded-full bg-rose-50 border border-rose-200 text-rose-700 px-2.5 py-0.5">
                      {floorGroup.endingCount} Hampir Habis
                    </span>
                  )}
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5">
                    {floorGroup.emptyCount} Kosong
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {floorGroup.desks.map((d) => {
                  const isEnding = d.state === "ENDING_SOON";
                  const isActive = d.state === "ACTIVE" || isEnding;
                  const minsLeft = Math.ceil(d.remainingMs / 60000);

                  return (
                    <div
                      key={d.id}
                      className={`rounded-2xl border p-4 bg-white space-y-3 transition ${
                        isEnding
                          ? "border-rose-400 ring-2 ring-rose-500/15"
                          : isActive
                            ? "border-[#DF4A26]"
                            : "border-dashed border-neutral-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-extrabold text-[#0B0B0C]">{d.desk_number}</span>
                            <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-600">
                              {d.floor_name}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 font-medium">
                            {CATEGORY_LABELS[d.space_category] || d.space_category}
                          </p>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                            isEnding
                              ? "bg-rose-50 border-rose-200 text-rose-700 animate-pulse"
                              : isActive
                                ? "bg-amber-50 border-amber-200 text-amber-800"
                                : "bg-emerald-50 border-emerald-200 text-emerald-700"
                          }`}
                        >
                          {isEnding ? `Sisa ${minsLeft}m` : isActive ? "Dipakai" : "Kosong"}
                        </span>
                      </div>

                      {isActive && d.activeSession ? (
                        <div className="space-y-2 pt-2 border-t border-neutral-100">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#0B0B0C] truncate">{d.activeSession.customer_name}</span>
                            <span className="font-mono text-[10px] font-bold text-neutral-500">
                              {d.activeSession.booking_code}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-neutral-500 tabular-nums">
                            <span>
                              {d.activeSession.start_time} - {d.activeSession.end_time} WIB
                            </span>
                            <span className={`font-mono font-extrabold text-sm ${isEnding ? "text-rose-600" : "text-[#C2410C]"}`}>
                              {formatCountdown(d.remainingMs)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-1000 ${isEnding ? "bg-rose-500" : "bg-[#DF4A26]"}`}
                              style={{ width: `${d.progressPct}%` }}
                            />
                          </div>
                          <div className="flex items-center gap-1.5 pt-1">
                            {[1, 2].map((hrs) => {
                              const key = `${d.activeSession.booking_code}-${hrs}`;
                              const busy = extendingKey === key;
                              return (
                                <button
                                  key={hrs}
                                  type="button"
                                  disabled={Boolean(extendingKey)}
                                  onClick={() => handleExtendSession(d.activeSession.booking_code, hrs)}
                                  className="flex-1 min-h-[34px] rounded-lg border border-neutral-300 bg-[#FAFAFA] hover:border-[#0B0B0C] hover:bg-[#0B0B0C] hover:text-white px-2 text-[10px] font-bold text-[#0B0B0C] disabled:opacity-50 transition cursor-pointer"
                                  title={`Perpanjang ${d.activeSession.booking_code} selama +${hrs} jam`}
                                >
                                  {busy ? "..." : `Perpanjang +${hrs} Jam`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : d.nextSession ? (
                        <div className="pt-2 border-t border-neutral-100 text-[11px] text-neutral-500 space-y-0.5">
                          <span className="block font-semibold text-neutral-700">
                            Booking berikutnya: {d.nextSession.start_time} WIB
                          </span>
                          <span className="block truncate">
                            {d.nextSession.customer_name} ({d.nextSession.booking_code})
                          </span>
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-neutral-100 text-[11px] text-neutral-400">
                          Tidak ada sesi aktif hari ini.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
