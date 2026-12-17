import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";

function parseTimeToMinutes(hhmm) {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToHhmm(totalMin) {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export async function POST(request) {
  const auth = await requireStaff(request, ["ADMIN", "OFFICER", "KASIR"]);
  if (auth.error) return auth.error;

  const pool = getPool();
  const client = await pool.connect();

  try {
    const body = await request.json();
    const bookingCode = String(body?.bookingCode || "").trim().toUpperCase();
    const addHours = Number(body?.addHours || 1);

    if (!bookingCode || ![1, 2, 3, 4].includes(addHours)) {
      return NextResponse.json(
        { success: false, error: "Kode booking dan tambahan jam (1-4 jam) wajib diisi." },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    const bookingRes = await client.query(
      `SELECT
         b.id,
         b.booking_code,
         b.status,
         COALESCE(b.duration_hours, 1)::int AS duration_hours,
         COALESCE(b.total_amount, 0)::bigint AS total_amount,
         TO_CHAR(COALESCE(b.booking_date, ts.slot_date), 'YYYY-MM-DD') AS booking_date,
         TO_CHAR(COALESCE(b.start_time, ts.start_time), 'HH24:MI') AS start_time,
         TO_CHAR(COALESCE(b.end_time, ts.end_time), 'HH24:MI') AS end_time
       FROM public.bookings b
       LEFT JOIN public.time_slots ts ON ts.id = b.slot_id
       WHERE b.booking_code = $1
       FOR UPDATE OF b`,
      [bookingCode]
    );

    if (bookingRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ success: false, error: "Booking tidak ditemukan." }, { status: 404 });
    }

    const booking = bookingRes.rows[0];
    if (!["PAID", "CONFIRMED"].includes(String(booking.status || "").toUpperCase())) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Hanya sesi berstatus Lunas / Terkonfirmasi yang bisa diperpanjang." },
        { status: 400 }
      );
    }

    const currentEndMin = parseTimeToMinutes(booking.end_time);
    const newEndMin = currentEndMin + addHours * 60;
    if (newEndMin > 23 * 60) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Perpanjangan melebihi jam operasional tutup (23:00 WIB)." },
        { status: 400 }
      );
    }

    const currentEndStr = minutesToHhmm(currentEndMin);
    const newEndStr = minutesToHhmm(newEndMin);

    const desksRes = await client.query(
      `SELECT
         bd.id AS bd_id,
         bd.desk_id,
         COALESCE(bd.final_price, 0)::int AS final_price,
         COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) AS desk_number,
         COALESCE(dk.hourly_price, 25000)::int AS hourly_price
       FROM public.booking_desks bd
       JOIN public.desks dk ON dk.id = bd.desk_id
       WHERE bd.booking_id = $1`,
      [booking.id]
    );

    if (desksRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ success: false, error: "Unit meja booking tidak ditemukan." }, { status: 400 });
    }

    const deskIds = desksRes.rows.map((d) => Number(d.desk_id));
    const conflictRes = await client.query(
      `SELECT DISTINCT COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) AS desk_number, b2.booking_code
       FROM public.booking_desks bd2
       JOIN public.bookings b2 ON b2.id = bd2.booking_id
       JOIN public.desks dk ON dk.id = bd2.desk_id
       LEFT JOIN public.time_slots ts2 ON ts2.id = bd2.slot_id
       WHERE bd2.desk_id = ANY($1::int[])
         AND b2.id <> $2
         AND b2.status IN ('PAID', 'CONFIRMED', 'PENDING')
         AND COALESCE(bd2.booking_date, b2.booking_date, ts2.slot_date) = $3::date
         AND COALESCE(bd2.start_time, b2.start_time, ts2.start_time) < $5::time
         AND COALESCE(bd2.end_time, b2.end_time, ts2.end_time) > $4::time`,
      [deskIds, booking.id, booking.booking_date, currentEndStr, newEndStr]
    );

    if (conflictRes.rows.length > 0) {
      await client.query("ROLLBACK");
      const names = conflictRes.rows.map((c) => `${c.desk_number} (${c.booking_code})`).join(", ");
      return NextResponse.json(
        { success: false, error: `Bentrok jadwal dengan sesi berikutnya di meja: ${names}` },
        { status: 409 }
      );
    }

    let extraTotal = 0;
    for (const d of desksRes.rows) {
      const addPrice = Number(d.hourly_price || 25000) * addHours;
      extraTotal += addPrice;
      await client.query(
        `UPDATE public.booking_desks
         SET end_time = $1::time,
             final_price = COALESCE(final_price, 0) + $2
         WHERE id = $3`,
        [newEndStr, addPrice, d.bd_id]
      );
    }

    const newDuration = Number(booking.duration_hours || 1) + addHours;
    const newTotalAmount = Number(booking.total_amount || 0) + extraTotal;

    await client.query(
      `UPDATE public.bookings
       SET end_time = $1::time,
           duration_hours = $2,
           total_amount = $3
       WHERE id = $4`,
      [newEndStr, newDuration, newTotalAmount, booking.id]
    );

    await client.query("COMMIT");

    await recordAuditLog({
      tableName: "bookings",
      recordId: booking.id,
      actionType: "EXTEND_SESSION",
      changedBy: auth.user?.fullName || auth.user?.email || "Staff",
    });

    return NextResponse.json({
      success: true,
      message: `Sesi ${bookingCode} diperpanjang +${addHours} jam hingga ${newEndStr} WIB (Tambahan Rp ${extraTotal.toLocaleString("id-ID")}).`,
      bookingCode,
      newEndTime: newEndStr,
      newDurationHours: newDuration,
      extraFee: extraTotal,
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("POST /api/admin/monitoring/extend error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  } finally {
    client.release();
  }
}
