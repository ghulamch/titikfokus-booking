"use client";

import Link from "next/link";
import { HorizonBands } from "@/components/HorizonBands";
import { ERROR_CATALOG } from "@/lib/error-catalog";

export { ERROR_CATALOG };

function ErrorBlueprintIllustration({ kind = "blueprint", code = "404" }) {
  return (
    <svg
      viewBox="0 0 280 210"
      className="w-full max-w-[260px] h-auto mx-auto"
      fill="none"
      aria-hidden="true"
    >
      {/* Dashed Isometric Architecture Frame */}
      <polygon
        points="140,22 246,74 140,126 34,74"
        fill="#FFFFFF"
        stroke="#D4D4D4"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <polygon
        points="34,74 140,126 140,178 34,126"
        fill="#FAFAFA"
        stroke="#E5E5E5"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <polygon
        points="246,74 140,126 140,178 246,126"
        fill="#F5F5F5"
        stroke="#E5E5E5"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />

      {/* Horizon Base Plinth */}
      <rect x="64" y="168" width="152" height="5" fill="#F6B93B" />
      <rect x="64" y="173" width="152" height="5" fill="#E87A24" />
      <rect x="64" y="178" width="152" height="5" fill="#DF4A26" />
      <rect x="64" y="183" width="152" height="5" fill="#9C231B" />

      {/* Center Architectural Block */}
      <polygon
        points="140,54 196,82 140,110 84,82"
        fill="#FFFFFF"
        stroke="#0B0B0C"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <polygon
        points="84,82 140,110 140,136 84,108"
        fill="#0B0B0C"
      />
      <polygon
        points="196,82 140,110 140,136 196,108"
        fill="#27272A"
      />

      {/* Variant Accent Glyph */}
      {kind === "shield" || kind === "lock" ? (
        <g>
          <rect
            x="116"
            y="44"
            width="48"
            height="48"
            rx="12"
            fill="#0B0B0C"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
          <path
            d={
              kind === "lock"
                ? "M132 66v-4a8 8 0 0 1 16 0v4m-20 0h24v16h-24V66Z"
                : "M140 53l14 6v10c0 9-6 15-14 18-8-3-14-9-14-18V59l14-6Z"
            }
            stroke="#F6B93B"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>
      ) : kind === "server" ? (
        <g>
          <rect
            x="104"
            y="42"
            width="72"
            height="50"
            rx="10"
            fill="#0B0B0C"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
          <line x1="116" y1="59" x2="152" y2="59" stroke="#F6B93B" strokeWidth="3" strokeLinecap="round" />
          <line x1="116" y1="73" x2="144" y2="73" stroke="#E5E5E5" strokeWidth="3" strokeLinecap="round" />
          <circle cx="163" cy="59" r="3.5" fill="#DF4A26" />
          <circle cx="163" cy="73" r="3.5" fill="#F6B93B" />
        </g>
      ) : (
        <g>
          <rect
            x="108"
            y="42"
            width="64"
            height="46"
            rx="10"
            fill="#FFFFFF"
            stroke="#0B0B0C"
            strokeWidth="2.5"
          />
          <text
            x="140"
            y="72"
            textAnchor="middle"
            fill="#DF4A26"
            fontFamily="Georgia, serif"
            fontWeight="700"
            fontSize="20"
          >
            {code}
          </text>
        </g>
      )}
    </svg>
  );
}

export function ErrorView({
  statusCode = "404",
  customTitle,
  customDescription,
  digest,
  onRetry,
  standalone = false,
}) {
  const normalized = String(statusCode || "404");
  const entry = ERROR_CATALOG[normalized] || ERROR_CATALOG["404"];
  const title = customTitle || entry.title;
  const description = customDescription || entry.description;

  const handleRetry = () => {
    if (typeof onRetry === "function") {
      onRetry();
      return;
    }
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111111]">
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="w-full max-w-4xl rounded-2xl border border-dashed border-neutral-300 bg-white overflow-hidden">
          <HorizonBands thin />

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 p-6 sm:p-10 lg:p-12 items-center">
            {/* Left Copy & Actions */}
            <div className="md:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-md border border-dashed border-neutral-300 bg-[#FAFAFA] px-3 py-1.5 text-[11px] font-mono font-semibold tracking-[0.12em] uppercase text-[#C2410C]">
                <span className="h-2 w-2 rounded-full bg-[#DF4A26]" aria-hidden="true" />
                <span>{entry.tag}</span>
              </div>

              <div>
                <p className="font-['Playfair_Display',Georgia,serif] text-6xl sm:text-7xl font-bold tracking-tight text-[#0B0B0C] leading-none">
                  {entry.code}
                </p>
                <h1 className="mt-3 font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold tracking-tight text-[#0B0B0C]">
                  {title}
                </h1>
              </div>

              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-xl">
                {description}
              </p>

              {digest && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-dashed border-neutral-300 bg-[#FAFAFA] px-3 py-1.5 text-[11px] font-mono text-neutral-600">
                  <span>Ref Error:</span>
                  <strong className="text-[#0B0B0C]">{digest}</strong>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {onRetry && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center justify-center rounded-md bg-[#0B0B0C] px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#DF4A26] transition-colors min-h-[44px] cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                )}

                {standalone ? (
                  <button
                    type="button"
                    onClick={() => window.location.assign(entry.primaryAction.href)}
                    className={`inline-flex items-center justify-center rounded-md px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] transition-colors min-h-[44px] cursor-pointer ${
                      onRetry
                        ? "border border-neutral-300 bg-white text-[#0B0B0C] hover:border-[#0B0B0C] hover:bg-[#FAFAFA]"
                        : "bg-[#0B0B0C] text-white hover:bg-[#DF4A26]"
                    }`}
                  >
                    {entry.primaryAction.label}
                  </button>
                ) : (
                  <Link
                    href={entry.primaryAction.href}
                    className={`inline-flex items-center justify-center rounded-md px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] transition-colors min-h-[44px] ${
                      onRetry
                        ? "border border-neutral-300 bg-white text-[#0B0B0C] hover:border-[#0B0B0C] hover:bg-[#FAFAFA]"
                        : "bg-[#0B0B0C] text-white hover:bg-[#DF4A26]"
                    }`}
                  >
                    {entry.primaryAction.label}
                  </Link>
                )}

                {entry.secondaryAction && (
                  standalone ? (
                    <button
                      type="button"
                      onClick={() => window.location.assign(entry.secondaryAction.href)}
                      className="inline-flex items-center justify-center rounded-md border border-neutral-300 bg-white px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0C] hover:border-[#0B0B0C] hover:bg-[#FAFAFA] transition-colors min-h-[44px] cursor-pointer"
                    >
                      {entry.secondaryAction.label}
                    </button>
                  ) : (
                    <Link
                      href={entry.secondaryAction.href}
                      className="inline-flex items-center justify-center rounded-md border border-neutral-300 bg-white px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0C] hover:border-[#0B0B0C] hover:bg-[#FAFAFA] transition-colors min-h-[44px]"
                    >
                      {entry.secondaryAction.label}
                    </Link>
                  )
                )}
              </div>
            </div>

            {/* Right Isometric Visual */}
            <div className="md:col-span-5 rounded-2xl border border-dashed border-neutral-200 bg-[#FAFAFA] p-6 flex flex-col items-center justify-center text-center">
              <ErrorBlueprintIllustration kind={entry.illustration} code={entry.code} />
              <p className="mt-4 text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                Status Rute • {entry.code}
              </p>
            </div>
          </div>

          {/* Dark Footer Quick Escape Bar */}
          <div className="bg-[#060608] text-white px-6 sm:px-10 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <span className="text-neutral-400">
              Butuh bantuan cepat? Akses pintasan halaman di bawah ini.
            </span>
            <nav aria-label="Pintasan navigasi" className="flex flex-wrap items-center gap-4 font-semibold">
              <Link href="/" className="text-neutral-200 hover:text-[#F6B93B] transition-colors">
                Beranda
              </Link>
              <Link href="/ruang" className="text-neutral-200 hover:text-[#F6B93B] transition-colors">
                Pilih Ruang
              </Link>
              <Link href="/lokasi" className="text-neutral-200 hover:text-[#F6B93B] transition-colors">
                Lokasi
              </Link>
              <Link href="/pusat-bantuan" className="text-neutral-200 hover:text-[#F6B93B] transition-colors">
                Pusat Bantuan
              </Link>
            </nav>
          </div>
        </div>
      </main>
    </div>
  );
}
