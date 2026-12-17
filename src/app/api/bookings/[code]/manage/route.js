import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { ensurePointsSchema, refundBookingPoints } from "@/lib/points";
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

function getTodayWib() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function POST(request, { params }) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { code } = await params;
  const bookingCode = String(code || "").trim().toUpperCase();
  if (!bookingCode) {
    return NextResponse.json({ success: false, error: "Kode booking wajib disertakan." }, { status: 400 });
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    const body = await request.json();
    const action = String(body?.action || "").trim().toUpperCase();
    if (!["CANCEL", "RESCHEDULE"].includes(action)) {
      return NextResponse.json({ success: false, error: "Aksi tidak valid." }, { status: 400 });
    }

    await client.query("BEGIN");
    await ensurePointsSchema(client);

    const bookingRes = await client.query(
      `SELECT
         b.id,
         b.user_id,
         b.booking_code,
         b.status,
         COALESCE(b.total_amount, 0)::int AS total_amount,
         COALESCE(b.points_used, 0)::int AS points_used,
         COALESCE(b.points_earned, 0)::int AS points_earned,
         COALESCE(b.points_refunded, FALSE) AS points_refunded,
         COALESCE(b.duration_hours, 1)::int AS duration_hours,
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
      return NextResponse.json({ success: false, error: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    const booking = bookingRes.rows[0];
    const isStaff = ["ADMIN", "OFFICER", "KASIR"].includes(String(auth.user?.role || "").toUpperCase());
    if (Number(booking.user_id) !== Number(auth.user.id) && !isStaff) {
      await client.query("ROLLBACK");
      return NextResponse.json({ success: false, error: "Anda tidak memiliki akses ke pesanan ini." }, { status: 403 });
    }

    const upperStatus = String(booking.status || "").toUpperCase();
    if (!["PENDING", "PAID", "CONFIRMED"].includes(upperStatus)) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: `Pesanan berstatus ${upperStatus} tidak dapat diubah.` },
        { status: 400 }
      );
    }

    // Check H-2 hours rule for PAID / CONFIRMED bookings (member self-service)
    if (!isStaff && ["PAID", "CONFIRMED"].includes(upperStatus) && booking.booking_date && booking.start_time) {
      const startMs = new Date(`${booking.booking_date}T${booking.start_time}:00+07:00`).getTime();
      if (Number.isFinite(startMs) && startMs - Date.now() < 2 * 60 * 60 * 1000) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, error: "Perubahan atau pembatalan mandiri hanya diperbolehkan maksimal H-2 jam sebelum sesi dimulai." },
          { status: 400 }
        );
      }
    }

    if (action === "CANCEL") {
      // Prevent cancelling already checked-in sessions
      const checkedInRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM public.booking_desks WHERE booking_id = $1 AND checked_in_at IS NOT NULL`,
        [booking.id]
      );
      if (Number(checkedInRes.rows[0]?.cnt || 0) > 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, error: "Pesanan yang sudah check-in tidak dapat dibatalkan." },
          { status: 400 }
        );
      }

      await client.query(
        `UPDATE public.bookings SET status = 'CANCELLED' WHERE id = $1`,
        [booking.id]
      );
      await client.query(
        `UPDATE public.booking_desks SET desk_status = 'CANCELLED' WHERE booking_id = $1`,
        [booking.id]
      );

      // Refund points_used atomically first
      const refundedUsedPoints = await refundBookingPoints(booking.id, client);

      // For PAID/CONFIRMED orders, convert paid amount into points and reverse any earned cashback points
      let convertedCashPoints = 0;
      if (["PAID", "CONFIRMED"].includes(upperStatus) && booking.user_id) {
        const reclaimEarned = Number(booking.points_earned || 0);
        if (reclaimEarned > 0) {
          await client.query(
            `UPDATE public.users SET points_balance = GREATEST(0, COALESCE(points_balance, 0) - $1) WHERE id = $2`,
            [reclaimEarned, booking.user_id]
          );
          await client.query(
            `INSERT INTO public.point_transactions (user_id, booking_id, delta_amount, tx_type, note)
             VALUES ($1, $2, $3, 'ADJUST', 'Penarikan cashback poin akibat pembatalan booking')`,
            [booking.user_id, booking.id, -reclaimEarned]
          ).catch(() => {});
        }

        if (Number(booking.total_amount || 0) > 0) {
          convertedCashPoints = Number(booking.total_amount);
          await client.query(
            `UPDATE public.users SET points_balance = COALESCE(points_balance, 0) + $1 WHERE id = $2`,
            [convertedCashPoints, booking.user_id]
          );
          await client.query(
            `INSERT INTO public.point_transactions (user_id, booking_id, delta_amount, tx_type, note)
             VALUES ($1, $2, $3, 'REFUND', 'Pengembalian dana pembatalan H-2 jam ke Poin Selasar')`,
            [booking.user_id, booking.id, convertedCashPoints]
          ).catch(() => {});
        }
      }

      await client.query("COMMIT");

      await recordAuditLog({
        tableName: "bookings",
        recordId: booking.id,
        actionType: "BOOKING_CANCELLED",
        changedBy: auth.user?.email || auth.user?.fullName || "Member",
      });

      const totalPointsBack = refundedUsedPoints + convertedCashPoints;
      return NextResponse.json({
        success: true,
        message:
          totalPointsBack > 0
            ? `Pesanan ${bookingCode} dibatalkan. ${totalPointsBack.toLocaleString("id-ID")} Poin Selasar dikembalikan ke akun Anda.`
            : `Pesanan ${bookingCode} berhasil dibatalkan.`,
        refundedPoints: totalPointsBack,
      });
    }

    // RESCHEDULE action
    const newDate = String(body?.bookingDate || "").trim();
    const newStart = String(body?.startTime || "").trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !/^\d{2}:\d{2}$/.test(newStart)) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Format tanggal (YYYY-MM-DD) dan jam mulai (HH:MM) wajib valid." },
        { status: 400 }
      );
    }

    const todayWib = getTodayWib();
    if (newDate < todayWib) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Tanggal penjadwalan ulang tidak boleh di masa lalu." },
        { status: 400 }
      );
    }

    const startMin = parseTimeToMinutes(newStart);
    const duration = Math.max(1, Number(booking.duration_hours || 1));
    const endMin = startMin + duration * 60;
    if (startMin < 8 * 60 || endMin > 23 * 60) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Jadwal baru harus berada di jam operasional (08:00 - 23:00 WIB)." },
        { status: 400 }
      );
    }

    const targetStartMs = new Date(`${newDate}T${newStart}:00+07:00`).getTime();
    if (Number.isFinite(targetStartMs) && targetStartMs <= Date.now()) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Jam mulai baru sudah terlewat." },
        { status: 400 }
      );
    }

    const newEnd = minutesToHhmm(endMin);

    const desksRes = await client.query(
      `SELECT desk_id FROM public.booking_desks WHERE booking_id = $1`,
      [booking.id]
    );
    const deskIds = desksRes.rows.map((r) => Number(r.desk_id));

    if (deskIds.length > 0) {
      const conflictRes = await client.query(
        `SELECT DISTINCT COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text) AS desk_number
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
        [deskIds, booking.id, newDate, newStart, newEnd]
      );

      if (conflictRes.rows.length > 0) {
        await client.query("ROLLBACK");
        const clashList = conflictRes.rows.map((r) => r.desk_number).join(", ");
        return NextResponse.json(
          { success: false, error: `Jadwal bentrok di meja ${clashList} pada ${newDate} ${newStart}-${newEnd}. Pilih jam lain.` },
          { status: 409 }
        );
      }
    }

    await client.query(
      `UPDATE public.bookings
       SET booking_date = $1::date,
           start_time = $2::time,
           end_time = $3::time
       WHERE id = $4`,
      [newDate, newStart, newEnd, booking.id]
    );
    await client.query(
      `UPDATE public.booking_desks
       SET booking_date = $1::date,
           start_time = $2::time,
           end_time = $3::time
       WHERE booking_id = $4`,
      [newDate, newStart, newEnd, booking.id]
    );

    await client.query("COMMIT");

    await recordAuditLog({
      tableName: "bookings",
      recordId: booking.id,
      actionType: "BOOKING_RESCHEDULED",
      changedBy: auth.user?.email || auth.user?.fullName || "Member",
    });

    return NextResponse.json({
      success: true,
      message: `Jadwal berhasil dipindahkan ke ${newDate}, pukul ${newStart}-${newEnd} WIB.`,
      bookingDate: newDate,
      startTime: newStart,
      endTime: newEnd,
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("POST /api/bookings/[code]/manage error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  } finally {
    client.release();
  }
}
