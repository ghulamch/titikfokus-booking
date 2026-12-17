import fs from "fs/promises";
import path from "path";
import ExcelJS from "exceljs";

const DEFAULT_BRAND = {
  brandName: "Selasar",
  accentColor: "#DF4A26",
  primaryTeal: "#0B0B0C",
};

const BRAND_PATH = path.join(process.cwd(), "src", "config", "brand.json");
const FONT_FAMILY = "Segoe UI";

async function loadLiveBrand() {
  try {
    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    return { ...DEFAULT_BRAND, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_BRAND;
  }
}

function hexToArgb(hex, fallback = "0B1F44") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `FF${clean.toUpperCase()}`;
  return `FF${fallback}`;
}

function mixArgb(hex, whiteRatio = 0.9) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "FFF1F5F9";
  const r = Math.round(parseInt(clean.slice(0, 2), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  const g = Math.round(parseInt(clean.slice(2, 4), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  const b = Math.round(parseInt(clean.slice(4, 6), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  return `FF${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function buildTheme(brand) {
  const primaryHex = brand.primaryTeal || "#0B1F44";
  const accentHex = brand.accentColor || "#B87355";
  return {
    brandTitle: brand.brandName || "Cinémora",
    primary: hexToArgb(primaryHex, "0B1F44"),
    primarySoft: mixArgb(primaryHex, 0.94),
    accent: hexToArgb(accentHex, "B87355"),
    accentSoft: mixArgb(accentHex, 0.92),
    white: "FFFFFFFF",
    zebra: "FFF8FAFC",
    surface: "FFF1F5F9",
    border: "FFE2E8F0",
    borderStrong: "FFCBD5E1",
    ink: "FF0F172A",
    inkMuted: "FF475569",
    inkSubtle: "FF64748B",
    inkFaint: "FF94A3B8",
  };
}

const STATUS_STYLES = {
  CONFIRMED: { fill: "FFECFDF5", font: "FF065F46", label: "TERKONFIRMASI" },
  CHECKED_IN: { fill: "FFECFDF5", font: "FF065F46", label: "SUDAH CHECK-IN" },
  NO_SHOW: { fill: "FFFFF1F2", font: "FF9F1239", label: "NO-SHOW" },
  ACTIVE: { fill: "FFECFDF5", font: "FF065F46", label: "AKTIF" },
  AKTIF: { fill: "FFECFDF5", font: "FF065F46", label: "AKTIF" },
  INACTIVE: { fill: "FFFFF1F2", font: "FF9F1239", label: "NONAKTIF" },
  NONAKTIF: { fill: "FFFFF1F2", font: "FF9F1239", label: "NONAKTIF" },
  PAID: { fill: "FFECFDF5", font: "FF065F46", label: "LUNAS" },
  LUNAS: { fill: "FFECFDF5", font: "FF065F46", label: "LUNAS" },
  OPEN: { fill: "FFECFDF5", font: "FF065F46", label: "OPEN" },
  NOW_SHOWING: { fill: "FFECFDF5", font: "FF065F46", label: "Aktif" },
  "SUDAH CHECK-IN": { fill: "FFECFDF5", font: "FF065F46", label: "SUDAH CHECK-IN" },
  "SUDAH CHECK-IN / LUNAS": { fill: "FFECFDF5", font: "FF065F46", label: "SUDAH CHECK-IN / LUNAS" },
  TERVERIFIKASI: { fill: "FFECFDF5", font: "FF065F46", label: "TERVERIFIKASI" },
  PENDING: { fill: "FFFFFBEB", font: "FF92400E", label: "MENUNGGU" },
  MENUNGGU: { fill: "FFFFFBEB", font: "FF92400E", label: "MENUNGGU" },
  ADVANCE: { fill: "FFFFFBEB", font: "FF92400E", label: "Segera" },
  ADVANCE_TICKET: { fill: "FFFFFBEB", font: "FF92400E", label: "Segera" },
  UPCOMING: { fill: "FFFFFBEB", font: "FF92400E", label: "Segera Hadir" },
  CANCELLED: { fill: "FFFFF1F2", font: "FF9F1239", label: "BATAL" },
  EXPIRED: { fill: "FFFFF1F2", font: "FF9F1239", label: "KADALUARSA" },
  BATAL: { fill: "FFFFF1F2", font: "FF9F1239", label: "BATAL" },
  CLOSED: { fill: "FFFFF1F2", font: "FF9F1239", label: "CLOSED" },
  ADMIN: { fill: "FFF5F3FF", font: "FF5B21B6", label: "Admin" },
  OFFICER: { fill: "FFFFFBEB", font: "FF92400E", label: "Staf" },
  KASIR: { fill: "FFEFF6FF", font: "FF1D4ED8", label: "Kasir" },
  USER: { fill: "FFF1F5F9", font: "FF334155", label: "Member" },
  INSERT: { fill: "FFECFDF5", font: "FF065F46", label: "INSERT" },
  UPDATE: { fill: "FFFFFBEB", font: "FF92400E", label: "UPDATE" },
  DELETE: { fill: "FFFFF1F2", font: "FF9F1239", label: "DELETE" },
  SCHEDULE_DELETED: { fill: "FFFFF1F2", font: "FF9F1239", label: "SCHEDULE_DELETED" },
  TICKET_CHECK_IN: { fill: "FFECFDF5", font: "FF065F46", label: "TICKET_CHECK_IN" },
};

function sanitizeCell(val) {
  if (typeof val !== "string") return val;
  if (/^[=+\-@\t\r]/.test(val)) return `'${val}`;
  return val;
}

function getColLetter(colNumber) {
  let num = colNumber;
  let str = "";
  while (num > 0) {
    const rem = (num - 1) % 26;
    str = String.fromCharCode(65 + rem) + str;
    num = Math.floor((num - 1) / 26);
  }
  return str;
}

function formatPrintedAt() {
  return `${new Date().toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
}

function estimateDisplayLength(val, col) {
  if (val === null || val === undefined) return 1;
  if (typeof val === "object" && typeof val.formula === "string") {
    return col.numFmt?.includes("Rp") ? 18 : 12;
  }
  if (typeof val === "number") {
    const formatted = col.numFmt?.includes("Rp")
      ? `Rp ${Math.round(val).toLocaleString("id-ID")}`
      : Math.round(val).toLocaleString("id-ID");
    return formatted.length;
  }
  return String(val).length;
}

function computeAutoWidths(columns, rows) {
  const colLetHelper = (key) => {
    const idx = columns.findIndex((c) => c.key === key);
    return idx >= 0 ? getColLetter(2 + idx) : "B";
  };
  return columns.map((col) => {
    const headerLen = String(col.header || "").length + 5; // reserve space for AutoFilter arrow
    let maxDataLen = 0;
    for (let i = 0; i < rows.length; i += 1) {
      const raw = typeof col.value === "function" ? col.value(rows[i], i, 10 + i, colLetHelper) : rows[i][col.key];
      let display = raw;
      if (col.statusBadge) {
        const key = String(raw || "").trim().toUpperCase();
        display = STATUS_STYLES[key]?.label || raw;
      }
      const len = estimateDisplayLength(display, col);
      if (len > maxDataLen) maxDataLen = len;
    }
    const baseMin = col.minWidth || 8;
    const baseMax = col.maxWidth || 44;
    const desired = Math.max(col.width || 10, headerLen, maxDataLen + 3);
    return Math.min(baseMax, Math.max(baseMin, desired));
  });
}

function buildStyledSheet(
  wb,
  theme,
  {
    sheetName,
    reportTitle,
    subtitle = "Laporan Operasional Resmi",
    filterSummary = "Semua Data",
    exportedBy = "Admin",
    kpis = [],
    columns = [],
    rows = [],
    footerLabelSpan = 2,
    footerBuilder = null,
  }
) {
  const dataColCount = Math.max(columns.length, 4);
  const startCol = 2; // Column B (Column A is clean 3-unit outer margin)
  const endCol = startCol + dataColCount - 1;
  const startLet = getColLetter(startCol);
  const endLet = getColLetter(endCol);

  const ws = wb.addWorksheet(sheetName.slice(0, 31), {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: dataColCount >= 7 ? "landscape" : "portrait",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });

  // Column A gutter + auto-fitted data columns
  const autoWidths = computeAutoWidths(columns, rows);
  ws.columns = [{ width: 3 }, ...autoWidths.map((w) => ({ width: w }))];

  // Top breathing space
  ws.getRow(1).height = 10;

  // Row 2: Clean Executive Brand Title Banner
  ws.mergeCells(`${startLet}2:${endLet}2`);
  ws.getRow(2).height = 36;
  const titleCell = ws.getCell(`${startLet}2`);
  titleCell.value = `${theme.brandTitle.toUpperCase()}   |   ${reportTitle.toUpperCase()}`;
  titleCell.font = { name: FONT_FAMILY, size: 13.5, bold: true, color: { argb: theme.white } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.primary } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // Row 3: Crisp 4pt Accent Stripe
  ws.mergeCells(`${startLet}3:${endLet}3`);
  ws.getRow(3).height = 5;
  ws.getCell(`${startLet}3`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.accent } };

  // Row 4: Subtitle + Print Metadata
  const metaSplitCol = startCol + Math.max(1, Math.floor(dataColCount * 0.62)) - 1;
  const metaSplitLet = getColLetter(metaSplitCol);
  const metaRightStartLet = getColLetter(metaSplitCol + 1);

  ws.mergeCells(`${startLet}4:${metaSplitLet}4`);
  ws.getRow(4).height = 24;
  const subCell = ws.getCell(`${startLet}4`);
  subCell.value = subtitle;
  subCell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: theme.ink } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.zebra } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  if (metaSplitCol < endCol) {
    ws.mergeCells(`${metaRightStartLet}4:${endLet}4`);
  }
  const printedCell = ws.getCell(`${metaRightStartLet}4`);
  printedCell.value = `Dicetak: ${formatPrintedAt()}  •  ${sanitizeCell(exportedBy)}`;
  printedCell.font = { name: FONT_FAMILY, size: 8.5, italic: true, color: { argb: theme.inkSubtle } };
  printedCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.zebra } };
  printedCell.alignment = { vertical: "middle", horizontal: "right", indent: 1 };

  // Row 5: Active Filters Pill Row
  ws.mergeCells(`${startLet}5:${endLet}5`);
  ws.getRow(5).height = 22;
  const filterCell = ws.getCell(`${startLet}5`);
  filterCell.value = `Filter Aktif:  ${sanitizeCell(filterSummary)}`;
  filterCell.font = { name: FONT_FAMILY, size: 9, color: { argb: theme.inkMuted } };
  filterCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.surface } };
  filterCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  for (let c = startCol; c <= endCol; c += 1) {
    ws.getRow(5).getCell(c).border = {
      bottom: { style: "thin", color: { argb: theme.borderStrong } },
    };
  }

  let currentRowIdx = 6;

  // Separated KPI Cards Strip (with distinct white cards + top accent borders)
  if (kpis.length > 0) {
    ws.getRow(currentRowIdx).height = 10;
    currentRowIdx += 1;

    const labelRow = ws.getRow(currentRowIdx);
    const valueRow = ws.getRow(currentRowIdx + 1);
    labelRow.height = 18;
    valueRow.height = 28;

    const span = Math.max(1, Math.floor(dataColCount / kpis.length));
    kpis.forEach((kpi, idx) => {
      const cStart = startCol + idx * span;
      const cEnd = idx === kpis.length - 1 ? endCol : Math.min(endCol, cStart + span - 1);
      if (cStart > endCol) return;

      // Leave 1 thin visual divider look via borders; merge card cells cleanly
      const sLet = getColLetter(cStart);
      const eLet = getColLetter(cEnd);
      if (cEnd > cStart) {
        ws.mergeCells(`${sLet}${currentRowIdx}:${eLet}${currentRowIdx}`);
        ws.mergeCells(`${sLet}${currentRowIdx + 1}:${eLet}${currentRowIdx + 1}`);
      }

      const lCell = ws.getCell(`${sLet}${currentRowIdx}`);
      lCell.value = kpi.label.toUpperCase();
      lCell.font = { name: FONT_FAMILY, size: 8, bold: true, color: { argb: theme.inkSubtle } };
      lCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: kpi.accent ? theme.accentSoft : theme.zebra },
      };
      lCell.alignment = { vertical: "bottom", horizontal: "left", indent: 1 };

      const vCell = ws.getCell(`${sLet}${currentRowIdx + 1}`);
      vCell.value = sanitizeCell(kpi.value);
      vCell.font = {
        name: FONT_FAMILY,
        size: 13,
        bold: true,
        color: { argb: kpi.accent ? theme.accent : theme.primary },
      };
      if (kpi.numFmt) vCell.numFmt = kpi.numFmt;
      vCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: kpi.accent ? theme.accentSoft : theme.white },
      };
      vCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

      const accentBorder = { style: "medium", color: { argb: kpi.accent ? theme.accent : theme.primary } };
      const cardBorder = { style: "thin", color: { argb: theme.borderStrong } };

      for (let c = cStart; c <= cEnd; c += 1) {
        labelRow.getCell(c).border = {
          top: accentBorder,
          left: c === cStart ? cardBorder : undefined,
          right: c === cEnd ? cardBorder : undefined,
        };
        valueRow.getCell(c).border = {
          bottom: cardBorder,
          left: c === cStart ? cardBorder : undefined,
          right: c === cEnd ? cardBorder : undefined,
        };
      }
    });

    currentRowIdx += 2;
  }

  ws.getRow(currentRowIdx).height = 12;
  currentRowIdx += 1;

  // Table Header Row
  const headerRowIdx = currentRowIdx;
  const headerRow = ws.getRow(headerRowIdx);
  headerRow.height = 30;
  columns.forEach((col, cIdx) => {
    const cell = headerRow.getCell(startCol + cIdx);
    cell.value = col.header;
    cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: theme.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.primary } };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.headerAlign || col.align || "left",
      wrapText: true,
      indent: (col.headerAlign || col.align || "left") === "left" ? 1 : 0,
    };
    cell.border = {
      top: { style: "thin", color: { argb: theme.primary } },
      bottom: { style: "medium", color: { argb: theme.accent } },
      left: { style: "thin", color: { argb: "FF1E3A6E" } },
      right: { style: "thin", color: { argb: "FF1E3A6E" } },
    };
  });

  ws.views = [{ state: "frozen", ySplit: headerRowIdx, showGridLines: false }];
  ws.autoFilter = {
    from: { row: headerRowIdx, column: startCol },
    to: { row: headerRowIdx, column: endCol },
  };

  currentRowIdx += 1;
  const firstDataRowIdx = currentRowIdx;

  // Data Rows (minimalist horizontal dividers + crisp typography)
  rows.forEach((rowObj, rIdx) => {
    const row = ws.getRow(currentRowIdx);
    row.height = 24;
    const rowFill = rIdx % 2 === 1 ? theme.zebra : theme.white;

    columns.forEach((col, cIdx) => {
      const cell = row.getCell(startCol + cIdx);
      const rawVal =
        typeof col.value === "function"
          ? col.value(rowObj, rIdx, currentRowIdx, (key) => {
              const idx = columns.findIndex((c) => c.key === key);
              return idx >= 0 ? getColLetter(startCol + idx) : startLet;
            })
          : rowObj[col.key];
      const isFormulaObj =
        rawVal && typeof rawVal === "object" && !Array.isArray(rawVal) && typeof rawVal.formula === "string";
      const val = isFormulaObj ? rawVal : sanitizeCell(rawVal);

      if (col.statusBadge) {
        const key = String(val || "").trim().toUpperCase();
        const badge = STATUS_STYLES[key];
        cell.value = badge ? badge.label : val || "-";
        cell.font = {
          name: FONT_FAMILY,
          size: 9,
          bold: true,
          color: { argb: badge ? badge.font : theme.inkMuted },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: badge ? badge.fill : rowFill },
        };
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else {
        cell.value = isFormulaObj ? { formula: rawVal.formula } : val ?? "-";
        cell.font = {
          name: FONT_FAMILY,
          size: 9.5,
          bold: Boolean(col.bold),
          color: { argb: col.muted ? theme.inkMuted : theme.ink },
        };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowFill } };
        cell.alignment = {
          vertical: "middle",
          horizontal: col.align || "left",
          wrapText: Boolean(col.wrap),
          indent: (col.align || "left") === "left" ? 1 : 0,
        };
        if (col.numFmt) cell.numFmt = col.numFmt;
      }

      cell.border = {
        bottom: { style: "thin", color: { argb: theme.border } },
        left: cIdx === 0 ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
        right: cIdx === columns.length - 1 ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
      };
    });

    currentRowIdx += 1;
  });

  const lastDataRowIdx = currentRowIdx - 1;

  // Summary Footer Row (merged label span so "TOTAL RINGKASAN" never clips!)
  if (footerBuilder && rows.length > 0) {
    const footerRow = ws.getRow(currentRowIdx);
    footerRow.height = 28;
    const footerCells = footerBuilder({
      firstDataRowIdx,
      lastDataRowIdx,
      footerRowIdx: currentRowIdx,
      colLetterForKey: (key) => {
        const idx = columns.findIndex((c) => c.key === key);
        return idx >= 0 ? getColLetter(startCol + idx) : startLet;
      },
    });

    if (footerLabelSpan > 1 && dataColCount >= footerLabelSpan) {
      const spanEndLet = getColLetter(startCol + footerLabelSpan - 1);
      ws.mergeCells(`${startLet}${currentRowIdx}:${spanEndLet}${currentRowIdx}`);
    }

    columns.forEach((col, cIdx) => {
      const cell = footerRow.getCell(startCol + cIdx);
      const spec = footerCells[col.key];
      if (cIdx === 0 && footerCells.__label) {
        cell.value = footerCells.__label;
      } else if (cIdx > 0 && cIdx < footerLabelSpan && footerCells.__label) {
        // merged into start cell
      } else if (spec && typeof spec.formula === "string") {
        cell.value = { formula: spec.formula };
      } else {
        cell.value = spec && spec.value !== undefined ? spec.value : "";
      }
      cell.font = {
        name: FONT_FAMILY,
        size: 10,
        bold: true,
        color: { argb: spec?.accent ? theme.accent : theme.primary },
      };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: theme.surface } };
      cell.alignment = {
        vertical: "middle",
        horizontal: cIdx === 0 && footerCells.__label ? "left" : spec?.align || col.align || "left",
        indent: (cIdx === 0 && footerCells.__label ? "left" : spec?.align || col.align || "left") === "left" ? 1 : 0,
      };
      if (spec?.numFmt || ((spec?.value !== undefined || spec?.formula !== undefined) && col.numFmt)) {
        cell.numFmt = spec?.numFmt || col.numFmt;
      }
      cell.border = {
        top: { style: "medium", color: { argb: theme.primary } },
        bottom: { style: "double", color: { argb: theme.primary } },
        left: cIdx === 0 ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
        right: cIdx === columns.length - 1 ? { style: "thin", color: { argb: theme.borderStrong } } : undefined,
      };
    });

    currentRowIdx += 1;
  }

  // Subtle footer attribution line
  currentRowIdx += 1;
  ws.mergeCells(`${startLet}${currentRowIdx}:${endLet}${currentRowIdx}`);
  ws.getRow(currentRowIdx).height = 18;
  const noteCell = ws.getCell(`${startLet}${currentRowIdx}`);
  noteCell.value = `Dokumen ini dihasilkan otomatis oleh sistem ${theme.brandTitle}  •  Data sesuai filter aktif pada panel admin.`;
  noteCell.font = { name: FONT_FAMILY, size: 8.5, italic: true, color: { argb: theme.inkFaint } };
  noteCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  return ws;
}

export async function buildExcelBuffer(type, rows = [], options = {}) {
  const brand = await loadLiveBrand();
  const theme = buildTheme(brand);
  const wb = new ExcelJS.Workbook();
  wb.creator = theme.brandTitle;
  wb.created = new Date();

  if (type === "transactions") {
    const {
      cinemaName = "Semua Lantai",
      dateRange = "",
      statusFilter = "Semua Status",
      searchQuery = "",
      exportedBy = "Admin",
      meta = null,
    } = options;

    const paidRows = rows.filter((t) => (t.booking_status || t.status) === "PAID");
    const pendingRows = rows.filter((t) => (t.booking_status || t.status) === "PENDING");
    const paidRevenue =
      meta?.totalRevenue ??
      paidRows.reduce((sum, t) => sum + Number(t.total_amount ?? t.total_price ?? t.amount_paid ?? 0), 0);
    const paidDesks = paidRows.reduce((sum, t) => sum + Number(t.total_desks ?? t.total_tickets ?? 0), 0);

    const filterParts = [
      dateRange ? `Periode: ${dateRange}` : null,
      `Lantai: ${cinemaName}`,
      `Status: ${statusFilter}`,
      searchQuery ? `Cari: "${searchQuery}"` : null,
    ].filter(Boolean);

    buildStyledSheet(wb, theme, {
      sheetName: "Laporan Transaksi",
      reportTitle: "Laporan Transaksi & Reservasi Ruang",
      subtitle: "Ringkasan Pemesanan Meja/Ruang, Status Pembayaran, dan Realisasi Omzet Lunas",
      filterSummary: filterParts.join("  |  "),
      exportedBy,
      kpis: [
        { label: "Total Order", value: meta?.totalCount ?? rows.length, numFmt: "#,##0" },
        { label: "Order Lunas", value: meta?.paidCount ?? paidRows.length, numFmt: "#,##0" },
        { label: "Menunggu Bayar", value: meta?.pendingCount ?? pendingRows.length, numFmt: "#,##0" },
        { label: "Meja Lunas", value: paidDesks, numFmt: "#,##0" },
        { label: "Total Omzet Lunas", value: Number(paidRevenue || 0), numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        {
          key: "created",
          header: "Waktu Transaksi",
          width: 21,
          align: "center",
          value: (t) =>
            t.created_at_formatted ||
            (t.created_at ? new Date(t.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : "-"),
        },
        { key: "customer_name", header: "Nama Pelanggan", width: 22, value: (t) => t.customer_name || t.user_name || "Tamu" },
        {
          key: "contact",
          header: "No. HP / Email",
          width: 18,
          muted: true,
          numFmt: "@",
          value: (t) =>
            (t.customer_phone && t.customer_phone !== "-" ? t.customer_phone : t.customer_email || t.user_email) || "-",
        },
        { key: "venue_name", header: "Lokasi", width: 24, value: (t) => t.venue_name || t.cinema_name || "TitikFokus Hub" },
        { key: "room_name", header: "Lantai", width: 18, value: (t) => t.room_name || t.studio_name || "Lantai 1" },
        { key: "space_title", header: "Layanan", width: 24, bold: true, value: (t) => t.space_title || t.movie_title || "Coworking Hourly Booking" },
        {
          key: "showtime",
          header: "Jadwal Sewa",
          width: 22,
          align: "center",
          value: (t) => `${t.slot_date || t.show_date || t.transaction_date || "-"} ${t.start_time || ""}${t.end_time ? `–${t.end_time}` : ""}`.trim(),
        },
        {
          key: "seats",
          header: "Meja / Kursi",
          width: 16,
          align: "center",
          value: (t) => (Array.isArray(t.desks) ? t.desks.join(", ") : t.desks_booked || t.seats_booked || "-"),
        },
        { key: "total_tickets", header: "Jumlah Meja", width: 12, align: "center", numFmt: "#,##0", value: (t) => Number(t.total_desks ?? t.total_tickets ?? 0) },
        { key: "payment_method", header: "Metode Bayar", width: 22, align: "center", value: (t) => t.payment_method || "QRIS" },
        {
          key: "total_amount",
          header: "Total Bayar",
          width: 18,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (t) => Number(t.total_amount ?? t.total_price ?? t.amount_paid ?? 0),
        },
        { key: "booking_status", header: "Status", width: 15, statusBadge: true, value: (t) => t.booking_status || t.status || "PAID" },
      ],
      rows,
      footerLabelSpan: 3,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => {
        const ticketCol = colLetterForKey("total_tickets");
        const amountCol = colLetterForKey("total_amount");
        return {
          __label: `TOTAL RINGKASAN (${rows.length} ORDER)`,
          total_tickets: { value: { formula: `SUM(${ticketCol}${firstDataRowIdx}:${ticketCol}${lastDataRowIdx})` }, numFmt: "#,##0" },
          total_amount: { value: { formula: `SUM(${amountCol}${firstDataRowIdx}:${amountCol}${lastDataRowIdx})` }, numFmt: '"Rp "#,##0', accent: true },
          booking_status: { value: `${paidRows.length} Lunas`, align: "center" },
        };
      },
    });
  } else if (type === "schedules" || type === "slots") {
    const { cinemaName = "Semua Lantai", date = "", exportedBy = "Admin" } = options;
    const uniqueSpaces = new Set(rows.map((s) => s.space_title || s.movie_title).filter(Boolean)).size;
    const uniqueFloors = new Set(rows.map((s) => `${s.venue_name || s.cinema_name || "Hub"}-${s.room_name || s.studio_name || "L1"}`)).size;
    const avgPrice =
      rows.length > 0
        ? Math.round(
            rows.reduce((sum, s) => sum + Number(s.price ?? s.effective_price ?? s.base_price ?? 0), 0) / rows.length
          )
        : 0;

    buildStyledSheet(wb, theme, {
      sheetName: "Sesi Waktu",
      reportTitle: "Jadwal Sesi Coworking",
      subtitle: "Daftar Sesi Waktu Aktif Sesuai Filter Lantai & Tanggal",
      filterSummary: `Tanggal: ${date || "Semua"}  |  Lantai: ${cinemaName}`,
      exportedBy,
      kpis: [
        { label: "Total Sesi", value: rows.length, numFmt: "#,##0" },
        { label: "Layanan Aktif", value: uniqueSpaces, numFmt: "#,##0" },
        { label: "Lantai Beroperasi", value: uniqueFloors, numFmt: "#,##0" },
        { label: "Rata-Rata Tarif", value: avgPrice, numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "movie_title", header: "Layanan", width: 28, bold: true, value: (s) => s.space_title || s.movie_title || "Coworking Hourly" },
        { key: "cinema_name", header: "Lokasi", width: 24, value: (s) => s.venue_name || s.cinema_name || "TitikFokus Hub" },
        { key: "studio_name", header: "Lantai", width: 18, value: (s) => s.room_name || s.studio_name || "-" },
        { key: "show_date", header: "Tanggal", width: 14, align: "center", value: (s) => s.slot_date || s.show_date || "-" },
        { key: "start_time", header: "Mulai", width: 11, align: "center", value: (s) => String(s.start_time || s.show_time || "-").slice(0, 5) },
        { key: "end_time", header: "Selesai", width: 11, align: "center", value: (s) => String(s.end_time || "-").slice(0, 5) },
        {
          key: "price",
          header: "Tarif / Jam",
          width: 17,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (s) => Number(s.price ?? s.effective_price ?? s.base_price ?? 0),
        },
        { key: "status", header: "Status", width: 14, statusBadge: true, value: (s) => s.status || "OPEN" },
      ],
      rows,
      footerLabelSpan: 2,
      footerBuilder: () => ({
        __label: `TOTAL ${rows.length} SESI WAKTU`,
        price: { value: avgPrice, numFmt: '"Avg Rp "#,##0', accent: true },
      }),
    });
  } else if (type === "movies" || type === "spaces") {
    const { statusFilter = "Semua Status", searchQuery = "", exportedBy = "Admin" } = options;
    const nowCount = rows.filter((m) => m.status === "NOW_SHOWING" || m.status === "ACTIVE").length;
    const advCount = rows.length - nowCount;
    const filterParts = [`Status: ${statusFilter}`, searchQuery ? `Cari: "${searchQuery}"` : null].filter(Boolean);

    buildStyledSheet(wb, theme, {
      sheetName: "Katalog Ruang",
      reportTitle: "Katalog Ruang & Layanan",
      subtitle: "Daftar Layanan Coworking & Tipe Meja Tersedia",
      filterSummary: filterParts.join("  |  "),
      exportedBy,
      kpis: [
        { label: "Total Layanan", value: rows.length, numFmt: "#,##0" },
        { label: "Aktif", value: nowCount, numFmt: "#,##0" },
        { label: "Lainnya", value: advCount, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "title", header: "Nama Layanan", width: 32, bold: true },
        { key: "genre", header: "Kategori", width: 22, value: (m) => m.category || m.genre || "-" },
        { key: "duration_minutes", header: "Durasi (Menit)", width: 16, align: "center", numFmt: '#,##0" m"', value: (m) => Number(m.duration_minutes || m.duration || 60) },
        { key: "age_rating", header: "Kapasitas", width: 14, align: "center", value: (m) => m.capacity_label || m.age_rating || "-" },
        { key: "badge_format", header: "Tipe", width: 14, align: "center", value: (m) => m.badge_format || m.format || "-" },
        { key: "schedule_count", header: "Jumlah Sesi", width: 14, align: "center", numFmt: "#,##0", value: (m) => Number(m.schedule_count || 0) },
        { key: "status", header: "Status", width: 18, statusBadge: true, value: (m) => m.status || "NOW_SHOWING" },
      ],
      rows,
      footerLabelSpan: 2,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => {
        const schedCol = colLetterForKey("schedule_count");
        return {
          __label: `TOTAL ${rows.length} LAYANAN`,
          schedule_count: { value: { formula: `SUM(${schedCol}${firstDataRowIdx}:${schedCol}${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
        };
      },
    });
  } else if (type === "cinemas" || type === "venue" || type === "rooms") {
    const { studios = [], exportedBy = "Admin" } = options;
    const totalFloors =
      studios.length > 0
        ? studios.length
        : rows.reduce((sum, c) => sum + Number(c.studio_count || c.studios?.length || 0), 0);

    buildStyledSheet(wb, theme, {
      sheetName: "Lokasi Hub",
      reportTitle: "Profil Lokasi Coworking",
      subtitle: "Informasi Lokasi Operasional & Alamat TitikFokus Hub",
      filterSummary: `Lokasi Aktif (${rows.length})`,
      exportedBy,
      kpis: [
        { label: "Total Lokasi", value: rows.length, numFmt: "#,##0" },
        { label: "Total Kota", value: new Set(rows.map((c) => c.city).filter(Boolean)).size, numFmt: "#,##0" },
        { label: "Total Lantai", value: totalFloors, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "name", header: "Nama Lokasi", width: 28, bold: true },
        { key: "city", header: "Kota", width: 18, align: "center" },
        { key: "address", header: "Alamat Lengkap", width: 44, maxWidth: 52, wrap: true },
        {
          key: "studio_count",
          header: "Jumlah Lantai",
          width: 16,
          align: "center",
          numFmt: "#,##0",
          value: (c) =>
            studios.length > 0
              ? studios.filter((s) => Number(s.cinema_id || s.venue_id) === Number(c.id)).length
              : Number(c.studio_count || c.studios?.length || 0),
        },
      ],
      rows,
      footerLabelSpan: 2,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => {
        const stCol = colLetterForKey("studio_count");
        return {
          __label: `TOTAL ${rows.length} LOKASI`,
          studio_count: { value: { formula: `SUM(${stCol}${firstDataRowIdx}:${stCol}${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
        };
      },
    });

    if (studios.length > 0) {
      const venueNameMap = new Map(rows.map((c) => [Number(c.id), c.name]));
      buildStyledSheet(wb, theme, {
        sheetName: "Daftar Lantai & Zona",
        reportTitle: "Daftar Lantai & Tarif Dasar",
        subtitle: "Rincian Kapasitas Meja, Tipe Zona, dan Tarif Per Jam",
        filterSummary: `Seluruh Lantai Terdaftar (${studios.length} Lantai)`,
        exportedBy,
        kpis: [
          { label: "Total Lantai", value: studios.length, numFmt: "#,##0" },
          {
            label: "Total Kapasitas Meja",
            value: studios.reduce((sum, s) => sum + Number(s.total_capacity || 0), 0),
            numFmt: "#,##0",
            accent: true,
          },
        ],
        columns: [
          { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
          { key: "cinema", header: "Lokasi", width: 28, value: (s) => s.venue_name || s.cinema_name || venueNameMap.get(Number(s.cinema_id || s.venue_id)) || "TitikFokus Hub" },
          { key: "name", header: "Nama Lantai", width: 22, bold: true },
          { key: "studio_type", header: "Tipe Zona", width: 15, align: "center", value: (s) => s.room_type || s.studio_type || "FLOOR" },
          { key: "total_capacity", header: "Kapasitas Meja", width: 16, align: "center", numFmt: "#,##0", value: (s) => Number(s.total_capacity || 0) },
          { key: "weekday_price", header: "Tarif Dasar", width: 17, align: "right", numFmt: '"Rp "#,##0', value: (s) => Number(s.weekday_price || 5000) },
          { key: "weekend_surcharge", header: "Biaya Tambahan", width: 19, align: "right", numFmt: '"Rp "#,##0', value: (s) => Number(s.weekend_surcharge || 0) },
        ],
        rows: studios,
        footerLabelSpan: 2,
        footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => {
          const capCol = colLetterForKey("total_capacity");
          return {
            __label: `TOTAL ${studios.length} LANTAI`,
            total_capacity: { value: { formula: `SUM(${capCol}${firstDataRowIdx}:${capCol}${lastDataRowIdx})` }, numFmt: "#,##0", accent: true },
          };
        },
      });
    }
  } else if (type === "users") {
    const { roleFilterLabel = "Semua Role", exportedBy = "Admin" } = options;
    const staffCount = rows.filter((u) => u.role !== "USER").length;
    const memberCount = rows.filter((u) => u.role === "USER").length;

    buildStyledSheet(wb, theme, {
      sheetName: "Pengguna & Staf",
      reportTitle: "Direktori Pengguna & Staf Operasional",
      subtitle: "Daftar Akun Admin, Kasir, dan Member TitikFokus",
      filterSummary: `Role: ${roleFilterLabel}`,
      exportedBy,
      kpis: [
        { label: "Total Akun", value: rows.length, numFmt: "#,##0" },
        { label: "Staf Operasional", value: staffCount, numFmt: "#,##0", accent: true },
        { label: "Member Terdaftar", value: memberCount, numFmt: "#,##0" },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "name", header: "Nama Lengkap", width: 26, bold: true },
        { key: "email", header: "Email", width: 28 },
        { key: "phone_number", header: "No. Telepon", width: 17, align: "center", numFmt: "@" },
        { key: "role", header: "Role Akun", width: 17, statusBadge: true, value: (u) => u.role || "USER" },
        {
          key: "cinema_name",
          header: "Penugasan",
          width: 28,
          value: (u) => (u.role === "ADMIN" ? "TitikFokus Hub (Admin)" : u.role === "KASIR" ? "Kasir Operasional" : "Member"),
        },
        {
          key: "created_at",
          header: "Terdaftar Sejak",
          width: 17,
          align: "center",
          value: (u) => (u.created_at ? new Date(u.created_at).toLocaleDateString("id-ID") : "-"),
        },
      ],
      rows,
    });
  } else if (type === "scan_logs") {
    const { cinemaName = "TitikFokus Hub", exportedBy = "Kasir" } = options;

    buildStyledSheet(wb, theme, {
      sheetName: "Log Check-In",
      reportTitle: "Log Validasi & Check-In Reservasi",
      subtitle: "Catatan Verifikasi QR Reservasi Meja oleh Kasir / Admin",
      filterSummary: `Lokasi: ${cinemaName}`,
      exportedBy,
      kpis: [{ label: "Total Log Check-In", value: rows.length, numFmt: "#,##0", accent: true }],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        { key: "customer_name", header: "Pelanggan", width: 22 },
        { key: "movie_title", header: "Layanan", width: 26, bold: true, value: (l) => l.space_title || l.movie_title || "Coworking Hourly Booking" },
        { key: "cinema_name", header: "Lokasi", width: 24, value: (l) => l.venue_name || l.cinema_name || cinemaName },
        { key: "studio_name", header: "Lantai", width: 18, value: (l) => l.room_name || l.studio_name || "Lantai 1" },
        { key: "seats", header: "Meja / Kursi", width: 16, align: "center", value: (l) => l.desks || l.seats || "-" },
        { key: "status", header: "Status", width: 24, statusBadge: true },
        { key: "scanned_by", header: "Petugas", width: 20, value: (l) => l.scanned_by || exportedBy },
        {
          key: "scanned_at",
          header: "Waktu Validasi",
          width: 22,
          align: "center",
          value: (l) => {
            if (!l.scanned_at) return "-";
            const parsed = new Date(l.scanned_at);
            return Number.isNaN(parsed.getTime())
              ? String(l.scanned_at)
              : parsed.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
          },
        },
      ],
      rows,
    });
  } else if (type === "audit_logs") {
    const { actionFilter = "Semua Aksi", searchQuery = "", exportedBy = "Admin" } = options;
    const insertCount = rows.filter((l) => String(l.action_type || "").toUpperCase() === "INSERT").length;
    const updateCount = rows.filter((l) => String(l.action_type || "").toUpperCase() === "UPDATE").length;
    const deleteCount = rows.filter((l) => String(l.action_type || "").toUpperCase().includes("DELETE")).length;
    const filterParts = [`Aksi: ${actionFilter}`, searchQuery ? `Cari: "${searchQuery}"` : null].filter(Boolean);

    buildStyledSheet(wb, theme, {
      sheetName: "Audit Log",
      reportTitle: "Audit Log Aktivitas Sistem",
      subtitle: "Rekam Jejak Perubahan Data, Pengguna, Jadwal, dan Check-In Sistem",
      filterSummary: filterParts.join("  |  "),
      exportedBy,
      kpis: [
        { label: "Total Aktivitas", value: rows.length, numFmt: "#,##0" },
        { label: "INSERT (Tambah)", value: insertCount, numFmt: "#,##0" },
        { label: "UPDATE (Ubah)", value: updateCount, numFmt: "#,##0" },
        { label: "DELETE (Hapus)", value: deleteCount, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "table_name", header: "Tabel / Modul", width: 22, bold: true },
        { key: "record_id", header: "ID Record", width: 14, align: "center", value: (l) => (l.record_id != null ? `#${l.record_id}` : "-") },
        { key: "action_type", header: "Aksi", width: 20, statusBadge: true, value: (l) => l.action_type || "-" },
        { key: "changed_by", header: "Oleh Operator", width: 26, value: (l) => l.changed_by || "System" },
        {
          key: "created_at",
          header: "Waktu Kejadian (WIB)",
          width: 24,
          align: "center",
          value: (l) => {
            if (!l.created_at) return "-";
            const parsed = new Date(l.created_at);
            return Number.isNaN(parsed.getTime())
              ? String(l.created_at)
              : parsed.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
          },
        },
      ],
      rows,
    });
  } else if (type === "executive_monthly") {
    const data = Array.isArray(rows) ? {} : rows || {};
    const {
      periodLabel = options.dateRange || "Semua Periode",
      exportedBy = options.exportedBy || "Admin",
      summaryStatusRows = [],
      floorCategoryRows = [],
      paymentRows = [],
      transactions = [],
      deskOccupancyRows = [],
      kpis = {},
    } = data;

    // Sheet 1: Ringkasan Eksekutif
    buildStyledSheet(wb, theme, {
      sheetName: "Ringkasan Eksekutif",
      reportTitle: "Laporan Eksekutif Operasional & Omzet",
      subtitle: "Ringkasan Kinerja Order, Status Pembayaran, Biaya Layanan, dan Pendapatan Bersih",
      filterSummary: `Periode: ${periodLabel}  |  Formula Excel aktif (=SUM, =AVERAGE)`,
      exportedBy,
      kpis: [
        { label: "Total Order", value: Number(kpis.totalOrders || 0), numFmt: "#,##0" },
        { label: "Order Lunas", value: Number(kpis.paidOrders || 0), numFmt: "#,##0" },
        { label: "Rata-rata Order", value: Number(kpis.avgOrderValue || 0), numFmt: '"Rp "#,##0' },
        { label: "Total Poin Dipakai", value: Number(kpis.totalPointsUsed || 0), numFmt: "#,##0" },
        { label: "Omzet Bersih Lunas", value: Number(kpis.netRevenue || 0), numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "status", header: "Status Transaksi", width: 22, statusBadge: true },
        { key: "order_count", header: "Jumlah Order", width: 16, align: "right", numFmt: "#,##0", value: (r) => Number(r.order_count || 0) },
        { key: "total_hours", header: "Total Jam Sewa", width: 16, align: "right", numFmt: "#,##0", value: (r) => Number(r.total_hours || 0) },
        { key: "gross_amount", header: "Omzet Bruto (Rp)", width: 22, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.gross_amount || 0) },
        { key: "channel_fee", header: "Biaya Layanan (Rp)", width: 20, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.channel_fee || 0) },
        {
          key: "net_amount",
          header: "Omzet Bersih (Rp)",
          width: 22,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (_, __, rowIdx, colLet) => ({ formula: `${colLet("gross_amount")}${rowIdx}-${colLet("channel_fee")}${rowIdx}` }),
        },
      ],
      rows: summaryStatusRows,
      footerLabelSpan: 2,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL KESELURUHAN (=SUM)",
        order_count: { formula: `SUM(${colLetterForKey("order_count")}${firstDataRowIdx}:${colLetterForKey("order_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_hours: { formula: `SUM(${colLetterForKey("total_hours")}${firstDataRowIdx}:${colLetterForKey("total_hours")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        gross_amount: { formula: `SUM(${colLetterForKey("gross_amount")}${firstDataRowIdx}:${colLetterForKey("gross_amount")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        channel_fee: { formula: `SUM(${colLetterForKey("channel_fee")}${firstDataRowIdx}:${colLetterForKey("channel_fee")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        net_amount: { formula: `SUM(${colLetterForKey("net_amount")}${firstDataRowIdx}:${colLetterForKey("net_amount")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
      }),
    });

    // Sheet 2: Per Lantai & Kategori
    buildStyledSheet(wb, theme, {
      sheetName: "Lantai & Kategori",
      reportTitle: "Rekap Performa Per Lantai & Kategori Ruang",
      subtitle: "Distribusi Jam Sewa dan Kontribusi Pendapatan Setiap Zona Kerja",
      filterSummary: `Periode: ${periodLabel}`,
      exportedBy,
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "floor_name", header: "Lantai / Area", width: 22, bold: true },
        { key: "space_category", header: "Kategori Ruang", width: 22 },
        { key: "paid_orders", header: "Order Lunas", width: 14, align: "right", numFmt: "#,##0", value: (r) => Number(r.paid_orders || 0) },
        { key: "total_hours", header: "Total Jam", width: 14, align: "right", numFmt: "#,##0", value: (r) => Number(r.total_hours || 0) },
        { key: "gross_revenue", header: "Omzet Bruto (Rp)", width: 22, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.gross_revenue || 0) },
        { key: "channel_fee", header: "Biaya Channel (Rp)", width: 20, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.channel_fee || 0) },
        {
          key: "net_revenue",
          header: "Pendapatan Bersih (Rp)",
          width: 22,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (_, __, rowIdx, colLet) => ({ formula: `${colLet("gross_revenue")}${rowIdx}-${colLet("channel_fee")}${rowIdx}` }),
        },
      ],
      rows: floorCategoryRows,
      footerLabelSpan: 3,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL LANTAI & KATEGORI",
        paid_orders: { formula: `SUM(${colLetterForKey("paid_orders")}${firstDataRowIdx}:${colLetterForKey("paid_orders")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_hours: { formula: `SUM(${colLetterForKey("total_hours")}${firstDataRowIdx}:${colLetterForKey("total_hours")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        gross_revenue: { formula: `SUM(${colLetterForKey("gross_revenue")}${firstDataRowIdx}:${colLetterForKey("gross_revenue")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        channel_fee: { formula: `SUM(${colLetterForKey("channel_fee")}${firstDataRowIdx}:${colLetterForKey("channel_fee")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        net_revenue: { formula: `SUM(${colLetterForKey("net_revenue")}${firstDataRowIdx}:${colLetterForKey("net_revenue")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
      }),
    });

    // Sheet 3: Metode Pembayaran
    buildStyledSheet(wb, theme, {
      sheetName: "Metode Pembayaran",
      reportTitle: "Rekap Pembayaran & Rekonsiliasi Channel",
      subtitle: "Breakdown Pembayaran Tunai Kasir, QRIS, dan Virtual Account",
      filterSummary: `Periode: ${periodLabel}`,
      exportedBy,
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "payment_method", header: "Metode Pembayaran", width: 24, bold: true },
        { key: "tx_count", header: "Jumlah Transaksi", width: 18, align: "right", numFmt: "#,##0", value: (r) => Number(r.tx_count || 0) },
        { key: "gross_paid", header: "Total Bayar Bruto (Rp)", width: 22, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.gross_paid || 0) },
        { key: "channel_fee", header: "Biaya Channel (Rp)", width: 20, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.channel_fee || 0) },
        {
          key: "net_settled",
          header: "Dana Bersih Diterima (Rp)",
          width: 24,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (_, __, rowIdx, colLet) => ({ formula: `${colLet("gross_paid")}${rowIdx}-${colLet("channel_fee")}${rowIdx}` }),
        },
      ],
      rows: paymentRows,
      footerLabelSpan: 2,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL REKONSILIASI",
        tx_count: { formula: `SUM(${colLetterForKey("tx_count")}${firstDataRowIdx}:${colLetterForKey("tx_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        gross_paid: { formula: `SUM(${colLetterForKey("gross_paid")}${firstDataRowIdx}:${colLetterForKey("gross_paid")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        channel_fee: { formula: `SUM(${colLetterForKey("channel_fee")}${firstDataRowIdx}:${colLetterForKey("channel_fee")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        net_settled: { formula: `SUM(${colLetterForKey("net_settled")}${firstDataRowIdx}:${colLetterForKey("net_settled")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
      }),
    });

    // Sheet 4: Detail Transaksi
    buildStyledSheet(wb, theme, {
      sheetName: "Detail Transaksi",
      reportTitle: "Rincian Transaksi Booking Periode Aktif",
      subtitle: "Daftar Lengkap Order Beserta Durasi, Metode Bayar, dan Nilai Bersih",
      filterSummary: `Periode: ${periodLabel}  |  Total Baris: ${transactions.length}`,
      exportedBy,
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        { key: "booking_date", header: "Tanggal Sewa", width: 15, align: "center" },
        { key: "time_range", header: "Jam Sesi", width: 16, align: "center" },
        { key: "customer_name", header: "Pelanggan", width: 22 },
        { key: "floor_name", header: "Lantai", width: 16 },
        { key: "desks_label", header: "Meja / Kursi", width: 18, align: "center" },
        { key: "duration_hours", header: "Durasi (Jam)", width: 13, align: "right", numFmt: "#,##0", value: (r) => Number(r.duration_hours || 1) },
        { key: "payment_method", header: "Metode", width: 14, align: "center" },
        { key: "total_amount", header: "Total Bayar (Rp)", width: 19, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.total_amount || 0) },
        { key: "channel_fee", header: "Biaya Channel", width: 16, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.channel_fee || 0) },
        {
          key: "net_amount",
          header: "Bersih (Rp)",
          width: 19,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (_, __, rowIdx, colLet) => ({ formula: `${colLet("total_amount")}${rowIdx}-${colLet("channel_fee")}${rowIdx}` }),
        },
        { key: "status", header: "Status", width: 16, statusBadge: true },
      ],
      rows: transactions,
      footerLabelSpan: 7,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL DETAIL TRANSAKSI",
        duration_hours: { formula: `SUM(${colLetterForKey("duration_hours")}${firstDataRowIdx}:${colLetterForKey("duration_hours")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_amount: { formula: `SUM(${colLetterForKey("total_amount")}${firstDataRowIdx}:${colLetterForKey("total_amount")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        channel_fee: { formula: `SUM(${colLetterForKey("channel_fee")}${firstDataRowIdx}:${colLetterForKey("channel_fee")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        net_amount: { formula: `SUM(${colLetterForKey("net_amount")}${firstDataRowIdx}:${colLetterForKey("net_amount")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
      }),
    });

    // Sheet 5: Okupansi Meja
    buildStyledSheet(wb, theme, {
      sheetName: "Okupansi Meja",
      reportTitle: "Okupansi & Produktivitas Meja",
      subtitle: "Peringkat Meja Berdasarkan Jam Terpakai dan Realisasi Pendapatan",
      filterSummary: `Periode: ${periodLabel}`,
      exportedBy,
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "desk_number", header: "Kode Meja", width: 14, align: "center", bold: true },
        { key: "floor_name", header: "Lantai", width: 18 },
        { key: "space_category", header: "Kategori Ruang", width: 20 },
        { key: "hourly_price", header: "Tarif/Jam (Rp)", width: 18, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.hourly_price || 0) },
        { key: "total_sessions", header: "Total Sesi", width: 13, align: "right", numFmt: "#,##0", value: (r) => Number(r.total_sessions || 0) },
        { key: "total_hours", header: "Jam Terpakai", width: 14, align: "right", numFmt: "#,##0", value: (r) => Number(r.total_hours || 0) },
        { key: "total_revenue", header: "Pendapatan Meja (Rp)", width: 22, align: "right", bold: true, numFmt: '"Rp "#,##0', value: (r) => Number(r.total_revenue || 0) },
        { key: "occupancy_pct", header: "Okupansi (%)", width: 15, align: "right", numFmt: "0.0\"%\"", value: (r) => Number(r.occupancy_pct || 0) },
      ],
      rows: deskOccupancyRows,
      footerLabelSpan: 4,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL & RATA-RATA OKUPANSI",
        hourly_price: { formula: `AVERAGE(${colLetterForKey("hourly_price")}${firstDataRowIdx}:${colLetterForKey("hourly_price")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        total_sessions: { formula: `SUM(${colLetterForKey("total_sessions")}${firstDataRowIdx}:${colLetterForKey("total_sessions")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_hours: { formula: `SUM(${colLetterForKey("total_hours")}${firstDataRowIdx}:${colLetterForKey("total_hours")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_revenue: { formula: `SUM(${colLetterForKey("total_revenue")}${firstDataRowIdx}:${colLetterForKey("total_revenue")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
        occupancy_pct: { formula: `AVERAGE(${colLetterForKey("occupancy_pct")}${firstDataRowIdx}:${colLetterForKey("occupancy_pct")}${lastDataRowIdx})`, align: "right", numFmt: "0.0\"%\"" },
      }),
    });
  } else if (type === "occupancy") {
    const data = Array.isArray(rows) ? {} : rows || {};
    const { periodLabel = "Semua Periode", exportedBy = "Admin", deskRows = [], peakHours = [], kpis = {} } = data;

    buildStyledSheet(wb, theme, {
      sheetName: "Utilisasi Meja",
      reportTitle: "Laporan Okupansi & Utilisasi Meja",
      subtitle: "Analisis Pemakaian Meja, Check-In Aktual, No-Show, dan Efisiensi Jam Operasional",
      filterSummary: `Periode: ${periodLabel}  |  Formula Excel aktif`,
      exportedBy,
      kpis: [
        { label: "Total Meja Aktif", value: Number(kpis.activeDesks || deskRows.length || 0), numFmt: "#,##0" },
        { label: "Total Jam Terjual", value: Number(kpis.totalHours || 0), numFmt: "#,##0" },
        { label: "Total Check-In", value: Number(kpis.checkedInCount || 0), numFmt: "#,##0" },
        { label: "No-Show", value: Number(kpis.noShowCount || 0), numFmt: "#,##0" },
        { label: "Rata-rata Okupansi", value: `${Number(kpis.avgOccupancyPct || 0).toFixed(1)}%`, accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "desk_number", header: "Kode Meja", width: 14, align: "center", bold: true },
        { key: "floor_name", header: "Lantai", width: 18 },
        { key: "space_category", header: "Kategori Ruang", width: 20 },
        { key: "total_sessions", header: "Total Sesi", width: 13, align: "right", numFmt: "#,##0", value: (r) => Number(r.total_sessions || 0) },
        { key: "checked_in_count", header: "Check-In", width: 13, align: "right", numFmt: "#,##0", value: (r) => Number(r.checked_in_count || 0) },
        { key: "no_show_count", header: "No-Show", width: 13, align: "right", numFmt: "#,##0", value: (r) => Number(r.no_show_count || 0) },
        { key: "total_hours", header: "Jam Terpakai", width: 15, align: "right", numFmt: "#,##0", value: (r) => Number(r.total_hours || 0) },
        { key: "total_revenue", header: "Omzet Meja (Rp)", width: 20, align: "right", bold: true, numFmt: '"Rp "#,##0', value: (r) => Number(r.total_revenue || 0) },
        { key: "occupancy_pct", header: "Okupansi (%)", width: 15, align: "right", numFmt: "0.0\"%\"", value: (r) => Number(r.occupancy_pct || 0) },
      ],
      rows: deskRows,
      footerLabelSpan: 4,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL & RATA-RATA UTILISASI",
        total_sessions: { formula: `SUM(${colLetterForKey("total_sessions")}${firstDataRowIdx}:${colLetterForKey("total_sessions")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        checked_in_count: { formula: `SUM(${colLetterForKey("checked_in_count")}${firstDataRowIdx}:${colLetterForKey("checked_in_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        no_show_count: { formula: `SUM(${colLetterForKey("no_show_count")}${firstDataRowIdx}:${colLetterForKey("no_show_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_hours: { formula: `SUM(${colLetterForKey("total_hours")}${firstDataRowIdx}:${colLetterForKey("total_hours")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_revenue: { formula: `SUM(${colLetterForKey("total_revenue")}${firstDataRowIdx}:${colLetterForKey("total_revenue")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
        occupancy_pct: { formula: `AVERAGE(${colLetterForKey("occupancy_pct")}${firstDataRowIdx}:${colLetterForKey("occupancy_pct")}${lastDataRowIdx})`, align: "right", numFmt: "0.0\"%\"" },
      }),
    });

    buildStyledSheet(wb, theme, {
      sheetName: "Jam Sibuk",
      reportTitle: "Analisis Jam Sibuk Operasional (08:00 - 23:00)",
      subtitle: "Pola Kedatangan dan Aktivitas Meja Per Jam Sepanjang Hari",
      filterSummary: `Periode: ${periodLabel}`,
      exportedBy,
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "hour_label", header: "Jam Operasional", width: 20, align: "center", bold: true },
        { key: "booking_count", header: "Jumlah Sesi Aktif", width: 18, align: "right", numFmt: "#,##0", value: (r) => Number(r.booking_count || 0) },
        { key: "desk_units", header: "Meja Terpakai", width: 18, align: "right", numFmt: "#,##0", value: (r) => Number(r.desk_units || 0) },
        { key: "revenue", header: "Estimasi Omzet Slot (Rp)", width: 24, align: "right", bold: true, numFmt: '"Rp "#,##0', value: (r) => Number(r.revenue || 0) },
      ],
      rows: peakHours,
      footerLabelSpan: 2,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL JAM SIBUK",
        booking_count: { formula: `SUM(${colLetterForKey("booking_count")}${firstDataRowIdx}:${colLetterForKey("booking_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        desk_units: { formula: `SUM(${colLetterForKey("desk_units")}${firstDataRowIdx}:${colLetterForKey("desk_units")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        revenue: { formula: `SUM(${colLetterForKey("revenue")}${firstDataRowIdx}:${colLetterForKey("revenue")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
      }),
    });
  } else if (type === "shift_closing") {
    const data = Array.isArray(rows) ? {} : rows || {};
    const { shiftDate = "Hari Ini", exportedBy = "Kasir", methodRows = [], transactions = [], kpis = {} } = data;

    buildStyledSheet(wb, theme, {
      sheetName: "Tutup Shift Kasir",
      reportTitle: "Laporan Tutup Shift & Laci Kasir",
      subtitle: "Rekonsiliasi Pemasukan Tunai (Cash Drawer) vs Pembayaran Non-Tunai (QRIS / VA)",
      filterSummary: `Tanggal Shift: ${shiftDate}  |  Formula Excel aktif`,
      exportedBy,
      kpis: [
        { label: "Total Transaksi Lunas", value: Number(kpis.totalPaidCount || 0), numFmt: "#,##0" },
        { label: "Kas Tunai (CASH)", value: Number(kpis.cashTotal || 0), numFmt: '"Rp "#,##0' },
        { label: "Non-Tunai (QRIS/VA)", value: Number(kpis.nonCashTotal || 0), numFmt: '"Rp "#,##0' },
        { label: "Biaya Layanan", value: Number(kpis.totalFee || 0), numFmt: '"Rp "#,##0' },
        { label: "Setoran Bersih Shift", value: Number(kpis.netTotal || 0), numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "payment_method", header: "Metode Pembayaran", width: 22, bold: true },
        { key: "tx_count", header: "Jumlah Order", width: 16, align: "right", numFmt: "#,##0", value: (r) => Number(r.tx_count || 0) },
        { key: "gross_amount", header: "Total Bruto (Rp)", width: 22, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.gross_amount || 0) },
        { key: "channel_fee", header: "Biaya Channel (Rp)", width: 20, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.channel_fee || 0) },
        {
          key: "net_amount",
          header: "Total Bersih (Rp)",
          width: 22,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (_, __, rowIdx, colLet) => ({ formula: `${colLet("gross_amount")}${rowIdx}-${colLet("channel_fee")}${rowIdx}` }),
        },
      ],
      rows: methodRows,
      footerLabelSpan: 2,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL SETORAN SHIFT",
        tx_count: { formula: `SUM(${colLetterForKey("tx_count")}${firstDataRowIdx}:${colLetterForKey("tx_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        gross_amount: { formula: `SUM(${colLetterForKey("gross_amount")}${firstDataRowIdx}:${colLetterForKey("gross_amount")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        channel_fee: { formula: `SUM(${colLetterForKey("channel_fee")}${firstDataRowIdx}:${colLetterForKey("channel_fee")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        net_amount: { formula: `SUM(${colLetterForKey("net_amount")}${firstDataRowIdx}:${colLetterForKey("net_amount")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
      }),
    });

    buildStyledSheet(wb, theme, {
      sheetName: "Rincian Order Shift",
      reportTitle: "Rincian Transaksi Shift",
      subtitle: "Daftar Order Lunas yang Tercatat pada Tanggal Shift",
      filterSummary: `Tanggal Shift: ${shiftDate}  |  Total Order: ${transactions.length}`,
      exportedBy,
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        { key: "paid_time", header: "Jam Bayar", width: 15, align: "center" },
        { key: "customer_name", header: "Pelanggan", width: 22 },
        { key: "desks_label", header: "Meja", width: 16, align: "center" },
        { key: "duration_hours", header: "Durasi", width: 11, align: "right", numFmt: "#,##0", value: (r) => Number(r.duration_hours || 1) },
        { key: "payment_method", header: "Metode", width: 15, align: "center", bold: true },
        { key: "amount_paid", header: "Bruto (Rp)", width: 19, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.amount_paid || 0) },
        { key: "channel_fee", header: "Fee (Rp)", width: 16, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.channel_fee || 0) },
        {
          key: "net_paid",
          header: "Bersih (Rp)",
          width: 19,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (_, __, rowIdx, colLet) => ({ formula: `${colLet("amount_paid")}${rowIdx}-${colLet("channel_fee")}${rowIdx}` }),
        },
        { key: "status", header: "Status", width: 15, statusBadge: true },
      ],
      rows: transactions,
      footerLabelSpan: 5,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL TRANSAKSI SHIFT",
        duration_hours: { formula: `SUM(${colLetterForKey("duration_hours")}${firstDataRowIdx}:${colLetterForKey("duration_hours")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        amount_paid: { formula: `SUM(${colLetterForKey("amount_paid")}${firstDataRowIdx}:${colLetterForKey("amount_paid")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        channel_fee: { formula: `SUM(${colLetterForKey("channel_fee")}${firstDataRowIdx}:${colLetterForKey("channel_fee")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        net_paid: { formula: `SUM(${colLetterForKey("net_paid")}${firstDataRowIdx}:${colLetterForKey("net_paid")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
      }),
    });
  } else if (type === "finance_points") {
    const data = Array.isArray(rows) ? {} : rows || {};
    const { periodLabel = "Semua Periode", exportedBy = "Admin", ledgerRows = [], memberPointRows = [], kpis = {} } = data;

    buildStyledSheet(wb, theme, {
      sheetName: "Keuangan & Fee",
      reportTitle: "Laporan Keuangan Bersih & Perputaran Poin",
      subtitle: "Rekap Bruto, Potongan Poin Member, Biaya Gateway, dan Pendapatan Bersih",
      filterSummary: `Periode: ${periodLabel}  |  Formula Excel aktif`,
      exportedBy,
      kpis: [
        { label: "Total Bruto", value: Number(kpis.grossTotal || 0), numFmt: '"Rp "#,##0' },
        { label: "Biaya Gateway/Channel", value: Number(kpis.feeTotal || 0), numFmt: '"Rp "#,##0' },
        { label: "Poin Ditukarkan", value: Number(kpis.pointsUsedTotal || 0), numFmt: "#,##0" },
        { label: "Poin Dibagikan", value: Number(kpis.pointsEarnedTotal || 0), numFmt: "#,##0" },
        { label: "Kas Bersih Terealisasi", value: Number(kpis.netTotal || 0), numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        { key: "booking_date", header: "Tanggal", width: 14, align: "center" },
        { key: "customer_name", header: "Member / Tamu", width: 22 },
        { key: "payment_method", header: "Metode", width: 14, align: "center" },
        { key: "gross_amount", header: "Bruto (Rp)", width: 19, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.gross_amount || 0) },
        { key: "channel_fee", header: "Biaya Channel", width: 17, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.channel_fee || 0) },
        {
          key: "net_cash",
          header: "Kas Bersih (Rp)",
          width: 19,
          align: "right",
          bold: true,
          numFmt: '"Rp "#,##0',
          value: (_, __, rowIdx, colLet) => ({ formula: `${colLet("gross_amount")}${rowIdx}-${colLet("channel_fee")}${rowIdx}` }),
        },
        { key: "points_used", header: "Poin Dipakai", width: 14, align: "right", numFmt: "#,##0", value: (r) => Number(r.points_used || 0) },
        { key: "points_earned", header: "Poin Didapat", width: 14, align: "right", numFmt: "#,##0", value: (r) => Number(r.points_earned || 0) },
      ],
      rows: ledgerRows,
      footerLabelSpan: 5,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL KEUANGAN & POIN",
        gross_amount: { formula: `SUM(${colLetterForKey("gross_amount")}${firstDataRowIdx}:${colLetterForKey("gross_amount")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        channel_fee: { formula: `SUM(${colLetterForKey("channel_fee")}${firstDataRowIdx}:${colLetterForKey("channel_fee")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        net_cash: { formula: `SUM(${colLetterForKey("net_cash")}${firstDataRowIdx}:${colLetterForKey("net_cash")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
        points_used: { formula: `SUM(${colLetterForKey("points_used")}${firstDataRowIdx}:${colLetterForKey("points_used")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        points_earned: { formula: `SUM(${colLetterForKey("points_earned")}${firstDataRowIdx}:${colLetterForKey("points_earned")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
      }),
    });

    buildStyledSheet(wb, theme, {
      sheetName: "Saldo Poin Member",
      reportTitle: "Daftar Saldo Poin Loyalitas Member",
      subtitle: "Akumulasi Belanja Lunas dan Poin Tersedia per Pengguna Terdaftar",
      filterSummary: `Total Member: ${memberPointRows.length}`,
      exportedBy,
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "name", header: "Nama Member", width: 24, bold: true },
        { key: "email", header: "Email", width: 28, muted: true },
        { key: "phone_number", header: "No. HP", width: 17, numFmt: "@" },
        { key: "paid_orders", header: "Order Lunas", width: 14, align: "right", numFmt: "#,##0", value: (r) => Number(r.paid_orders || 0) },
        { key: "total_spent", header: "Total Belanja (Rp)", width: 22, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.total_spent || 0) },
        { key: "points_balance", header: "Saldo Poin", width: 16, align: "right", bold: true, numFmt: "#,##0", value: (r) => Number(r.points_balance || 0) },
      ],
      rows: memberPointRows,
      footerLabelSpan: 4,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL SALDO MEMBER",
        paid_orders: { formula: `SUM(${colLetterForKey("paid_orders")}${firstDataRowIdx}:${colLetterForKey("paid_orders")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_spent: { formula: `SUM(${colLetterForKey("total_spent")}${firstDataRowIdx}:${colLetterForKey("total_spent")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        points_balance: { formula: `SUM(${colLetterForKey("points_balance")}${firstDataRowIdx}:${colLetterForKey("points_balance")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0", accent: true },
      }),
    });
  } else if (type === "floor_inventory") {
    const data = Array.isArray(rows) ? {} : rows || {};
    const { floorLabel = "Semua Lantai", exportedBy = "Admin", deskRows = [], floorRows = [] } = data;
    const activeCount = deskRows.filter((d) => d.is_active).length;

    buildStyledSheet(wb, theme, {
      sheetName: "Inventaris Meja",
      reportTitle: "Inventaris Meja, Kategori & Koordinat Denah",
      subtitle: "Master Data Seluruh Unit Meja/Ruang Kerja Beserta Tarif Sewa dan Status Aktif",
      filterSummary: `Lantai: ${floorLabel}  |  Total Unit: ${deskRows.length}`,
      exportedBy,
      kpis: [
        { label: "Total Lantai", value: floorRows.length, numFmt: "#,##0" },
        { label: "Total Unit Meja", value: deskRows.length, numFmt: "#,##0" },
        { label: "Unit Aktif", value: activeCount, numFmt: "#,##0" },
        { label: "Unit Nonaktif", value: deskRows.length - activeCount, numFmt: "#,##0", accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "floor_name", header: "Lantai", width: 18, bold: true },
        { key: "desk_number", header: "Kode Meja", width: 14, align: "center", bold: true },
        { key: "space_category", header: "Kategori Ruang", width: 22 },
        { key: "hourly_price", header: "Tarif/Jam (Rp)", width: 19, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.hourly_price || 0) },
        { key: "coords", header: "Posisi (X,Y)", width: 14, align: "center", value: (r) => `${r.pos_x},${r.pos_y}` },
        { key: "span", header: "Ukuran Grid", width: 14, align: "center", value: (r) => `${r.width_cells || 1}x${r.height_cells || 1}` },
        { key: "booking_count", header: "Total Booking", width: 15, align: "right", numFmt: "#,##0", value: (r) => Number(r.booking_count || 0) },
        { key: "status_label", header: "Status", width: 15, statusBadge: true, value: (r) => (r.is_active ? "AKTIF" : "NONAKTIF") },
      ],
      rows: deskRows,
      footerLabelSpan: 4,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "RATA-RATA TARIF & TOTAL BOOKING",
        hourly_price: { formula: `AVERAGE(${colLetterForKey("hourly_price")}${firstDataRowIdx}:${colLetterForKey("hourly_price")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
        booking_count: { formula: `SUM(${colLetterForKey("booking_count")}${firstDataRowIdx}:${colLetterForKey("booking_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0", accent: true },
      }),
    });

    buildStyledSheet(wb, theme, {
      sheetName: "Ringkasan Lantai",
      reportTitle: "Profil & Kapasitas Per Lantai",
      subtitle: "Konfigurasi Grid Denah dan Jumlah Unit Meja di Setiap Lantai",
      filterSummary: `Total Lantai: ${floorRows.length}`,
      exportedBy,
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "floor_number", header: "Lantai Ke", width: 12, align: "center", numFmt: "#,##0", value: (r) => Number(r.floor_number || 1) },
        { key: "name", header: "Nama Area", width: 22, bold: true },
        { key: "room_type", header: "Tipe Zona", width: 18 },
        { key: "grid", header: "Dimensi Grid", width: 14, align: "center", value: (r) => `${r.grid_cols || 12}x${r.grid_rows || 10}` },
        { key: "desk_count", header: "Total Unit", width: 14, align: "right", numFmt: "#,##0", value: (r) => Number(r.desk_count || 0) },
        { key: "active_count", header: "Unit Aktif", width: 14, align: "right", numFmt: "#,##0", value: (r) => Number(r.active_count || 0) },
        { key: "avg_price", header: "Rata-rata Tarif", width: 20, align: "right", numFmt: '"Rp "#,##0', value: (r) => Number(r.avg_price || 0) },
      ],
      rows: floorRows,
      footerLabelSpan: 5,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL KAPASITAS DENAH",
        desk_count: { formula: `SUM(${colLetterForKey("desk_count")}${firstDataRowIdx}:${colLetterForKey("desk_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        active_count: { formula: `SUM(${colLetterForKey("active_count")}${firstDataRowIdx}:${colLetterForKey("active_count")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0", accent: true },
        avg_price: { formula: `AVERAGE(${colLetterForKey("avg_price")}${firstDataRowIdx}:${colLetterForKey("avg_price")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0' },
      }),
    });
  } else if (type === "user_history") {
    const data = Array.isArray(rows) ? { bookings: rows } : rows || {};
    const bookingsList = data.bookings || [];
    const {
      memberName = options.memberName || "Member",
      memberEmail = options.memberEmail || "",
      pointsBalance = Number(options.pointsBalance || 0),
      filterLabel = options.filterLabel || "Semua Riwayat",
    } = data;

    const paidList = bookingsList.filter((b) => ["PAID", "CONFIRMED"].includes(String(b.status || "").toUpperCase()));
    const totalHours = paidList.reduce((acc, b) => acc + Number(b.duration_hours || 1), 0);
    const totalSpent = paidList.reduce((acc, b) => acc + Number(b.total_amount || 0), 0);

    buildStyledSheet(wb, theme, {
      sheetName: "Riwayat Booking Saya",
      reportTitle: "Riwayat Reservasi Ruang Kerja Saya",
      subtitle: `Rekap Pemesanan Pribadi Member ${memberName}${memberEmail ? ` (${memberEmail})` : ""}`,
      filterSummary: `Filter: ${filterLabel}  |  Total Catatan: ${bookingsList.length}`,
      exportedBy: memberName,
      kpis: [
        { label: "Total Pesanan", value: bookingsList.length, numFmt: "#,##0" },
        { label: "Pesanan Lunas", value: paidList.length, numFmt: "#,##0" },
        { label: "Total Jam Sewa", value: totalHours, numFmt: "#,##0" },
        { label: "Saldo Poin Aktif", value: pointsBalance, numFmt: "#,##0" },
        { label: "Total Belanja Lunas", value: totalSpent, numFmt: '"Rp "#,##0', accent: true },
      ],
      columns: [
        { key: "no", header: "No", width: 8, minWidth: 8, align: "center", value: (_, i) => i + 1 },
        { key: "booking_code", header: "Kode Booking", width: 17, align: "center", bold: true },
        { key: "show_date", header: "Tanggal Sewa", width: 15, align: "center" },
        {
          key: "time_range",
          header: "Sesi Waktu",
          width: 16,
          align: "center",
          value: (b) => `${b.show_time || "--:--"}${b.end_time ? `-${b.end_time}` : ""}`,
        },
        { key: "duration_hours", header: "Durasi (Jam)", width: 13, align: "right", numFmt: "#,##0", value: (b) => Number(b.duration_hours || 1) },
        { key: "room_name", header: "Lantai / Area", width: 18 },
        {
          key: "desks_label",
          header: "Meja / Kursi",
          width: 20,
          align: "center",
          value: (b) => (Array.isArray(b.desks_list) && b.desks_list.length > 0 ? b.desks_list.join(", ") : b.desks_detail || "-"),
        },
        { key: "payment_method", header: "Metode Bayar", width: 15, align: "center", value: (b) => b.payment_method || "-" },
        { key: "total_amount", header: "Total Bayar (Rp)", width: 19, align: "right", bold: true, numFmt: '"Rp "#,##0', value: (b) => Number(b.total_amount || 0) },
        { key: "points_used", header: "Poin Dipakai", width: 13, align: "right", numFmt: "#,##0", value: (b) => Number(b.points_used || 0) },
        { key: "points_earned", header: "Poin Didapat", width: 13, align: "right", numFmt: "#,##0", value: (b) => Number(b.points_earned || 0) },
        { key: "status", header: "Status", width: 16, statusBadge: true },
      ],
      rows: bookingsList,
      footerLabelSpan: 4,
      footerBuilder: ({ firstDataRowIdx, lastDataRowIdx, colLetterForKey }) => ({
        __label: "TOTAL RIWAYAT SAYA",
        duration_hours: { formula: `SUM(${colLetterForKey("duration_hours")}${firstDataRowIdx}:${colLetterForKey("duration_hours")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        total_amount: { formula: `SUM(${colLetterForKey("total_amount")}${firstDataRowIdx}:${colLetterForKey("total_amount")}${lastDataRowIdx})`, align: "right", numFmt: '"Rp "#,##0', accent: true },
        points_used: { formula: `SUM(${colLetterForKey("points_used")}${firstDataRowIdx}:${colLetterForKey("points_used")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
        points_earned: { formula: `SUM(${colLetterForKey("points_earned")}${firstDataRowIdx}:${colLetterForKey("points_earned")}${lastDataRowIdx})`, align: "right", numFmt: "#,##0" },
      }),
    });
  }

  return wb.xlsx.writeBuffer();
}
