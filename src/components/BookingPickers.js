"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTHS_SHORT_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAYS_SHORT_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function parseYmd(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  return { y, m: m - 1, d };
}

function toYmd(y, mZero, d) {
  return `${y}-${String(mZero + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function formatReadableDate(str) {
  const p = parseYmd(str);
  if (!p) return "Pilih tanggal";
  const dt = new Date(p.y, p.m, p.d);
  const dayName = DAYS_SHORT_ID[dt.getDay()];
  return `${dayName}, ${p.d} ${MONTHS_SHORT_ID[p.m]} ${p.y}`;
}

export function CustomDatePicker({ value, minDate, onChange, ariaLabel = "Pilih Tanggal Booking" }) {
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);

  const initialParts = parseYmd(value) || parseYmd(minDate) || { y: 2026, m: 11, d: 1 };
  const [viewYear, setViewYear] = useState(initialParts.y);
  const [viewMonth, setViewMonth] = useState(initialParts.m);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const handleToggle = () => {
    if (!open) {
      const target = parseYmd(value) || parseYmd(minDate);
      if (target) {
        setViewYear(target.y);
        setViewMonth(target.m);
      }
    }
    setOpen((prev) => !prev);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < firstDay; i += 1) {
      list.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      list.push(toYmd(viewYear, viewMonth, d));
    }
    return list;
  }, [viewYear, viewMonth]);

  const minParts = parseYmd(minDate);
  const canGoPrev = minParts
    ? viewYear > minParts.y || (viewYear === minParts.y && viewMonth > minParts.m)
    : true;

  const todayYmd = minDate || "";
  let tomorrowYmd = "";
  if (minParts) {
    const tm = new Date(minParts.y, minParts.m, minParts.d + 1);
    tomorrowYmd = toYmd(tm.getFullYear(), tm.getMonth(), tm.getDate());
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={ariaLabel}
        aria-expanded={open}
        className={`w-full min-h-[44px] rounded border px-3.5 py-2 text-left text-sm font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
          open
            ? "border-[#0B0B0C] bg-white ring-2 ring-[#DF4A26]/15 text-[#111111]"
            : "border-neutral-300 bg-white hover:border-[#111111] text-[#111111]"
        }`}
      >
        <span className="truncate">{formatReadableDate(value)}</span>
        <i className="fi fi-rr-calendar text-sm text-neutral-600 shrink-0 leading-none" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Kalender Booking"
          className="absolute left-0 top-full mt-2 z-50 w-[308px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#0B0B0C] bg-white shadow-xl p-4 space-y-3"
        >
          {/* Calendar Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-neutral-200">
            <span className="font-['Playfair_Display',Georgia,serif] text-base font-bold text-[#111111]">
              {MONTHS_ID[viewMonth]} {viewYear}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={goPrevMonth}
                className="w-8 h-8 rounded border border-neutral-300 bg-white hover:border-[#0B0B0C] hover:bg-[#0B0B0C] hover:text-white text-xs font-bold text-[#111111] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                aria-label="Bulan Sebelumnya"
              >
                ←
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                className="w-8 h-8 rounded border border-neutral-300 bg-white hover:border-[#0B0B0C] hover:bg-[#0B0B0C] hover:text-white text-xs font-bold text-[#111111] transition cursor-pointer"
                aria-label="Bulan Berikutnya"
              >
                →
              </button>
            </div>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {DAYS_SHORT_ID.map((dayName) => (
              <span key={dayName} className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 py-1">
                {dayName}
              </span>
            ))}

            {cells.map((ymd, idx) => {
              if (!ymd) return <div key={`empty-${idx}`} className="h-9" />;
              const dayNum = Number(ymd.slice(8, 10));
              const isDisabled = Boolean(minDate && ymd < minDate);
              const isSelected = ymd === value;
              const isToday = Boolean(todayYmd && ymd === todayYmd);

              return (
                <button
                  key={ymd}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange?.(ymd);
                    setOpen(false);
                  }}
                  className={`h-9 w-full rounded-lg text-xs tabular-nums transition ${
                    isDisabled
                      ? "text-neutral-300 line-through cursor-not-allowed"
                      : isSelected
                      ? "bg-[#0B0B0C] text-white font-extrabold shadow-xs cursor-pointer"
                      : isToday
                      ? "border border-[#DF4A26] bg-[#FFF5F2] text-[#DF4A26] font-extrabold hover:bg-[#DF4A26] hover:text-white cursor-pointer"
                      : "text-[#111111] font-semibold hover:bg-[#FAFAFA] hover:border hover:border-neutral-300 cursor-pointer"
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Footer Shortcuts */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-dashed border-neutral-200">
            <div className="flex items-center gap-1.5">
              {todayYmd && (
                <button
                  type="button"
                  onClick={() => {
                    onChange?.(todayYmd);
                    setOpen(false);
                  }}
                  className="rounded border border-neutral-300 bg-[#FAFAFA] hover:border-[#0B0B0C] hover:bg-[#0B0B0C] hover:text-white px-2.5 py-1 text-[11px] font-bold text-[#111111] transition cursor-pointer"
                >
                  Hari Ini
                </button>
              )}
              {tomorrowYmd && (
                <button
                  type="button"
                  onClick={() => {
                    onChange?.(tomorrowYmd);
                    setOpen(false);
                  }}
                  className="rounded border border-neutral-300 bg-[#FAFAFA] hover:border-[#0B0B0C] hover:bg-[#0B0B0C] hover:text-white px-2.5 py-1 text-[11px] font-bold text-[#111111] transition cursor-pointer"
                >
                  Besok
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] font-bold text-neutral-500 hover:text-[#111111] cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function CustomOptionSelect({
  value,
  options = [],
  onChange,
  ariaLabel = "Pilih Opsi",
  placeholder = "Pilih...",
}) {
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const activeOption = options.find((opt) => String(opt.value) === String(value));

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className={`w-full min-h-[44px] rounded border px-3.5 py-2 text-left text-sm font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
          open
            ? "border-[#0B0B0C] bg-white ring-2 ring-[#DF4A26]/15 text-[#111111]"
            : "border-neutral-300 bg-white hover:border-[#111111] text-[#111111]"
        }`}
      >
        <span className="truncate">{activeOption?.label || placeholder}</span>
        <span
          className={`text-[10px] text-neutral-500 transition-transform duration-150 shrink-0 ${
            open ? "rotate-180 text-[#DF4A26]" : ""
          }`}
          aria-hidden="true"
        >
          ▼
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-full mt-2 z-50 w-full min-w-[200px] max-h-72 overflow-y-auto rounded-xl border border-[#0B0B0C] bg-white shadow-xl p-1.5 space-y-0.5"
        >
          {options.map((opt) => {
            const selected = String(opt.value) === String(value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={Boolean(opt.disabled)}
                onClick={() => {
                  if (opt.disabled) return;
                  onChange?.(opt.value);
                  setOpen(false);
                }}
                className={`w-full min-h-[38px] rounded-lg px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition ${
                  opt.disabled
                    ? "text-neutral-400 bg-transparent cursor-not-allowed"
                    : selected
                    ? "bg-[#0B0B0C] text-white font-bold cursor-pointer"
                    : "text-[#111111] font-semibold hover:bg-[#FFF5F2] hover:text-[#DF4A26] cursor-pointer"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {opt.disabled ? (
                  <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-neutral-400 shrink-0">
                    {opt.disabledLabel || "Lewat"}
                  </span>
                ) : selected ? (
                  <span className="w-2 h-2 rounded-full bg-[#DF4A26] shrink-0" />
                ) : opt.hint ? (
                  <span className="text-[10px] font-medium text-neutral-400 shrink-0">{opt.hint}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
