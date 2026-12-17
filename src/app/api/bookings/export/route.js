import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { ensurePointsSchema } from "@/lib/points";
import { buildExcelBuffer } from "@/lib/excel-workbook.server";

function getTodayWib() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    await ensurePointsSchema();

    const { searchParams } = new URL(request.url);
    const view = String(searchParams.get("view") || "all").toLowerCase();
    const range = String(searchParams.get("range") || "ALL").toUpperCase();

    const [userRes, bookingsRes] = await Promise.all([
      query(
        `SELECT name, email, COALESCE(points_balance, 0)::int AS points_balance
         FROM public.users
         WHERE id = $1
         LIMIT 1`,
        [auth.user.id]
      ),
      query(
        `SELECT
           b.id,
           b.booking_code,
           b.total_amount,
           COALESCE(b.points_used, 0)::int AS points_used,
           COALESCE(b.points_earned, 0)::int AS points_earned,
           b.status,
           b.created_at,
           COALESCE(b.duration_hours, 1)::int AS duration_hours,
           COALESCE(NULLIF(STRING_AGG(DISTINCT dr.name, ', '), ''), rm.name, fl.name, 'Lantai 1') AS room_name,
           COALESCE(TO_CHAR(b.start_time, 'HH24:MI'), TO_CHAR(ts.start_time, 'HH24:MI')) AS show_time,
           COALESCE(TO_CHAR(b.end_time, 'HH24:MI'), TO_CHAR(ts.end_time, 'HH24:MI')) AS end_time,
           COALESCE(TO_CHAR(b.booking_date, 'YYYY-MM-DD'), TO_CHAR(ts.slot_date, 'YYYY-MM-DD')) AS show_date,
           COALESCE(NULLIF(p.payment_method, ''), '-') AS payment_method,
           STRING_AGG(
             COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) || COALESCE(' (' || dr.name || ')', ''),
             ', ' ORDER BY dr.id, dk.row_label, dk.seat_number
           ) AS desks_list
         FROM public.bookings b
         LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
         LEFT JOIN public.rooms rm ON ts.room_id = rm.id
         LEFT JOIN public.rooms fl ON b.floor_id = fl.id
         LEFT JOIN public.payments p ON p.booking_id = b.id
         LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
         LEFT JOIN public.desks dk ON bd.desk_id = dk.id
         LEFT JOIN public.rooms dr ON dk.room_id = dr.id
         WHERE b.user_id = $1
         GROUP BY b.id, rm.name, fl.name, ts.start_time, ts.end_time, ts.slot_date, p.payment_method
         ORDER BY b.created_at DESC
         LIMIT 500`,
        [auth.user.id]
      ),
    ]);

    const nowMs = Date.now();
    const filteredBookings = bookingsRes.rows.filter((b) => {
      const upperStatus = String(b.status || "").toUpperCase();
      if (view === "active") {
        if (!["PAID", "CONFIRMED", "PENDING"].includes(upperStatus)) return false;
      } else if (view === "history") {
        if (upperStatus === "PENDING") return false;
      }

      if (range === "30_DAYS" || range === "2_MONTHS" || range === "60_DAYS") {
        const days = range === "30_DAYS" ? 30 : 60;
        const createdMs = new Date(b.created_at).getTime();
        if (Number.isFinite(createdMs) && nowMs - createdMs > days * 24 * 60 * 60 * 1000) {
          return false;
        }
      }
      return true;
    });

    const userRow = userRes.rows[0] || {
      name: auth.user.fullName || auth.user.name || "Member",
      email: auth.user.email || "",
      points_balance: 0,
    };

    const viewLabel = view === "active" ? "Pesanan Aktif" : view === "history" ? "Riwayat Selesai & Batal" : "Semua Pesanan";
    const rangeLabel = range === "30_DAYS" ? "30 Hari Terakhir" : range === "2_MONTHS" || range === "60_DAYS" ? "60 Hari Terakhir" : "Semua Waktu";
    const filterLabel = `${viewLabel} (${rangeLabel})`;

    const buffer = await buildExcelBuffer("user_history", {
      bookings: filteredBookings,
      memberName: userRow.name,
      memberEmail: userRow.email,
      pointsBalance: userRow.points_balance,
      filterLabel,
    });

    const todayStr = getTodayWib();
    const filename = `Riwayat_Booking_Selasar_${todayStr}.xlsx`;

    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/bookings/export error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal mengekspor riwayat booking: " + error.message },
      { status: 500 }
    );
  }
}
