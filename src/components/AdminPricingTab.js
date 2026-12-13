"use client";

import { useEffect, useState } from "react";

export function AdminPricingTab({ userRole, showToast }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingRoomId, setSavingRoomId] = useState(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/pricing")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success) {
          setRooms(data.rooms || data.studios || []);
        }
      })
      .catch(() => {
        if (active) {
          showToast?.("error", "Gagal Memuat", "Tidak dapat memuat pengaturan tarif zona.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  async function saveRoomPricing(rm) {
    setSavingRoomId(rm.id);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "ROOM",
          role: userRole,
          roomId: rm.id,
          vipSurcharge: Number(rm.vip_surcharge || 0),
          sweetboxSurcharge: Number(rm.sweetbox_surcharge || 0),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Tersimpan", `Tarif tier meja untuk ${rm.name} diperbarui.`);
      } else {
        showToast?.("error", "Gagal", data.error || "Gagal memperbarui tarif zona.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSavingRoomId(null);
    }
  }

  function updateRoomField(roomId, field, value) {
    setRooms((prev) =>
      prev.map((rm) => (rm.id === roomId ? { ...rm, [field]: value } : rm))
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-zinc-200 p-8 text-center text-sm text-zinc-500">
        Memuat pengaturan harga...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-4 shadow-2xs">
        <div>
          <h3 className="text-sm font-bold text-zinc-900">
            Tarif Tambahan Tier Meja Per Zona
          </h3>
          <p className="text-[11px] text-zinc-500">
            Tarif dasar berlaku flat setiap hari (tanpa perbedaan weekday/weekend). Sesuaikan tambahan tarif untuk meja VIP Pod atau Private/Couple Desk di bawah ini.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rooms.map((rm) => (
            <div
              key={rm.id}
              className="rounded-2xl border border-zinc-200 p-4 space-y-3 bg-zinc-50/40"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[var(--brand-primary-dark)]">
                    {rm.venue_name || "Studyholic Tuban"} • {rm.room_type || "OPEN_DESK"}
                  </span>
                  <h4 className="text-sm font-extrabold text-zinc-900">{rm.name}</h4>
                </div>
                <button
                  type="button"
                  disabled={savingRoomId === rm.id}
                  onClick={() => saveRoomPricing(rm)}
                  className="rounded-xl bg-[var(--brand-primary-dark)] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[var(--brand-primary-darker)] disabled:opacity-50"
                >
                  {savingRoomId === rm.id ? "Menyimpan..." : "Simpan"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-amber-700 mb-1">
                    + Meja VIP / Pod (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={rm.vip_surcharge ?? 15000}
                    onChange={(e) => updateRoomField(rm.id, "vip_surcharge", e.target.value)}
                    className="w-full rounded-lg border border-amber-200 bg-amber-50/40 px-2.5 py-1.5 text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-purple-700 mb-1">
                    + Private / Couple Desk (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={rm.sweetbox_surcharge ?? 20000}
                    onChange={(e) => updateRoomField(rm.id, "sweetbox_surcharge", e.target.value)}
                    className="w-full rounded-lg border border-purple-200 bg-purple-50/40 px-2.5 py-1.5 text-xs font-bold tabular-nums"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
