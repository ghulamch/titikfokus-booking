"use client";

import { useEffect, useState } from "react";

export function AdminBrandTab({ showToast }) {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    fetch("/api/admin/brand")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.brand) setForm(d.brand);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/brand", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("cinepolos_brand_updated", { detail: data.brand || form }));
        }
        showToast?.("success", "Branding Disimpan", "Perubahan disimpan ke src/config/brand.json dan tema warna langsung diperbarui.");
      } else {
        showToast?.("error", "Gagal", data.error || "Gagal menyimpan branding.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/brand/logo", { method: "POST", body: fd });
      const data = await res.json();
      if (data.success && data.logoUrl) {
        const nextBrand = data.brand || { ...form, logoUrl: data.logoUrl };
        setForm(nextBrand);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("cinepolos_brand_updated", { detail: nextBrand }));
        }
        showToast?.("success", "Logo Diperbarui", "Logo baru berhasil diunggah dan langsung diterapkan di seluruh halaman.");
      } else {
        showToast?.("error", "Gagal Unggah", data.error || "Gagal mengunggah logo.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan saat mengunggah logo.");
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  }

  if (loading || !form) {
    return (
      <div className="rounded-2xl bg-white border border-dashed border-neutral-300 p-8 text-center text-xs text-neutral-500">
        Memuat pengaturan branding...
      </div>
    );
  }

  const fields = [
    { key: "brandName", label: "Nama Brand Lengkap", placeholder: "Cinémora" },
    { key: "brandPrefix", label: "Awalan Logo", placeholder: "Ciné" },
    { key: "brandAccent", label: "Akhiran Logo (Berwarna)", placeholder: "mora" },
    { key: "brandShort", label: "Nama Singkat", placeholder: "c.mora" },
    { key: "snackBrand", label: "Nama Brand F&B", placeholder: "c.snack" },
    { key: "myAccountLabel", label: "Label Halaman Akun", placeholder: "My c.mora" },
    { key: "taglineId", label: "Tagline Hero (ID)", placeholder: "Nonton Seru di Cinémora" },
    { key: "taglineEn", label: "Tagline Hero (EN)", placeholder: "Pure Cinema, Real Thrills" },
    { key: "footerTaglineId", label: "Tagline Footer (ID)", placeholder: "Pengalaman Nonton Terbaik" },
    { key: "footerTaglineEn", label: "Tagline Footer (EN)", placeholder: "Pure Cinema, No Gimmicks" },
    { key: "footerHotlineLabel", label: "Label Hotline Footer", placeholder: "Halo Cinémora" },
    { key: "footerHotline", label: "Nomor Hotline Footer", placeholder: "1500-MORA" },
    { key: "footerEmail", label: "Email Layanan Footer", placeholder: "cs@cinemora.id" },
    { key: "footerCopyright", label: "Teks Copyright Footer", placeholder: "© 2026 Cinémora" },
    { key: "accentColor", label: "Warna Aksen (Hex)", placeholder: "#D97706" },
    { key: "primaryTeal", label: "Warna Utama (Hex)", placeholder: "#0E8A78" },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-dashed border-neutral-300 pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C2410C]">
            Identitas &amp; Tampilan
          </p>
          <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl font-bold text-[#0B0B0C]">
            Pengaturan Branding
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Ubah nama brand, tagline, logo, dan warna sistem secara terpusat.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#0B0B0C] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#DF4A26] disabled:opacity-50 transition self-start sm:self-auto cursor-pointer"
        >
          {saving ? "Menyimpan..." : "Simpan Branding"}
        </button>
      </div>

      {/* Live Logo Preview & Upload */}
      <div className="rounded-2xl bg-white border border-dashed border-neutral-300 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="rounded-xl border border-dashed border-neutral-300 bg-[#FAFAFA] px-4 py-3 flex items-center justify-center min-w-[130px]">
              <img
                src={form.logoUrl || "/logo_selasar.png"}
                alt={form.brandName || "Logo Brand"}
                className="h-9 w-auto max-w-[180px] object-contain"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                Preview Logo
              </span>
              <span className="text-2xl font-bold tracking-tight">
                <span style={{ color: form.primaryTeal }}>{form.brandPrefix}</span>
                <span style={{ color: form.accentColor }}>{form.brandAccent}</span>
              </span>
              <p className="text-[11px] text-neutral-500 mt-0.5 truncate max-w-xs">
                {form.logoUrl || "/logo_selasar.png"}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right text-xs text-neutral-500 space-y-1">
            <p className="font-semibold text-[#0B0B0C]">{form.taglineId}</p>
            <p>{form.footerTaglineId}</p>
            <p className="text-[11px] text-neutral-400">
              {form.footerHotlineLabel || `Halo ${form.brandName}`}: {form.footerHotline || "1500-FOKUS"} •{" "}
              {form.footerEmail || "cs@titikfokus.id"} • {form.footerCopyright || `© 2026 ${form.brandName}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-100">
          <label className="cursor-pointer rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-[#0B0B0C] hover:border-[#0B0B0C] hover:bg-[#FAFAFA] transition">
            {uploadingLogo ? "Mengunggah Logo..." : "Upload Logo (PNG / JPG / WebP / SVG)"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleLogoUpload}
              disabled={uploadingLogo}
              className="hidden"
            />
          </label>
          {form.logoUrl && form.logoUrl !== "/logo_selasar.png" && (
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, logoUrl: "/logo_selasar.png" }))}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
            >
              Reset Default
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-dashed border-neutral-300 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fields.map((f) => {
          const isColor = f.key === "accentColor" || f.key === "primaryTeal";
          const colorVal = /^#[0-9a-fA-F]{6}$/.test(form[f.key] || "") ? form[f.key] : f.placeholder;
          return (
            <div key={f.key}>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">{f.label}</label>
              <div className="flex items-center gap-2">
                {isColor && (
                  <input
                    type="color"
                    value={colorVal}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className="h-9 w-11 shrink-0 rounded-lg border border-neutral-300 bg-white p-0.5 cursor-pointer"
                    aria-label={f.label}
                  />
                )}
                <input
                  type="text"
                  value={form[f.key] || ""}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  placeholder={f.placeholder}
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#0B0B0C] focus:border-[#0B0B0C] focus:outline-none"
                />
              </div>
            </div>
          );
        })}
      </div>
    </form>
  );
}
