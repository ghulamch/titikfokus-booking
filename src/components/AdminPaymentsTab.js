"use client";

import { useEffect, useState } from "react";
import PaginationBar from "@/components/PaginationBar";

const EMPTY_FORM = {
  id: null,
  code: "",
  name: "",
  category: "E-Wallet",
  description: "",
  fee: 0,
  is_active: true,
};

export function AdminPaymentsTab({ showToast }) {
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [methodPage, setMethodPage] = useState(1);
  const methodPageSize = 20;
  const paginatedMethods = methods.slice((methodPage - 1) * methodPageSize, methodPage * methodPageSize);

  // PayBridge Gateway Config & Sync State
  const [gwBaseUrl, setGwBaseUrl] = useState("http://127.0.0.1:8000/api/v1");
  const [gwApiKey, setGwApiKey] = useState("");
  const [gwSecretKey, setGwSecretKey] = useState("");
  const [gwInfo, setGwInfo] = useState({
    isEnabled: true,
    activeGateway: "",
    lastSyncedAt: null,
    hasApiKey: false,
    hasSecretKey: false,
    apiKeyPreview: "",
  });
  const [togglingGw, setTogglingGw] = useState(false);
  const [liveSync, setLiveSync] = useState(false);
  const [syncing, setSyncing] = useState(false);

  async function loadMethods() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/payment-methods", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setMethods(data.paymentMethods || []);
        if (data.gatewayConfig) {
          setGwBaseUrl(data.gatewayConfig.baseUrl || "http://127.0.0.1:8000/api/v1");
          setGwInfo(data.gatewayConfig);
        }
      }
    } catch {
      showToast?.("error", "Gagal Memuat", "Tidak dapat memuat metode pembayaran.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMethods();
  }, []);

  async function handleSyncFromPayBridge(e) {
    if (e) e.preventDefault();
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/payment-methods/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: gwBaseUrl,
          apiKey: gwApiKey || undefined,
          secretKey: gwSecretKey || undefined,
          live: liveSync,
          amount: 50000,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMethods(data.paymentMethods || []);
        setGwApiKey("");
        setGwSecretKey("");
        showToast?.(
          "success",
          "Sinkronisasi PayBridge Berhasil",
          `${data.syncedCount} metode pembayaran (${String(data.gateway || "gateway").toUpperCase()}) berhasil disinkronkan.`
        );
        loadMethods();
      } else {
        showToast?.("error", "Gagal Sinkronisasi", data.error || "Tidak dapat terhubung ke PayBridge.");
      }
    } catch {
      showToast?.("error", "Error", "Gagal menghubungi server sinkronisasi PayBridge.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/payment-methods", {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Berhasil", form.id ? "Metode diperbarui." : "Metode ditambahkan.");
        setModalOpen(false);
        loadMethods();
      } else {
        showToast?.("error", "Gagal", data.error || "Gagal menyimpan.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleGatewayEnabled() {
    if (togglingGw) return;
    const nextEnabled = !gwInfo.isEnabled;
    setTogglingGw(true);
    try {
      const res = await fetch("/api/admin/payment-methods/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: nextEnabled, configOnly: true }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.gatewayConfig) setGwInfo(data.gatewayConfig);
        showToast?.(
          "success",
          nextEnabled ? "PayBridge Diaktifkan" : "PayBridge Dinonaktifkan",
          nextEnabled
            ? "Transaksi checkout non-tunai akan diproses melalui PayBridge."
            : "Mode gateway dinonaktifkan; checkout langsung terkonfirmasi tanpa PayBridge."
        );
      } else {
        showToast?.("error", "Gagal", data.error || "Gagal mengubah status gateway.");
      }
    } catch {
      showToast?.("error", "Error", "Gagal mengubah status PayBridge.");
    } finally {
      setTogglingGw(false);
    }
  }

  async function toggleActive(m) {
    const nextActive = !m.is_active;
    try {
      const res = await fetch("/api/admin/payment-methods", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...m, is_active: nextActive }),
      });
      const data = await res.json();
      if (data.success) {
        showToast?.(
          "success",
          nextActive ? "Metode Diaktifkan" : "Metode Dinonaktifkan",
          `${m.name} sekarang ${nextActive ? "aktif" : "nonaktif"}.`
        );
        loadMethods();
      }
    } catch {}
  }

  async function handleDelete(id) {
    if (!confirm("Hapus metode pembayaran ini?")) return;
    try {
      const res = await fetch(`/api/admin/payment-methods?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Terhapus", "Metode pembayaran dihapus.");
        loadMethods();
      }
    } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-dashed border-neutral-300 pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C2410C]">
            Gateway &amp; Channel Pembayaran
          </p>
          <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl font-bold text-[#0B0B0C]">
            Metode Pembayaran &amp; Gateway
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Sinkronkan metode pembayaran aktif langsung dari PayBridge Payment Gateway atau kelola secara manual.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncFromPayBridge}
            className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs font-bold text-[#0B0B0C] hover:border-[#0B0B0C] hover:bg-[#FAFAFA] disabled:opacity-50 transition cursor-pointer"
          >
            {syncing ? "Menyinkronkan..." : "↻ Sinkronisasi dari PayBridge"}
          </button>
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_FORM);
              setModalOpen(true);
            }}
            className="rounded-xl bg-[#0B0B0C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#DF4A26] transition cursor-pointer"
          >
            + Tambah Manual
          </button>
        </div>
      </div>

      {/* PayBridge Configuration & Live Sync Card */}
      <form
        onSubmit={handleSyncFromPayBridge}
        className="rounded-2xl bg-white border border-dashed border-neutral-300 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0B0B0C]">Konfigurasi PayBridge Payment Gateway</h3>
            <p className="text-[11px] text-neutral-500">
              Endpoint: <code className="font-mono text-neutral-700">GET /payment-methods</code> &bull;{" "}
              {!gwInfo.isEnabled ? (
                <span className="text-rose-600 font-semibold">
                  Gateway Nonaktif (Checkout Konfirmasi Langsung)
                </span>
              ) : gwInfo.activeGateway ? (
                <span className="text-emerald-700 font-semibold">
                  Gateway Aktif: {gwInfo.activeGateway.toUpperCase()}
                </span>
              ) : (
                <span>Belum tersinkron</span>
              )}
              {gwInfo.lastSyncedAt && (
                <span>
                  {" "}
                  &bull; Terakhir sinkron:{" "}
                  {new Date(gwInfo.lastSyncedAt).toLocaleString("id-ID")}
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-bold">
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(gwInfo.isEnabled)}
              disabled={togglingGw}
              onClick={toggleGatewayEnabled}
              className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 transition disabled:opacity-60 cursor-pointer ${
                gwInfo.isEnabled
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-neutral-300 bg-neutral-100 text-neutral-600"
              }`}
              title={gwInfo.isEnabled ? "Nonaktifkan PayBridge" : "Aktifkan PayBridge"}
            >
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  gwInfo.isEnabled ? "bg-[#0B0B0C]" : "bg-neutral-400"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    gwInfo.isEnabled ? "translate-x-3.5" : "translate-x-0.5"
                  }`}
                />
              </span>
              <span>{gwInfo.isEnabled ? "PayBridge Aktif" : "PayBridge Nonaktif"}</span>
            </button>
            <span
              className={`px-2.5 py-1 rounded-full ${
                gwInfo.hasApiKey ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {gwInfo.hasApiKey ? `API Key: ${gwInfo.apiKeyPreview}` : "API Key Belum Diset"}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full ${
                gwInfo.hasSecretKey ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-neutral-100 text-neutral-600"
              }`}
            >
              {gwInfo.hasSecretKey ? "Webhook Secret Aktif" : "Secret Key Opsional"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Base URL API PayBridge</label>
            <input
              type="url"
              value={gwBaseUrl}
              onChange={(e) => setGwBaseUrl(e.target.value)}
              placeholder="http://127.0.0.1:8000/api/v1"
              className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0B0B0C]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
              X-API-KEY {gwInfo.hasApiKey ? "(kosongkan jika tetap)" : ""}
            </label>
            <input
              type="password"
              value={gwApiKey}
              onChange={(e) => setGwApiKey(e.target.value)}
              placeholder={gwInfo.hasApiKey ? "••••••••••••••••" : "PTR-API-KEY-123"}
              className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0B0B0C]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
              Secret Key Webhook {gwInfo.hasSecretKey ? "(kosongkan jika tetap)" : ""}
            </label>
            <input
              type="password"
              value={gwSecretKey}
              onChange={(e) => setGwSecretKey(e.target.value)}
              placeholder={gwInfo.hasSecretKey ? "••••••••••••••••" : "Secret key client PayBridge"}
              className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0B0B0C]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-neutral-600 cursor-pointer">
            <input
              type="checkbox"
              checked={liveSync}
              onChange={(e) => setLiveSync(e.target.checked)}
              className="rounded border-neutral-300 accent-[#0B0B0C]"
            />
            <span>Ambil Live dari Upstream Provider (<code>?live=1&amp;amount=50000</code>)</span>
          </label>
          <button
            type="submit"
            disabled={syncing}
            className="rounded-xl bg-[#0B0B0C] hover:bg-[#DF4A26] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 transition cursor-pointer"
          >
            {syncing ? "Menghubungi PayBridge..." : "Simpan & Sinkronkan Metode"}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="rounded-2xl bg-white border border-dashed border-neutral-300 p-4 space-y-3 animate-pulse">
              <div className="flex justify-between">
                <div className="h-4 w-24 rounded-full bg-neutral-200" />
                <div className="h-5 w-16 rounded-full bg-neutral-200" />
              </div>
              <div className="h-4 w-2/3 rounded bg-neutral-200" />
              <div className="h-3 w-full rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginatedMethods.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                m.is_active
                  ? "bg-white border-dashed border-neutral-300"
                  : "bg-[#FAFAFA] border-dashed border-neutral-200 opacity-75"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-neutral-700">
                      {m.category}
                    </span>
                    {m.code && (
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-mono font-bold text-neutral-700">
                        {m.code}
                      </span>
                    )}
                    {m.synced_from_gateway && (
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {m.gateway ? m.gateway.toUpperCase() : "PayBridge"}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(m.is_active)}
                    onClick={() => toggleActive(m)}
                    title={m.is_active ? "Nonaktifkan metode ini" : "Aktifkan metode ini"}
                    className="inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <span className={`text-[10px] font-bold ${m.is_active ? "text-emerald-700" : "text-neutral-500"}`}>
                      {m.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                    <span
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        m.is_active ? "bg-[#0B0B0C]" : "bg-neutral-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                          m.is_active ? "translate-x-[18px]" : "translate-x-[2px]"
                        }`}
                      />
                    </span>
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0B0B0C]">{m.name}</h3>
                  <span className="text-[11px] font-bold text-[#C2410C] shrink-0 tabular-nums">
                    {Number(m.fee || 0) > 0 ? `+Rp${Number(m.fee).toLocaleString("id-ID")}` : "Gratis Fee"}
                  </span>
                </div>
                {m.description && <p className="text-xs text-neutral-500">{m.description}</p>}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => {
                    setForm({
                      id: m.id,
                      code: m.code || "",
                      name: m.name,
                      category: m.category || "E-Wallet",
                      description: m.description || "",
                      fee: Number(m.fee || 0),
                      is_active: m.is_active !== false,
                    });
                    setModalOpen(true);
                  }}
                  className="rounded-lg border border-neutral-300 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 hover:bg-[#FAFAFA] cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(m.id)}
                  className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white overflow-hidden">
          <PaginationBar
            page={methodPage}
            pageSize={methodPageSize}
            totalCount={methods.length}
            onPageChange={setMethodPage}
            label="metode pembayaran"
          />
        </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-dashed border-neutral-300 bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 className="text-base font-extrabold text-[#0B0B0C]">
                {form.id ? "Edit Metode Pembayaran" : "Tambah Metode Pembayaran"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-neutral-400 hover:text-[#0B0B0C] cursor-pointer">
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Kode Channel</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0B0B0C]"
                    placeholder="SP / BC / QRIS"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Nama Metode *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs focus:outline-none focus:border-[#0B0B0C]"
                    placeholder="Contoh: QRIS (ShopeePay) / BCA VA"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Kategori</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#0B0B0C]"
                  >
                    <option value="QRIS">QRIS</option>
                    <option value="E-Wallet">E-Wallet</option>
                    <option value="Virtual Account">Virtual Account</option>
                    <option value="Retail">Retail</option>
                    <option value="Kartu Kredit/Debit">Kartu Kredit/Debit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Biaya Channel (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={form.fee}
                    onChange={(e) => setForm({ ...form, fee: Number(e.target.value || 0) })}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs tabular-nums focus:outline-none focus:border-[#0B0B0C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs focus:outline-none focus:border-[#0B0B0C]"
                  placeholder="Keterangan singkat untuk pelanggan"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-neutral-300 px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-[#FAFAFA] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#0B0B0C] hover:bg-[#DF4A26] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 transition cursor-pointer"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
