import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { ensurePointsSchema } from "@/lib/points";
import { buildExcelBuffer } from "@/lib/excel-workbook.server";

const ALLOWED_REPORT_TYPES = new Set([
  "executive_monthly",
  "occupancy",
  "shift_closing",
  "finance_points",
  "floor_inventory",
]);

function getTodayWib() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getMonthBoundsWib(todayStr) {
  const [year, month] = todayStr.split("-").map(Number);
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  return { startDate, endDate: todayStr };
}

function safeFilename(base) {
  return `${String(base || "Laporan_Selasar").replace(/[^\w.\- ]+/g, "_")}.xlsx`;
}

function buildDateFilterSql(startDate, endDate, paramOffset = 1) {
  const conditions = [];
  const params = [];
  let idx = paramOffset;

  if (startDate) {
    conditions.push(`COALESCE(b.booking_date, ts.slot_date, DATE(b.created_at AT TIME ZONE 'Asia/Jakarta')) >= $${idx}::date`);
    params.push(startDate);
    idx += 1;
  }
  if (endDate) {
    conditions.push(`COALESCE(b.booking_date, ts.slot_date, DATE(b.created_at AT TIME ZONE 'Asia/Jakarta')) <= $${idx}::date`);
    params.push(endDate);
    idx += 1;
  }
  return {
    sql: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
    params,
    nextIdx: idx,
  };
}

export async function GET(request) {
  try {
    const auth = await requireStaff(request, ["ADMIN", "OFFICER", "KASIR"]);
    if (auth.error) return auth.error;

    await ensurePointsSchema();

    const { searchParams } = new URL(request.url);
    const type = String(searchParams.get("type") || "executive_monthly").trim();
    if (!ALLOWED_REPORT_TYPES.has(type)) {
      return NextResponse.json({ success: false, error: "Tipe laporan Excel tidak valid." }, { status: 400 });
    }

    const todayWib = getTodayWib();
    const defaultBounds = getMonthBoundsWib(todayWib);
    const startDate = searchParams.get("startDate") || (type === "shift_closing" ? todayWib : defaultBounds.startDate);
    const endDate = searchParams.get("endDate") || todayWib;
    const shiftDate = searchParams.get("date") || todayWib;
    const floorIdRaw = searchParams.get("floorId");
    const floorId = floorIdRaw && /^\d+$/.test(floorIdRaw) ? Number(floorIdRaw) : null;

    const periodLabel = `${startDate} s/d ${endDate}`;
    const exportedBy = auth.user?.fullName || auth.user?.name || "Admin";
    let payload = {};
    let downloadName = `Laporan_${type}_${todayWib}`;

    if (type === "executive_monthly") {
      const { sql: dateWhere, params } = buildDateFilterSql(startDate, endDate, 1);

      const [statusRes, floorCatRes, paymentRes, txRes, deskRes] = await Promise.all([
        query(
          `SELECT
             b.status,
             COUNT(DISTINCT b.id)::int AS order_count,
             COALESCE(SUM(COALESCE(b.duration_hours, 1)), 0)::int AS total_hours,
             COALESCE(SUM(b.total_amount), 0)::bigint AS gross_amount,
             COALESCE(SUM(COALESCE(p.channel_fee, 0)), 0)::bigint AS channel_fee,
             COALESCE(SUM(COALESCE(b.points_used, 0)), 0)::int AS points_used
           FROM public.bookings b
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           LEFT JOIN public.payments p ON p.booking_id = b.id
           ${dateWhere}
           GROUP BY b.status
           ORDER BY gross_amount DESC`,
          params
        ),
        query(
          `SELECT
             COALESCE(dr.name, rm.name, fl.name, 'Lantai 1') AS floor_name,
             COALESCE(dk.space_category, 'Coworking Desk') AS space_category,
             COUNT(DISTINCT b.id)::int AS paid_orders,
             COALESCE(SUM(COALESCE(b.duration_hours, 1)), 0)::int AS total_hours,
             COALESCE(SUM(bd.final_price), 0)::bigint AS gross_revenue,
             COALESCE(SUM(COALESCE(p.channel_fee, 0)), 0)::bigint AS channel_fee
           FROM public.bookings b
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           LEFT JOIN public.rooms rm ON ts.room_id = rm.id
           LEFT JOIN public.rooms fl ON b.floor_id = fl.id
           LEFT JOIN public.payments p ON p.booking_id = b.id
           LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
           LEFT JOIN public.desks dk ON bd.desk_id = dk.id
           LEFT JOIN public.rooms dr ON dk.room_id = dr.id
           ${dateWhere ? `${dateWhere} AND` : "WHERE"} b.status IN ('PAID', 'CONFIRMED')
           GROUP BY floor_name, space_category
           ORDER BY gross_revenue DESC`,
          params
        ),
        query(
          `SELECT
             COALESCE(NULLIF(p.payment_method, ''), 'CASH / KASIR') AS payment_method,
             COUNT(DISTINCT b.id)::int AS tx_count,
             COALESCE(SUM(b.total_amount), 0)::bigint AS gross_paid,
             COALESCE(SUM(COALESCE(p.channel_fee, 0)), 0)::bigint AS channel_fee
           FROM public.bookings b
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           LEFT JOIN public.payments p ON p.booking_id = b.id
           ${dateWhere ? `${dateWhere} AND` : "WHERE"} b.status IN ('PAID', 'CONFIRMED')
           GROUP BY payment_method
           ORDER BY gross_paid DESC`,
          params
        ),
        query(
          `SELECT
             b.booking_code,
             TO_CHAR(COALESCE(b.booking_date, ts.slot_date, DATE(b.created_at)), 'YYYY-MM-DD') AS booking_date,
             COALESCE(TO_CHAR(b.start_time, 'HH24:MI'), TO_CHAR(ts.start_time, 'HH24:MI'), '--:--') || '–' || COALESCE(TO_CHAR(b.end_time, 'HH24:MI'), TO_CHAR(ts.end_time, 'HH24:MI'), '--:--') AS time_range,
             COALESCE(u.name, 'Tamu Walk-in') AS customer_name,
             COALESCE(NULLIF(STRING_AGG(DISTINCT dr.name, ', '), ''), rm.name, fl.name, 'Lantai 1') AS floor_name,
             COALESCE(STRING_AGG(COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text), ', '), '-') AS desks_label,
             COALESCE(b.duration_hours, 1)::int AS duration_hours,
             COALESCE(NULLIF(p.payment_method, ''), 'KASIR') AS payment_method,
             COALESCE(b.total_amount, 0)::bigint AS total_amount,
             COALESCE(p.channel_fee, 0)::bigint AS channel_fee,
             b.status
           FROM public.bookings b
           LEFT JOIN public.users u ON b.user_id = u.id
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           LEFT JOIN public.rooms rm ON ts.room_id = rm.id
           LEFT JOIN public.rooms fl ON b.floor_id = fl.id
           LEFT JOIN public.payments p ON p.booking_id = b.id
           LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
           LEFT JOIN public.desks dk ON bd.desk_id = dk.id
           LEFT JOIN public.rooms dr ON dk.room_id = dr.id
           ${dateWhere}
           GROUP BY b.id, u.name, ts.slot_date, ts.start_time, ts.end_time, rm.name, fl.name, p.payment_method, p.channel_fee
           ORDER BY b.created_at DESC
           LIMIT 500`,
          params
        ),
        query(
          `SELECT
             COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) AS desk_number,
             COALESCE(rm.name, 'Lantai 1') AS floor_name,
             COALESCE(dk.space_category, 'Coworking Desk') AS space_category,
             COALESCE(dk.hourly_price, 0)::int AS hourly_price,
             COUNT(DISTINCT CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN b.id END)::int AS total_sessions,
             COALESCE(SUM(CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN COALESCE(b.duration_hours, 1) ELSE 0 END), 0)::int AS total_hours,
             COALESCE(SUM(CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN bd.final_price ELSE 0 END), 0)::bigint AS total_revenue
           FROM public.desks dk
           LEFT JOIN public.rooms rm ON dk.room_id = rm.id
           LEFT JOIN public.booking_desks bd ON bd.desk_id = dk.id
           LEFT JOIN public.bookings b ON bd.booking_id = b.id
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           ${dateWhere ? `${dateWhere}` : ""}
           GROUP BY dk.id, rm.name
           ORDER BY total_revenue DESC, dk.id ASC`,
          params
        ),
      ]);

      const daysInPeriod = Math.max(
        1,
        Math.round((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) + 1
      );
      const maxOpHours = daysInPeriod * 15; // 08:00 - 23:00

      const summaryStatusRows = statusRes.rows;
      const paidSummary = summaryStatusRows.filter((r) => ["PAID", "CONFIRMED"].includes(r.status));
      const paidOrders = paidSummary.reduce((acc, r) => acc + Number(r.order_count || 0), 0);
      const totalOrders = summaryStatusRows.reduce((acc, r) => acc + Number(r.order_count || 0), 0);
      const paidGross = paidSummary.reduce((acc, r) => acc + Number(r.gross_amount || 0), 0);
      const paidFee = paidSummary.reduce((acc, r) => acc + Number(r.channel_fee || 0), 0);
      const totalPointsUsed = summaryStatusRows.reduce((acc, r) => acc + Number(r.points_used || 0), 0);

      payload = {
        periodLabel,
        exportedBy,
        kpis: {
          totalOrders,
          paidOrders,
          avgOrderValue: paidOrders > 0 ? Math.round(paidGross / paidOrders) : 0,
          totalPointsUsed,
          netRevenue: Math.max(0, paidGross - paidFee),
        },
        summaryStatusRows,
        floorCategoryRows: floorCatRes.rows,
        paymentRows: paymentRes.rows,
        transactions: txRes.rows,
        deskOccupancyRows: deskRes.rows.map((d) => ({
          ...d,
          occupancy_pct: Math.min(100, Number(((Number(d.total_hours || 0) / maxOpHours) * 100).toFixed(1))),
        })),
      };
      downloadName = `Laporan_Eksekutif_${startDate}_${endDate}`;
    } else if (type === "occupancy") {
      const { sql: dateWhere, params } = buildDateFilterSql(startDate, endDate, 1);

      const [deskRes, sessionsRes] = await Promise.all([
        query(
          `SELECT
             COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) AS desk_number,
             COALESCE(rm.name, 'Lantai 1') AS floor_name,
             COALESCE(dk.space_category, 'Coworking Desk') AS space_category,
             dk.is_active,
             COUNT(DISTINCT CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN b.id END)::int AS total_sessions,
             COUNT(DISTINCT CASE WHEN b.status IN ('PAID', 'CONFIRMED') AND bd.checked_in_at IS NOT NULL THEN bd.id END)::int AS checked_in_count,
             COUNT(DISTINCT CASE WHEN b.status IN ('PAID', 'CONFIRMED') AND bd.checked_in_at IS NULL AND COALESCE(bd.booking_date, b.booking_date, ts.slot_date) < CURRENT_DATE THEN bd.id END)::int AS no_show_count,
             COALESCE(SUM(CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN COALESCE(b.duration_hours, 1) ELSE 0 END), 0)::int AS total_hours,
             COALESCE(SUM(CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN bd.final_price ELSE 0 END), 0)::bigint AS total_revenue
           FROM public.desks dk
           LEFT JOIN public.rooms rm ON dk.room_id = rm.id
           LEFT JOIN public.booking_desks bd ON bd.desk_id = dk.id
           LEFT JOIN public.bookings b ON bd.booking_id = b.id
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           ${dateWhere ? `${dateWhere}` : ""}
           GROUP BY dk.id, rm.name
           ORDER BY total_hours DESC, dk.id ASC`,
          params
        ),
        query(
          `SELECT
             EXTRACT(HOUR FROM COALESCE(bd.start_time, b.start_time, ts.start_time))::int AS start_hour,
             COALESCE(b.duration_hours, 1)::int AS duration_hours,
             COALESCE(bd.final_price, 0)::bigint AS desk_revenue
           FROM public.booking_desks bd
           JOIN public.bookings b ON bd.booking_id = b.id
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           ${dateWhere ? `${dateWhere} AND` : "WHERE"} b.status IN ('PAID', 'CONFIRMED')`,
          params
        ),
      ]);

      const daysInPeriod = Math.max(
        1,
        Math.round((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) + 1
      );
      const maxOpHours = daysInPeriod * 15;

      const deskRows = deskRes.rows.map((d) => ({
        ...d,
        occupancy_pct: Math.min(100, Number(((Number(d.total_hours || 0) / maxOpHours) * 100).toFixed(1))),
      }));

      const hourBuckets = {};
      for (let h = 8; h <= 22; h += 1) {
        hourBuckets[h] = {
          hour_label: `${String(h).padStart(2, "0")}:00 - ${String(h + 1).padStart(2, "0")}:00`,
          booking_count: 0,
          desk_units: 0,
          revenue: 0,
        };
      }
      sessionsRes.rows.forEach((s) => {
        const sh = Number(s.start_hour ?? 9);
        const dur = Math.max(1, Math.min(15, Number(s.duration_hours || 1)));
        const perHourRev = Math.round(Number(s.desk_revenue || 0) / dur);
        for (let offset = 0; offset < dur; offset += 1) {
          const h = sh + offset;
          if (hourBuckets[h]) {
            hourBuckets[h].booking_count += 1;
            hourBuckets[h].desk_units += 1;
            hourBuckets[h].revenue += perHourRev;
          }
        }
      });

      const activeDesks = deskRows.filter((d) => d.is_active !== false).length;
      const totalHours = deskRows.reduce((acc, d) => acc + Number(d.total_hours || 0), 0);
      const checkedInCount = deskRows.reduce((acc, d) => acc + Number(d.checked_in_count || 0), 0);
      const noShowCount = deskRows.reduce((acc, d) => acc + Number(d.no_show_count || 0), 0);
      const avgOccupancyPct =
        deskRows.length > 0
          ? deskRows.reduce((acc, d) => acc + Number(d.occupancy_pct || 0), 0) / deskRows.length
          : 0;

      payload = {
        periodLabel,
        exportedBy,
        kpis: { activeDesks, totalHours, checkedInCount, noShowCount, avgOccupancyPct },
        deskRows,
        peakHours: Object.values(hourBuckets),
      };
      downloadName = `Okupansi_Jam_Sibuk_${startDate}_${endDate}`;
    } else if (type === "shift_closing") {
      const [methodRes, txRes] = await Promise.all([
        query(
          `SELECT
             COALESCE(NULLIF(p.payment_method, ''), 'CASH / KASIR') AS payment_method,
             COUNT(DISTINCT b.id)::int AS tx_count,
             COALESCE(SUM(COALESCE(p.amount_paid, b.total_amount)), 0)::bigint AS gross_amount,
             COALESCE(SUM(COALESCE(p.channel_fee, 0)), 0)::bigint AS channel_fee
           FROM public.bookings b
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           LEFT JOIN public.payments p ON p.booking_id = b.id
           WHERE b.status IN ('PAID', 'CONFIRMED')
             AND DATE(COALESCE(p.paid_at, b.created_at) AT TIME ZONE 'Asia/Jakarta') = $1::date
           GROUP BY payment_method
           ORDER BY gross_amount DESC`,
          [shiftDate]
        ),
        query(
          `SELECT
             b.booking_code,
             TO_CHAR(COALESCE(p.paid_at, b.created_at) AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS paid_time,
             COALESCE(u.name, 'Tamu Walk-in') AS customer_name,
             COALESCE(STRING_AGG(COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text), ', '), '-') AS desks_label,
             COALESCE(b.duration_hours, 1)::int AS duration_hours,
             COALESCE(NULLIF(p.payment_method, ''), 'CASH') AS payment_method,
             COALESCE(p.amount_paid, b.total_amount, 0)::bigint AS amount_paid,
             COALESCE(p.channel_fee, 0)::bigint AS channel_fee,
             b.status
           FROM public.bookings b
           LEFT JOIN public.users u ON b.user_id = u.id
           LEFT JOIN public.payments p ON p.booking_id = b.id
           LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
           LEFT JOIN public.desks dk ON bd.desk_id = dk.id
           WHERE b.status IN ('PAID', 'CONFIRMED')
             AND DATE(COALESCE(p.paid_at, b.created_at) AT TIME ZONE 'Asia/Jakarta') = $1::date
           GROUP BY b.id, u.name, p.paid_at, p.payment_method, p.amount_paid, p.channel_fee
           ORDER BY COALESCE(p.paid_at, b.created_at) DESC`,
          [shiftDate]
        ),
      ]);

      const methodRows = methodRes.rows;
      let cashTotal = 0;
      let nonCashTotal = 0;
      let totalFee = 0;
      let totalPaidCount = 0;
      methodRows.forEach((m) => {
        const name = String(m.payment_method || "").toUpperCase();
        const gross = Number(m.gross_amount || 0);
        const fee = Number(m.channel_fee || 0);
        totalFee += fee;
        totalPaidCount += Number(m.tx_count || 0);
        if (name.includes("CASH") || name.includes("TUNAI") || name.includes("KASIR")) {
          cashTotal += gross;
        } else {
          nonCashTotal += gross;
        }
      });

      payload = {
        shiftDate,
        exportedBy,
        kpis: {
          totalPaidCount,
          cashTotal,
          nonCashTotal,
          totalFee,
          netTotal: Math.max(0, cashTotal + nonCashTotal - totalFee),
        },
        methodRows,
        transactions: txRes.rows,
      };
      downloadName = `Tutup_Shift_Kasir_${shiftDate}`;
    } else if (type === "finance_points") {
      const { sql: dateWhere, params } = buildDateFilterSql(startDate, endDate, 1);

      const [ledgerRes, memberRes] = await Promise.all([
        query(
          `SELECT
             b.booking_code,
             TO_CHAR(COALESCE(b.booking_date, ts.slot_date, DATE(b.created_at)), 'YYYY-MM-DD') AS booking_date,
             COALESCE(u.name, 'Tamu Walk-in') AS customer_name,
             COALESCE(NULLIF(p.payment_method, ''), 'CASH') AS payment_method,
             COALESCE(b.total_amount, 0)::bigint AS gross_amount,
             COALESCE(p.channel_fee, 0)::bigint AS channel_fee,
             COALESCE(b.points_used, 0)::int AS points_used,
             COALESCE(b.points_earned, 0)::int AS points_earned
           FROM public.bookings b
           LEFT JOIN public.users u ON b.user_id = u.id
           LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
           LEFT JOIN public.payments p ON p.booking_id = b.id
           ${dateWhere ? `${dateWhere} AND` : "WHERE"} b.status IN ('PAID', 'CONFIRMED')
           ORDER BY b.created_at DESC
           LIMIT 500`,
          params
        ),
        query(
          `SELECT
             u.name,
             u.email,
             COALESCE(u.phone_number, '-') AS phone_number,
             COUNT(DISTINCT CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN b.id END)::int AS paid_orders,
             COALESCE(SUM(CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN b.total_amount ELSE 0 END), 0)::bigint AS total_spent,
             COALESCE(u.points_balance, 0)::int AS points_balance
           FROM public.users u
           LEFT JOIN public.bookings b ON b.user_id = u.id
           WHERE u.role = 'USER'
           GROUP BY u.id
           ORDER BY points_balance DESC, total_spent DESC`
        ),
      ]);

      const ledgerRows = ledgerRes.rows;
      const grossTotal = ledgerRows.reduce((acc, r) => acc + Number(r.gross_amount || 0), 0);
      const feeTotal = ledgerRows.reduce((acc, r) => acc + Number(r.channel_fee || 0), 0);
      const pointsUsedTotal = ledgerRows.reduce((acc, r) => acc + Number(r.points_used || 0), 0);
      const pointsEarnedTotal = ledgerRows.reduce((acc, r) => acc + Number(r.points_earned || 0), 0);

      payload = {
        periodLabel,
        exportedBy,
        kpis: {
          grossTotal,
          feeTotal,
          pointsUsedTotal,
          pointsEarnedTotal,
          netTotal: Math.max(0, grossTotal - feeTotal),
        },
        ledgerRows,
        memberPointRows: memberRes.rows,
      };
      downloadName = `Keuangan_Poin_${startDate}_${endDate}`;
    } else if (type === "floor_inventory") {
      const floorParams = floorId ? [floorId] : [];
      const [deskRes, floorRes] = await Promise.all([
        query(
          `SELECT
             dk.id,
             COALESCE(rm.name, 'Lantai 1') AS floor_name,
             COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) AS desk_number,
             COALESCE(dk.space_category, 'Coworking Desk') AS space_category,
             COALESCE(dk.hourly_price, 0)::int AS hourly_price,
             COALESCE(dk.pos_x, 0)::int AS pos_x,
             COALESCE(dk.pos_y, 0)::int AS pos_y,
             COALESCE(dk.width_cells, 1)::int AS width_cells,
             COALESCE(dk.height_cells, 1)::int AS height_cells,
             COALESCE(dk.is_active, TRUE) AS is_active,
             COUNT(DISTINCT CASE WHEN b.status IN ('PAID', 'CONFIRMED') THEN b.id END)::int AS booking_count
           FROM public.desks dk
           LEFT JOIN public.rooms rm ON dk.room_id = rm.id
           LEFT JOIN public.booking_desks bd ON bd.desk_id = dk.id
           LEFT JOIN public.bookings b ON bd.booking_id = b.id
           ${floorId ? "WHERE dk.room_id = $1" : ""}
           GROUP BY dk.id, rm.id, rm.name, rm.floor_number
           ORDER BY COALESCE(rm.floor_number, rm.id) ASC, dk.desk_number ASC, dk.id ASC`,
          floorParams
        ),
        query(
          `SELECT
             rm.id,
             COALESCE(rm.floor_number, rm.id)::int AS floor_number,
             rm.name,
             COALESCE(rm.room_type, 'Coworking Floor') AS room_type,
             COALESCE(rm.grid_cols, 12)::int AS grid_cols,
             COALESCE(rm.grid_rows, 10)::int AS grid_rows,
             COUNT(dk.id)::int AS desk_count,
             COUNT(dk.id) FILTER (WHERE COALESCE(dk.is_active, TRUE) = TRUE)::int AS active_count,
             COALESCE(ROUND(AVG(dk.hourly_price)), 0)::int AS avg_price
           FROM public.rooms rm
           LEFT JOIN public.desks dk ON dk.room_id = rm.id
           ${floorId ? "WHERE rm.id = $1" : ""}
           GROUP BY rm.id
           ORDER BY COALESCE(rm.floor_number, rm.id) ASC, rm.id ASC`,
          floorParams
        ),
      ]);

      payload = {
        floorLabel: floorId && floorRes.rows[0] ? floorRes.rows[0].name : "Semua Lantai",
        exportedBy,
        deskRows: deskRes.rows,
        floorRows: floorRes.rows,
      };
      downloadName = floorId ? `Inventaris_Meja_Lantai_${floorId}_${todayWib}` : `Inventaris_Meja_Selasar_${todayWib}`;
    }

    const buffer = await buildExcelBuffer(type, payload, {
      dateRange: periodLabel,
      exportedBy,
    });

    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${safeFilename(downloadName)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/admin/export-reports error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal menyusun laporan Excel: " + error.message },
      { status: 500 }
    );
  }
}
