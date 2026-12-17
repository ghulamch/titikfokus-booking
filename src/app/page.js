"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { UserAccountMenu } from "@/components/UserAccountMenu";
import { useLang } from "@/lib/i18n";
import { BRAND, getFooterBrandDisplay } from "@/lib/brand";
import { useLiveBrand } from "@/lib/useLiveBrand";
import { VENUE_PROFILE } from "@/config/venue";

function formatRupiah(num) {
  return "Rp " + Number(num || 0).toLocaleString("id-ID");
}

function FacilityIcon({ name, className = "h-5 w-5" }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    "aria-hidden": true,
  };

  switch (name) {
    case "clock":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "wifi":
      return (
        <svg {...props}>
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <circle cx="12" cy="19.5" r="0.75" fill="currentColor" />
        </svg>
      );
    case "print":
      return (
        <svg {...props}>
          <path d="M6 9V4h12v5" />
          <rect x="4" y="9" width="16" height="8" rx="2" />
          <path d="M7 14h10v6H7z" />
        </svg>
      );
    case "drink":
      return (
        <svg {...props}>
          <path d="M6 8h11v8a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4V8z" />
          <path d="M17 10h2a2 2 0 0 1 0 4h-2" />
          <path d="M9 3v2M13 3v2" />
        </svg>
      );
    case "power":
      return (
        <svg {...props}>
          <path d="M12 2v5M8 7v3a4 4 0 0 0 8 0V7" />
          <path d="M6 7h12" />
          <path d="M12 14v8" />
        </svg>
      );
    case "nosmoking":
      return (
        <svg {...props}>
          <path d="M4 4l16 16" />
          <path d="M3 15h9m4 0h3v3H3v-3" />
          <path d="M19 11c0-1.2 1-1.8 1-3" />
        </svg>
      );
    case "musholla":
      return (
        <svg {...props}>
          <path d="M12 3c-2.5 2.5-4 4.8-4 7h8c0-2.2-1.5-4.5-4-7z" />
          <path d="M5 10h14v10H5z" />
          <path d="M10 20v-4a2 2 0 0 1 4 0v4" />
        </svg>
      );
    case "ac":
      return (
        <svg {...props}>
          <path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

function HorizonBands() {
  return (
    <div className="relative w-full select-none" aria-hidden="true">
      <div className="h-3.5 sm:h-4 w-full bg-[#F6B93B]" />
      <div className="h-3.5 sm:h-4 w-full bg-[#E87A24]" />
      <div className="h-3.5 sm:h-4 w-full bg-[#DF4A26]" />
      <div className="h-3.5 sm:h-4 w-full bg-[#9C231B]" />
    </div>
  );
}

function HeroIsometricDeskArtifact() {
  return (
    <svg
      viewBox="0 0 560 440"
      className="w-full max-w-[540px] h-auto mx-auto drop-shadow-[0_18px_28px_rgba(11,11,12,0.10)]"
      role="img"
      aria-label="Ilustrasi isometrik ruang kerja coworking TitikFokus: meja kerja ergonomis, kursi kerja, lampu meja, laptop, denah kursi lantai 1 dan 2, serta QR check-in"
    >
      {/* Background dashed isometric architectural room blueprint */}
      <polygon
        points="291,208 511,318 301,422 81,312"
        fill="none"
        stroke="#D4D4D8"
        strokeWidth="1.5"
        strokeDasharray="5 5"
      />
      <polyline
        points="81,312 81,137 291,33 511,143 511,318"
        fill="none"
        stroke="#D4D4D8"
        strokeWidth="1.5"
        strokeDasharray="5 5"
      />
      <line
        x1="291"
        y1="33"
        x2="291"
        y2="208"
        stroke="#E4E4E7"
        strokeWidth="1.5"
        strokeDasharray="5 5"
      />

      {/* Base Architectural Plinth with Subtle Horizon Rim */}
      <path
        d="M150 350 v22 a146 54 0 0 0 292 0 v-22"
        fill="#0B0B0C"
        stroke="#0B0B0C"
        strokeWidth="3"
      />
      <path
        d="M150 354 a146 54 0 0 0 292 0"
        fill="none"
        stroke="#DF4A26"
        strokeWidth="3"
      />
      <ellipse cx="296" cy="350" rx="146" ry="54" fill="#FFFFFF" stroke="#0B0B0C" strokeWidth="3" />
      <ellipse
        cx="296"
        cy="350"
        rx="116"
        ry="42"
        fill="#FAFAFA"
        stroke="#D4D4D8"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />

      {/* Rear Acoustic Partition & Live Floorplan Wall (Lantai 1 & 2) */}
      <g>
        {/* Side/Top 3D Depth */}
        <polygon
          points="290,88 302,82 442,152 442,296 430,302 430,158"
          fill="#0B0B0C"
        />
        {/* Front White Panel */}
        <polygon
          points="290,88 430,158 430,302 290,232"
          fill="#FFFFFF"
          stroke="#0B0B0C"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Acoustic header bar & dots */}
        <polygon points="296,98 424,162 424,174 296,110" fill="#F4F4F5" />
        <circle cx="306" cy="109" r="2.8" fill="#0B0B0C" />
        <circle cx="316" cy="114" r="2.8" fill="#E87A24" />
        <circle cx="326" cy="119" r="2.8" fill="#DF4A26" />

        {/* Floorplan Seat Grid on Wall */}
        <g>
          <polygon points="308,132 332,144 332,162 308,150" fill="#FFFFFF" stroke="#0B0B0C" strokeWidth="1.8" />
          <polygon points="338,147 362,159 362,177 338,165" fill="#F6B93B" stroke="#0B0B0C" strokeWidth="1.8" />
          <polygon points="368,162 392,174 392,192 368,180" fill="#DF4A26" stroke="#0B0B0C" strokeWidth="1.8" />
          <polygon points="398,177 416,186 416,204 398,195" fill="#FFFFFF" stroke="#0B0B0C" strokeWidth="1.8" />

          <polygon points="308,160 332,172 332,190 308,178" fill="#0B0B0C" stroke="#0B0B0C" strokeWidth="1.8" />
          <polygon points="338,175 362,187 362,205 338,193" fill="#FFFFFF" stroke="#0B0B0C" strokeWidth="1.8" />
          <polygon points="368,190 392,202 392,220 368,208" fill="#F6B93B" stroke="#0B0B0C" strokeWidth="1.8" />
          <polygon points="398,205 416,214 416,232 398,223" fill="#E87A24" stroke="#0B0B0C" strokeWidth="1.8" />
        </g>

        {/* Bottom Horizon Band Accent along Divider */}
        <polygon points="290,224 430,294 430,302 290,232" fill="#DF4A26" />
      </g>

      {/* Coworking Desk Frame & Legs */}
      <g>
        {/* Desk Legs */}
        <line x1="216" y1="232" x2="216" y2="302" stroke="#0B0B0C" strokeWidth="5.5" strokeLinecap="round" />
        <line x1="324" y1="286" x2="324" y2="352" stroke="#0B0B0C" strokeWidth="5.5" strokeLinecap="round" />
        <line x1="374" y1="261" x2="374" y2="327" stroke="#27272A" strokeWidth="5" strokeLinecap="round" />
        <line x1="216" y1="282" x2="324" y2="336" stroke="#52525B" strokeWidth="2.5" />

        {/* Desk Tabletop Extrusion */}
        <polygon points="200,223 324,285 324,295 200,233" fill="#0B0B0C" />
        <polygon points="324,285 390,252 390,262 324,295" fill="#27272A" />

        {/* Desk Tabletop Surface */}
        <polygon
          points="266,190 390,252 324,285 200,223"
          fill="#FFFFFF"
          stroke="#0B0B0C"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />

        {/* Desk Mat under Laptop */}
        <polygon
          points="264,207 328,239 294,256 230,224"
          fill="#F4F4F5"
          stroke="#D4D4D8"
          strokeWidth="1.2"
        />
      </g>

      {/* Warm Light Cone from Architect Lamp */}
      <ellipse cx="268" cy="224" rx="28" ry="13" fill="#F6B93B" opacity="0.28" />

      {/* Architect Desk Lamp */}
      <g>
        <ellipse cx="256" cy="204" rx="9" ry="4.5" fill="#0B0B0C" />
        <polyline
          points="256,203 242,162 272,150"
          fill="none"
          stroke="#0B0B0C"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="242" cy="162" r="3" fill="#DF4A26" stroke="#0B0B0C" strokeWidth="1.2" />
        {/* Lamp shade */}
        <polygon points="266,146 282,154 275,166 259,158" fill="#0B0B0C" />
        <polygon points="260,158 275,166 271,168 258,161" fill="#F6B93B" />
      </g>

      {/* Open Laptop on Coworking Desk */}
      <g>
        {/* Laptop Base */}
        <polygon
          points="272,214 308,232 284,244 248,226"
          fill="#FFFFFF"
          stroke="#0B0B0C"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Keyboard Keys Area */}
        <polygon points="271,218 299,232 285,239 257,225" fill="#27272A" />

        {/* Upright Laptop Screen */}
        <polygon
          points="272,214 308,232 308,194 272,176"
          fill="#0B0B0C"
          stroke="#0B0B0C"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon points="275,211 305,226 305,196 275,181" fill="#FFFFFF" />
        {/* UI Bars inside Laptop Screen */}
        <polygon points="279,190 295,198 295,202 279,194" fill="#F6B93B" />
        <polygon points="279,198 301,209 301,213 279,202" fill="#DF4A26" />
        <polygon points="279,206 291,212 291,215 279,209" fill="#0B0B0C" />
      </g>

      {/* Notepad & Coffee Mug */}
      <g>
        {/* Notebook */}
        <polygon
          points="325,236 349,248 334,256 310,244"
          fill="#FFFFFF"
          stroke="#0B0B0C"
          strokeWidth="1.8"
        />
        <line x1="322" y1="242" x2="338" y2="250" stroke="#A1A1AA" strokeWidth="1.4" />

        {/* Vermilion Coffee Cup */}
        <path
          d="M342 246 v10 a7 3.5 0 0 0 14 0 v-10"
          fill="#DF4A26"
          stroke="#0B0B0C"
          strokeWidth="1.8"
        />
        <ellipse cx="349" cy="246" rx="7" ry="3.5" fill="#FFFFFF" stroke="#0B0B0C" strokeWidth="1.8" />
        <ellipse cx="349" cy="246" rx="4.5" ry="2" fill="#9C231B" />
      </g>

      {/* Ergonomic Swivel Office Chair */}
      <g>
        {/* Swivel 4-star Base */}
        <line x1="210" y1="340" x2="246" y2="358" stroke="#0B0B0C" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="244" y1="340" x2="212" y2="358" stroke="#0B0B0C" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="228" y1="312" x2="228" y2="349" stroke="#0B0B0C" strokeWidth="4.5" strokeLinecap="round" />

        {/* Seat Cushion */}
        <polygon points="200,301 232,317 232,324 200,308" fill="#0B0B0C" />
        <polygon points="232,317 260,303 260,310 232,324" fill="#27272A" />
        <polygon
          points="228,287 260,303 232,317 200,301"
          fill="#18181B"
          stroke="#0B0B0C"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Backrest Spine + White Ergonomic Frame */}
        <polygon
          points="196,252 228,268 228,312 196,296"
          fill="#FFFFFF"
          stroke="#0B0B0C"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <polygon points="196,252 203,248 235,264 228,268" fill="#0B0B0C" />
        <polygon points="228,268 235,264 235,308 228,312" fill="#27272A" />
        {/* Warm Horizon Lumbar Accent */}
        <polygon points="202,282 222,292 222,297 202,287" fill="#E87A24" />
      </g>

      {/* Floating Desk Status Tag */}
      <g transform="translate(106, 132)">
        <rect x="0" y="0" width="136" height="32" rx="6" fill="#FFFFFF" stroke="#0B0B0C" strokeWidth="2.2" />
        <circle cx="16" cy="16" r="4.5" fill="#DF4A26" />
        <text x="29" y="20" fill="#0B0B0C" fontSize="10.5" fontWeight="700" letterSpacing="0.06em">
          MEJA A-04 • AKTIF
        </text>
      </g>

      {/* Small Floating QR Check-In Token Badge */}
      <g transform="translate(122, 224)">
        <rect x="0" y="0" width="42" height="42" rx="8" fill="#0B0B0C" />
        <rect x="5" y="5" width="32" height="32" rx="5" fill="#FFFFFF" />
        <rect x="9" y="9" width="9" height="9" fill="#0B0B0C" />
        <rect x="24" y="9" width="9" height="9" fill="#DF4A26" />
        <rect x="9" y="24" width="9" height="9" fill="#0B0B0C" />
        <rect x="24" y="24" width="4" height="4" fill="#0B0B0C" />
        <rect x="29" y="29" width="4" height="4" fill="#0B0B0C" />
      </g>
    </svg>
  );
}

function WorkflowDialArtifact() {
  return (
    <svg
      viewBox="0 0 540 310"
      className="w-full max-w-[520px] h-auto mx-auto"
      role="img"
      aria-label="Diagram alur reservasi tiga tahap: kunci meja 10 menit, bayar atau pakai poin, dan cashback 10 persen"
    >
      {/* Dashed architectural frame */}
      <rect
        x="18"
        y="92"
        width="498"
        height="178"
        fill="none"
        stroke="#D4D4D8"
        strokeWidth="1.5"
        strokeDasharray="5 5"
      />

      {/* Stepped Isometric Warm Horizon Ribbon */}
      <g>
        <polygon points="18,125 270,125 320,152 18,152" fill="#F6B93B" />
        <polygon points="18,152 320,152 370,179 18,179" fill="#E87A24" />
        <polygon points="18,179 370,179 420,206 18,206" fill="#DF4A26" />
        <polygon points="18,206 420,206 470,233 18,233" fill="#9C231B" />
        {/* 3D ribbon edge drop on right */}
        <polygon points="470,233 470,270 320,270 270,233" fill="#7F1D1D" opacity="0.92" />
      </g>

      {/* Glass-look slanted plane over the ribbon (1 element per R-10 cap) */}
      <path
        d="M150 56 L360 120 Q374 125 374 140 L374 252 L144 176 L144 68 Q144 54 150 56 Z"
        fill="#FFFFFF"
        fillOpacity="0.86"
        stroke="#0B0B0C"
        strokeWidth="2"
      />

      {/* Vertical 3-Node Pill Control */}
      <g>
        <rect x="202" y="42" width="54" height="174" rx="27" fill="#0B0B0C" />
        <rect x="194" y="42" width="54" height="174" rx="27" fill="#FFFFFF" stroke="#0B0B0C" strokeWidth="2.5" />
        <circle cx="221" cy="74" r="16" fill="#F6B93B" stroke="#0B0B0C" strokeWidth="2" />
        <circle cx="221" cy="128" r="16" fill="#E87A24" stroke="#0B0B0C" strokeWidth="2" />
        <circle cx="221" cy="182" r="16" fill="#DF4A26" stroke="#0B0B0C" strokeWidth="2" />
      </g>

      {/* Real Grounded Numeric Pill Tags */}
      <g transform="translate(362, 130)">
        <rect x="0" y="0" width="96" height="32" rx="6" fill="#F6B93B" stroke="#0B0B0C" strokeWidth="2" />
        <text x="48" y="21" textAnchor="middle" fill="#0B0B0C" fontSize="13" fontWeight="800">
          10m Lock
        </text>
      </g>
      <g transform="translate(382, 178)">
        <rect x="0" y="0" width="96" height="32" rx="6" fill="#DF4A26" stroke="#0B0B0C" strokeWidth="2" />
        <text x="48" y="21" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="800">
          10% Poin
        </text>
      </g>
    </svg>
  );
}

const FACILITIES = [
  {
    icon: "clock",
    title: "08:00 - 24:00 WIB",
    desc: "Jam operasional panjang setiap hari untuk mendukung ritme kerja dan belajar.",
  },
  {
    icon: "wifi",
    title: "High Speed WiFi 1 Gbps",
    desc: "Koneksi fiber stabil untuk rapat daring, pengiriman berkas besar, dan riset.",
  },
  {
    icon: "print",
    title: "Print & Scan Corner",
    desc: "Layanan cetak dan pindai dokumen tersedia di area resepsionis coworking.",
  },
  {
    icon: "drink",
    title: "Free Coffee & Tea Bar",
    desc: "Air minum dan seduhan gratis yang dapat diisi ulang selama sesi berlangsung.",
  },
  {
    icon: "power",
    title: "Power Outlet Tiap Meja",
    desc: "Stopkontak listrik tersedia langsung di setiap unit meja individu maupun grup.",
  },
  {
    icon: "nosmoking",
    title: "No-Smoking Indoor",
    desc: "Seluruh area ruang dalam bebas asap rokok dengan sirkulasi udara bersih.",
  },
  {
    icon: "musholla",
    title: "Ruang Sholat",
    desc: "Musholla bersih dan tenang yang mudah diakses dari seluruh zona lantai.",
  },
  {
    icon: "ac",
    title: "Fresh AC & Smart Locker",
    desc: "Pendingin ruangan merata serta loker penyimpanan aman selama beraktivitas.",
  },
];

const DEFAULT_SPACE_TYPES = [
  {
    id: "individual-desk",
    categoryKey: "INDIVIDUAL_DESK",
    title: "Individual Desk",
    subtitle: "Meja individu menghadap dinding, dilengkapi lampu meja, stopkontak, dan WiFi 1 Gbps.",
    capacity: "1 Orang",
    defaultPrice: 5000,
    unitLabel: "/jam /orang",
    image: "/spaces/individual-desk.jpg",
  },
  {
    id: "group-desk",
    categoryKey: "GROUP_DESK",
    title: "Group Desk",
    subtitle: "Meja diskusi 4 kursi berhadapan dengan partisi rapi. Hitung biaya per kursi terpakai.",
    capacity: "1 - 4 Orang",
    defaultPrice: 5000,
    unitLabel: "/jam /orang",
    image: "/spaces/group-desk.jpg",
  },
];

const FAQ_ITEMS = [
  {
    q: "Apakah bisa memilih Individual Desk dan Group Desk dalam satu transaksi?",
    a: "Bisa. Anda bebas memadukan beberapa unit meja sekaligus lintas Lantai 1 dan Lantai 2 pada satu kode booking.",
  },
  {
    q: "Bagaimana cara kerja poin loyalitas dan penukaran saat checkout?",
    a: "Setiap transaksi lunas non-poin otomatis memberikan poin senilai 10% dalam Rupiah (1 Poin = Rp1). Saldo Poin Saya dapat dipakai untuk memotong tagihan atau membayar penuh.",
  },
  {
    q: "Berapa lama meja dikunci setelah saya menekan tombol pembayaran?",
    a: "Sistem mengunci slot meja pilihan Anda selama 10 menit agar tidak diambil pengguna lain sambil menunggu konfirmasi pembayaran QRIS atau Virtual Account.",
  },
  {
    q: "Apakah bukti transaksi dikirim setelah pembayaran berhasil?",
    a: "Ya. Begitu pembayaran berstatus PAID, invoice otomatis dikirim ke email akun Anda dan QR Check-In langsung tersedia di halaman Pesanan Saya.",
  },
  {
    q: "Bagaimana alur check-in saat tiba di Studyholic Tuban?",
    a: "Tunjukkan QR Check-In pada halaman detail pesanan (/pesanan/[code]) ke resepsionis atau sebutkan kode booking untuk dipindai di sistem Kasir.",
  },
];

export default function CoworkingLandingPage() {
  const { lang, localePath, t } = useLang();
  const isId = lang === "id";
  const liveBrand = useLiveBrand();
  const footerBrand = getFooterBrandDisplay(liveBrand);

  const [currentUser, setCurrentUser] = useState(null);
  const [userPoints, setUserPoints] = useState(0);
  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const fetchVenue = useCallback(async () => {
    const res = await fetch("/api/venue", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data?.success || !data?.venue) throw new Error("Data lokasi belum tersedia.");
    return data.venue;
  }, []);

  const loadVenueData = useCallback(() => {
    setLoading(true);
    setFetchError("");
    fetchVenue()
      .then((v) => setVenue(v))
      .catch(() => {
        setFetchError("Gagal memuat tarif terbaru dari server. Menampilkan tarif dasar standar.");
      })
      .finally(() => setLoading(false));
  }, [fetchVenue]);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active || typeof window === "undefined") return;
      const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        setCurrentUser(parsed);
        setUserPoints(Number(parsed?.pointsBalance || 0));
        fetch("/api/auth/profile", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((prof) => {
            if (active && prof?.success && prof?.profile) {
              setUserPoints(Number(prof.profile.points_balance || 0));
            }
          })
          .catch(() => {});
      } catch {
        // Ignore malformed local storage user payload
      }
    });

    fetchVenue()
      .then((v) => {
        if (active) setVenue(v);
      })
      .catch(() => {
        if (active) {
          setFetchError("Gagal memuat tarif terbaru dari server. Menampilkan tarif dasar standar.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchVenue]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

  const brandDisplay = String(liveBrand.brandName || BRAND.brandName || "TitikFokus").replace(
    /cin[eé]mora|workmora/gi,
    "TitikFokus"
  );
  const venueTitle = String(venue?.name || VENUE_PROFILE.name || "Studyholic Tuban");
  const venueAddress = String(venue?.address || VENUE_PROFILE.address);
  const venueHours = String(venue?.open_hours || VENUE_PROFILE.open_hours || "08:00 - 24:00 WIB");

  const displayedSpaces = useMemo(() => {
    const catPrices = venue?.category_prices || {};
    return DEFAULT_SPACE_TYPES.map((item) => {
      const dbPrice = Number(catPrices[item.categoryKey] ?? item.defaultPrice ?? 5000);
      return {
        ...item,
        href: "/ruang",
        priceLabel: formatRupiah(dbPrice),
      };
    });
  }, [venue]);

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-[#111111]">
      {/* TOP WHITE EDITORIAL HEADER */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
        <div className="mx-auto max-w-7xl flex items-center justify-between gap-3 px-4 sm:px-8 lg:px-12 py-3">
          <Link
            href={localePath("/")}
            className="flex items-center shrink-0 min-h-[44px] focus-visible:outline-2 focus-visible:outline-[#DF4A26] rounded"
          >
            <img
              src={liveBrand.logoUrl || BRAND.logoUrl || "/logo_selasar.png"}
              alt={brandDisplay}
              width={132}
              height={36}
              className="h-7 sm:h-9 w-auto"
            />
          </Link>

          <nav aria-label="Navigasi Utama" className="hidden lg:flex items-center gap-7 text-[11px] font-bold tracking-[0.08em] uppercase text-neutral-600">
            <a href="#model-reservasi" className="py-2 hover:text-[#111111] transition-colors">
              Alur Kerja
            </a>
            <a href="#pilihan-tempat" className="py-2 hover:text-[#111111] transition-colors">
              Pilihan Tempat
            </a>
            <a href="#fasilitas" className="py-2 hover:text-[#111111] transition-colors">
              Fasilitas
            </a>
            <a href="#sistem-poin" className="py-2 hover:text-[#111111] transition-colors">
              Sistem Poin
            </a>
            <a href="#faq" className="py-2 hover:text-[#111111] transition-colors">
              FAQ
            </a>
            <Link href={localePath("/lokasi")} className="py-2 hover:text-[#111111] transition-colors">
              Lokasi
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {currentUser ? (
              <div className="flex items-center gap-2">
                <Link
                  href={localePath("/pesanan")}
                  className="hidden sm:inline-flex items-center min-h-[44px] rounded border border-neutral-300 bg-white px-3.5 text-xs font-bold uppercase tracking-wider text-[#111111] hover:border-[#111111] transition-colors whitespace-nowrap"
                >
                  {t.myOrders}
                </Link>
                <UserAccountMenu user={currentUser} pointsBalance={userPoints} />
              </div>
            ) : (
              <Link
                href={localePath("/login")}
                className="hidden sm:inline-flex items-center min-h-[44px] px-3 text-xs font-bold uppercase tracking-wider text-neutral-700 hover:text-[#111111] transition-colors whitespace-nowrap"
              >
                {t.login}
              </Link>
            )}

            <Link
              href={localePath("/ruang")}
              className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] px-3.5 sm:px-5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0"
            >
              Booking Meja
            </Link>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileNavOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded border border-neutral-300 bg-white text-[#111111] hover:border-[#111111] transition-colors"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                {mobileNavOpen ? (
                  <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileNavOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Navigasi Mobile"
            className="lg:hidden border-t border-neutral-200 bg-white px-4 py-3 space-y-1"
          >
            {[
              { href: "#model-reservasi", label: "Alur Kerja", isAnchor: true },
              { href: "#pilihan-tempat", label: "Pilihan Tempat", isAnchor: true },
              { href: "#fasilitas", label: "Fasilitas", isAnchor: true },
              { href: "#sistem-poin", label: "Sistem Poin", isAnchor: true },
              { href: "#faq", label: "FAQ", isAnchor: true },
              { href: localePath("/lokasi"), label: "Lokasi Hub", isAnchor: false },
              ...(currentUser
                ? [{ href: localePath("/pesanan"), label: t.myOrders, isAnchor: false }]
                : [{ href: localePath("/login"), label: t.login, isAnchor: false }]),
            ].map((item) =>
              item.isAnchor ? (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="flex items-center min-h-[44px] px-2 text-sm font-semibold text-[#111111] border-b border-neutral-100 last:border-b-0"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="flex items-center min-h-[44px] px-2 text-sm font-semibold text-[#111111] border-b border-neutral-100 last:border-b-0"
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>
        )}
      </header>

      <main>
        {/* BAND 1: WHITE SPLIT HERO + ISOMETRIC DESK ARCHITECTURE */}
        <section className="bg-white pt-10 sm:pt-14 lg:pt-16 pb-4 lg:pb-0">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-end">
            <div className="lg:col-span-6 space-y-5 sm:space-y-6 lg:pb-14">
              <h1 className="font-['Playfair_Display',Georgia,serif] text-[2.25rem] sm:text-5xl lg:text-[3.4rem] font-semibold tracking-[-0.03em] text-[#111111] leading-[1.08]">
                {isId
                  ? "Dibangun untuk kerja fokus tanpa bentrok jadwal."
                  : "Built for focused work without schedule collisions."}
              </h1>

              <p className="max-w-xl text-sm sm:text-base text-neutral-600 leading-relaxed">
                {isId
                  ? `${brandDisplay} menyatukan denah meja Lantai 1 dan Lantai 2 di ${venueTitle}, penguncian slot 10 menit anti double booking, pembayaran QRIS atau poin, dan check-in QR instan.`
                  : `${brandDisplay} connects interactive floor plans at ${venueTitle} with 10-minute slot locks, digital payments, and QR check-in.`}
              </p>

              <div className="flex flex-wrap items-center gap-3 sm:gap-5 pt-1">
                <Link
                  href={localePath("/ruang")}
                  className="inline-flex items-center justify-center min-h-[46px] rounded bg-[#0B0B0C] px-6 text-xs font-bold uppercase tracking-[0.09em] text-white hover:bg-[#27272A] transition-colors"
                >
                  Booking Meja Sekarang
                </Link>
                <a
                  href="#pilihan-tempat"
                  className="inline-flex items-center justify-center min-h-[46px] px-3 text-xs font-bold uppercase tracking-[0.09em] text-[#111111] underline underline-offset-4 decoration-neutral-300 hover:decoration-[#111111] transition-colors"
                >
                  Lihat Pilihan Ruang
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroIsometricDeskArtifact />
            </div>
          </div>
        </section>

        {/* SIGNATURE 4-STRIPE RETRO HORIZON TRANSITION */}
        <HorizonBands />

        {/* BAND 2: DEEP OBSIDIAN HUB CAPABILITIES BAND (GROUNDED FACTS ONLY, NO FAKE LOGOS) */}
        <section className="bg-[#060608] text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-10 sm:py-12 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/15 pb-6">
              <p className="text-xs sm:text-sm font-medium text-neutral-300">
                <span className="font-bold text-white uppercase tracking-[0.12em]">
                  {venueTitle}
                </span>
                <span className="mx-2 text-neutral-500">·</span>
                <span>{venueAddress}</span>
              </p>
              <Link
                href={localePath("/lokasi")}
                className="inline-flex items-center min-h-[44px] text-xs font-bold uppercase tracking-[0.08em] text-[#F6B93B] hover:text-white transition-colors shrink-0"
              >
                Detail Lokasi &amp; Lantai
              </Link>
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-neutral-400">
                  Operasional Terintegrasi Dalam Satu Sistem
                </p>
                <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-sm sm:text-base font-bold text-white tabular-nums">
                  <span>{venueHours}</span>
                  <span className="text-neutral-500">/</span>
                  <span>Lantai 1 &amp; Lantai 2</span>
                  <span className="text-neutral-500">/</span>
                  <span>Wi-Fi Fiber 1 Gbps</span>
                  <span className="text-neutral-500">/</span>
                  <span>QRIS &amp; VA PayBridge</span>
                  <span className="text-neutral-500">/</span>
                  <span className="text-[#F59E0B]">Cashback Poin 10%</span>
                </div>
              </div>

              <a
                href="#model-reservasi"
                aria-label="Gulir ke bagian alur reservasi"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/5 text-white hover:bg-white hover:text-[#060608] transition-colors shrink-0"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m0 0l-5-5m5 5l5-5" />
                </svg>
              </a>
            </div>
          </div>
        </section>

        {/* BAND 3: ASYMMETRIC SPLIT WORKFLOW (MATCHING REFERENCE SECOND WHITE SECTION) */}
        <section id="model-reservasi" className="bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <WorkflowDialArtifact />
            </div>

            <div className="lg:col-span-6 space-y-5">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-[-0.025em] text-[#111111] leading-[1.12]">
                Kebanyakan tempat hanya menyewakan kursi. TitikFokus menyatukan semuanya.
              </h2>

              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-xl">
                Pilih tanggal, jam mulai, dan unit meja pada denah interaktif. Sistem mengunci slot selama 10 menit,
                menerima pembayaran QRIS, Virtual Account, atau Poin Rupiah, mengirim invoice ke email Anda, dan
                menghasilkan QR Check-In siap pindai.
              </p>

              <div className="pt-2">
                <Link
                  href={localePath("/ruang")}
                  className="inline-flex items-center justify-center min-h-[46px] rounded bg-[#0B0B0C] px-6 text-xs font-bold uppercase tracking-[0.09em] text-white hover:bg-[#27272A] transition-colors"
                >
                  Cek Ketersediaan Meja
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* BOTTOM HORIZON ACCENT BAR MATCHING REFERENCE TRANSITION */}
        <HorizonBands />

        {/* BAND 4: PILIHAN TEMPAT & TARIF REAL-TIME (WITH LOADING / ERROR / EMPTY STATES PER R-27) */}
        <section id="pilihan-tempat" className="bg-[#FAFAFA] border-b border-neutral-200 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111]">
                  Pilihan Tempat di {venueTitle}
                </h2>
                <p className="text-sm sm:text-base text-neutral-600 max-w-xl">
                  Tarif dasar berlaku flat setiap hari tanpa biaya tambahan akhir pekan.
                </p>
              </div>

              <Link
                href={localePath("/ruang")}
                className="inline-flex items-center min-h-[44px] text-xs font-bold uppercase tracking-[0.08em] text-[#111111] underline underline-offset-4 decoration-neutral-400 hover:decoration-[#111111]"
              >
                Buka Denah Interaktif
              </Link>
            </div>

            {fetchError && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded border border-amber-700/30 bg-amber-50 px-4 py-3 text-sm text-amber-950"
              >
                <span>{fetchError}</span>
                <button
                  type="button"
                  onClick={loadVenueData}
                  className="inline-flex items-center justify-center min-h-[40px] rounded bg-[#0B0B0C] px-4 text-xs font-bold text-white hover:bg-[#27272A] shrink-0"
                >
                  Muat Ulang
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8" aria-label="Memuat daftar pilihan tempat">
                {[0, 1].map((idx) => (
                  <div key={idx} className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 space-y-4">
                    <div className="aspect-[4/3] w-full bg-neutral-200 animate-pulse rounded" />
                    <div className="h-5 w-1/2 bg-neutral-200 animate-pulse rounded" />
                    <div className="h-4 w-full bg-neutral-100 animate-pulse rounded" />
                  </div>
                ))}
              </div>
            ) : displayedSpaces.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center space-y-3">
                <p className="text-base font-bold text-[#111111]">Belum ada kategori meja tersedia saat ini.</p>
                <p className="text-sm text-neutral-600">Silakan muat ulang halaman atau hubungi resepsionis {venueTitle}.</p>
                <button
                  type="button"
                  onClick={loadVenueData}
                  className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] px-5 text-xs font-bold uppercase tracking-wider text-white"
                >
                  Muat Ulang
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {displayedSpaces.map((sp) => (
                  <article
                    key={sp.id}
                    className="group flex flex-col justify-between rounded-xl border border-dashed border-neutral-300 bg-white p-4 sm:p-5 hover:border-[#111111] transition-colors"
                  >
                    <div>
                      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-neutral-100 border border-neutral-200">
                        <img
                          src={sp.image}
                          alt={`${sp.title} di ${venueTitle}`}
                          width={800}
                          height={600}
                          loading="lazy"
                          className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                        <span className="absolute top-3 left-3 rounded bg-[#0B0B0C] px-2.5 py-1 text-xs font-bold text-white tabular-nums">
                          {sp.capacity}
                        </span>
                      </div>

                      <div className="pt-5 pb-4 space-y-2">
                        <h3 className="text-xl font-bold text-[#111111]">{sp.title}</h3>
                        <p className="text-sm text-neutral-600 leading-relaxed">{sp.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-neutral-200 pt-4">
                      <div className="tabular-nums">
                        <span className="text-lg font-extrabold text-[#111111]">{sp.priceLabel}</span>
                        <span className="ml-1 text-xs font-medium text-neutral-600">{sp.unitLabel}</span>
                      </div>
                      <Link
                        href={localePath(sp.href)}
                        className="inline-flex items-center justify-center min-h-[44px] rounded bg-[#0B0B0C] px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#DF4A26] transition-colors"
                      >
                        Pilih Meja
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* BAND 5: FASILITAS LEDGER ON WHITE */}
        <section id="fasilitas" className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-24">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111] leading-tight">
                Fasilitas Sudah Termasuk Tarif
              </h2>
              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                Seluruh fasilitas pendukung produktivitas di {venueTitle} tersedia tanpa biaya tambahan tersembunyi.
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 divide-y divide-neutral-200 border-t border-b border-neutral-200">
              {FACILITIES.map((fac) => (
                <div key={fac.title} className="py-5 flex items-start gap-4">
                  <span className="mt-0.5 text-[#C2410C] shrink-0">
                    <FacilityIcon name={fac.icon} className="h-6 w-6" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#111111] tabular-nums">{fac.title}</h3>
                    <p className="text-sm text-neutral-600 leading-relaxed">{fac.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BAND 5B: ASYMMETRIC DASHED CAPABILITY GRID WITH STEPPED HORIZON RIBBON (REFERENCE PAGE 2) */}
        <section className="bg-white border-t border-neutral-200 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111] leading-tight">
                Bedanya bukan sekadar sewa meja. Kepastian slot terjaga penuh.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Featured Wide Left Top Card with Stepped Horizon Stripe */}
              <div className="lg:col-span-7 relative overflow-hidden rounded-xl border border-dashed border-neutral-300 bg-white p-6 sm:p-8 flex flex-col justify-between min-h-[220px]">
                <div className="max-w-md space-y-2 pb-12">
                  <h3 className="text-lg font-bold text-[#111111]">Antisipasi Double Booking</h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    Begitu meja dipilih pada denah Lantai 1 atau Lantai 2, slot otomatis dikunci sementara selama 10 menit hingga pembayaran selesai.
                  </p>
                </div>
                <svg
                  viewBox="0 0 600 90"
                  preserveAspectRatio="none"
                  className="absolute inset-x-0 bottom-0 w-full h-16 sm:h-20 pointer-events-none"
                  aria-hidden="true"
                >
                  <polygon points="0,38 415,38 515,0 600,0 600,14 522,14 422,52 0,52" fill="#F6B93B" />
                  <polygon points="0,52 422,52 522,14 600,14 600,28 529,28 429,66 0,66" fill="#E87A24" />
                  <polygon points="0,66 429,66 529,28 600,28 600,42 536,42 436,80 0,80" fill="#DF4A26" />
                  <polygon points="0,80 436,80 536,42 600,42 600,90 0,90" fill="#9C231B" />
                </svg>
              </div>

              {/* Top Right Narrow Dashed Card */}
              <div className="lg:col-span-5 rounded-xl border border-dashed border-neutral-300 bg-white p-6 sm:p-8 flex flex-col justify-between min-h-[220px]">
                <h3 className="text-lg font-bold text-[#111111]">Satu Pintu Reservasi &amp; Kasir</h3>
                <p className="text-sm text-neutral-600 leading-relaxed pt-8">
                  Pemesanan online pelanggan dan transaksi walk-in resepsionis membaca basis data yang sama secara real-time.
                </p>
              </div>

              {/* Bottom Left Narrow Dashed Card */}
              <div className="lg:col-span-5 rounded-xl border border-dashed border-neutral-300 bg-white p-6 sm:p-8 flex flex-col justify-between min-h-[190px]">
                <h3 className="text-lg font-bold text-[#111111]">Invoice Otomatis ke Email</h3>
                <p className="text-sm text-neutral-600 leading-relaxed pt-6">
                  Setiap pembayaran lunas langsung mengirimkan rincian transaksi resmi ke alamat email akun dan mengaktifkan QR Check-In.
                </p>
              </div>

              {/* Bottom Right Wide Dashed Card */}
              <div className="lg:col-span-7 rounded-xl border border-dashed border-neutral-300 bg-white p-6 sm:p-8 flex flex-col justify-between min-h-[190px]">
                <h3 className="text-lg font-bold text-[#111111]">Tarif Flat Transparan Sepanjang Minggu</h3>
                <p className="text-sm text-neutral-600 leading-relaxed pt-6 max-w-xl">
                  Harga sewa per jam tetap sama antara hari kerja dan akhir pekan, lengkap dengan akses Wi-Fi 1 Gbps, Coffee &amp; Tea Bar, dan Print Corner.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 6: SISTEM POIN ON OBSIDIAN BLACK */}
        <section id="sistem-poin" className="bg-[#060608] text-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-semibold tracking-[-0.02em] text-white leading-tight">
                Nugas Rutin Lebih Hemat Dengan Poin Rupiah
              </h2>
              <p className="text-sm sm:text-base text-neutral-300 leading-relaxed max-w-md">
                Setiap pembayaran non-poin langsung masuk ke saldo akun sebagai poin bernilai Rupiah (1 Poin = Rp1).
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="border border-white/15 bg-white/[0.03] p-6 rounded space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B] tabular-nums">
                  Cashback 10% Otomatis
                </p>
                <h3 className="text-lg font-bold text-white">Kumpulkan Setiap Transaksi Lunas</h3>
                <p className="text-sm text-neutral-300 leading-relaxed">
                  Ketika pembayaran QRIS atau Virtual Account berstatus lunas, sistem otomatis mencatat bonus 10% pada riwayat poin akun Anda.
                </p>
              </div>

              <div className="border border-white/15 bg-white/[0.03] p-6 rounded space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                  Potongan Fleksibel
                </p>
                <h3 className="text-lg font-bold text-white">Pakai Poin Saya Saat Checkout</h3>
                <p className="text-sm text-neutral-300 leading-relaxed">
                  Aktifkan opsi Pakai Poin Saya di halaman pembayaran untuk memotong sebagian biaya sewa atau membayar penuh jika saldo mencukupi.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 7: FAQ ON WHITE */}
        <section id="faq" className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-2.5">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#111111] leading-tight">
                Pertanyaan Umum Reservasi
              </h2>
              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                Aturan pemesanan meja, penguncian slot 10 menit, dan pembayaran di {venueTitle}.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-neutral-200 border-t border-b border-neutral-200">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-3">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      className="flex w-full min-h-[44px] items-center justify-between gap-4 py-2 text-left rounded focus-visible:outline-2 focus-visible:outline-[#DF4A26]"
                      aria-expanded={isOpen}
                    >
                      <span className="text-sm sm:text-base font-bold text-[#111111]">{item.q}</span>
                      <span className="text-lg font-bold text-neutral-600 shrink-0" aria-hidden="true">
                        {isOpen ? "-" : "+"}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="pb-3 pt-1 text-sm text-neutral-600 leading-relaxed pr-6">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* CLEAN FOOTER */}
      <footer className="bg-white border-t border-neutral-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-sm text-neutral-600">
          <div className="space-y-1">
            <p className="font-bold text-[#111111]">{brandDisplay}</p>
            <p>
              {venueTitle} · {venueAddress}
            </p>
            <p>{footerBrand.copyright}</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-semibold text-[#111111]">
            <Link href={localePath("/lokasi")} className="inline-flex items-center min-h-[44px] hover:underline">
              Lokasi
            </Link>
            <Link href={localePath("/ruang")} className="inline-flex items-center min-h-[44px] hover:underline">
              Booking Meja
            </Link>
            <Link href={localePath("/pusat-bantuan")} className="inline-flex items-center min-h-[44px] hover:underline">
              {t.helpCenter}
            </Link>
            <Link href={localePath("/syarat-penggunaan")} className="inline-flex items-center min-h-[44px] hover:underline">
              {t.terms}
            </Link>
            <Link href={localePath("/kebijakan-privasi")} className="inline-flex items-center min-h-[44px] hover:underline">
              {t.privacyPolicy}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
