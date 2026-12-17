"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { EditorialHeader } from "@/components/EditorialHeader";
import { BRAND } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

export default function LokasiPage() {
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );

  const [venue, setVenue] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/venue", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setVenue(d.venue || null);
          setRooms(d.rooms || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const facilityList = String(venue?.facilities || "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  const venueTitle = String(venue?.name || `${brandDisplay} Hub SCBD`).replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <EditorialHeader activeNav="lokasi" showHorizon />

      <main className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-8 pb-24 space-y-8">
        {loading ? (
          <div className="space-y-4">
            <div className="h-44 rounded-xl bg-neutral-100 border border-dashed border-neutral-300 animate-pulse" />
            <div className="h-28 rounded-xl bg-neutral-100 border border-dashed border-neutral-300 animate-pulse" />
          </div>
        ) : !venue ? (
          <div className="rounded-xl bg-white p-8 text-center text-sm text-neutral-600 border border-dashed border-neutral-300">
            {isId ? "Profil lokasi belum tersedia." : "Location profile not available yet."}
          </div>
        ) : (
          <>
            <section className="rounded-xl bg-[#060608] text-white p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-flex items-center rounded bg-[#F59E0B] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#060608]">
                    {venue.city}
                  </span>
                  <h1 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-white">
                    {venueTitle}
                  </h1>
                  <p className="text-sm text-neutral-300 max-w-xl">{venue.address}</p>
                </div>

                <Link
                  href={localePath("/ruang")}
                  className="inline-flex items-center justify-center min-h-[44px] rounded bg-white px-5 text-xs font-bold uppercase tracking-wider text-[#060608] hover:bg-[#F6B93B] transition-colors"
                >
                  {isId ? "Booking Meja Sekarang" : "Book a Desk Now"}
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/15">
                <div className="rounded-lg bg-white/[0.04] border border-white/15 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
                    {isId ? "Jam Operasional" : "Opening Hours"}
                  </p>
                  <p className="mt-1 text-sm font-bold text-white tabular-nums">
                    {venue.open_hours || "08:00 - 24:00 WIB"}
                  </p>
                </div>
                <div className="rounded-lg bg-white/[0.04] border border-white/15 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
                    {isId ? "Total Lantai" : "Total Floors"}
                  </p>
                  <p className="mt-1 text-sm font-bold text-white tabular-nums">
                    {rooms.length} {isId ? "Lantai Aktif" : "Active Floors"}
                  </p>
                </div>
                <div className="rounded-lg bg-white/[0.04] border border-white/15 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
                    {isId ? "Total Unit Meja & Ruang" : "Total Units"}
                  </p>
                  <p className="mt-1 text-sm font-bold text-white tabular-nums">
                    {rooms.reduce((s, r) => s + Number(r.total_capacity || 0), 0)} Unit
                  </p>
                </div>
              </div>

              {facilityList.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    {isId ? "Fasilitas Termasuk" : "Included Amenities"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facilityList.map((fac) => (
                      <span
                        key={fac}
                        className="rounded border border-white/20 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-neutral-200"
                      >
                        {fac}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-4">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl font-semibold text-[#111111]">
                {isId ? "Daftar Lantai di Lokasi Ini" : "Floors at This Location"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {rooms.map((rm) => (
                  <Link
                    key={rm.id}
                    href={localePath("/ruang")}
                    className="rounded-xl bg-white border border-dashed border-neutral-300 p-5 hover:border-[#111111] transition space-y-3 block"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold text-[#111111]">{rm.name}</p>
                        <p className="text-xs font-medium text-neutral-600">
                          {isId ? "Sewa per jam" : "Hourly booking"}
                        </p>
                      </div>
                      <span className="rounded bg-[#0B0B0C] px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
                        {rm.total_capacity} Unit
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-neutral-200 text-xs text-neutral-600 tabular-nums">
                      <span>{isId ? "Mulai dari" : "Starting from"}</span>
                      <span className="font-bold text-[#C2410C]">
                        {formatRupiah(rm.weekday_price || 5000)}/jam
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
