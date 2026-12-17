import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { ensureHourlyLocksSchema, purgeExpiredHourlyLocks } from "@/lib/hourly-locks";

const NON_BOOKABLE = new Set([
  "TOILET",
  "STAIRS",
  "ELEVATOR",
  "ENTRANCE",
  "PANTRY",
  "MUSHOLLA",
  "PRINTER",
]);

export async function POST(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const pool = getPool();
  const client = await pool.connect();

  try {
    const body = await request.json();
    const action = String(body?.action || "LOCK").trim().toUpperCase();
    const date = String(body?.date || "").slice(0, 10);
    const startHour = String(body?.startHour || "").slice(0, 5);
    const endHour = String(body?.endHour || "").slice(0, 5);
    const sessionId = String(body?.sessionId || "").trim().slice(0, 200);
    const rawIds = Array.isArray(body?.deskIds) ? body.deskIds : body?.deskId ? [body.deskId] : [];
    const deskIds = [...new Set(rawIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    const userId = Number(auth.user.id);

    if (!sessionId) {
      return NextResponse.json({ success: false, error: "sessionId wajib disertakan." }, { status: 400 });
    }

    await ensureHourlyLocksSchema(client);
    await purgeExpiredHourlyLocks(client);

    if (action === "UNLOCK_ALL") {
      await client.query(
        `DELETE FROM public.hourly_desk_locks WHERE user_id = $1 AND session_id = $2`,
        [userId, sessionId]
      );
      return NextResponse.json({ success: true });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startHour) || !/^\d{2}:\d{2}$/.test(endHour) || startHour >= endHour) {
      return NextResponse.json({ success: false, error: "Tanggal dan rentang jam tidak valid." }, { status: 400 });
    }

    if (deskIds.length === 0) {
      return NextResponse.json({ success: false, error: "Pilih minimal 1 meja/kursi." }, { status: 400 });
    }

    if (action === "UNLOCK") {
      await client.query(
        `DELETE FROM public.hourly_desk_locks
         WHERE user_id = $1
           AND session_id = $2
           AND desk_id = ANY($3::int[])
           AND booking_date = $4::date
           AND start_time = $5::time
           AND end_time = $6::time`,
        [userId, sessionId, deskIds, date, `${startHour}:00`, `${endHour}:00`]
      );
      return NextResponse.json({ success: true });
    }

    await client.query("BEGIN");

    // Lock the requested desks to eliminate race conditions between concurrent users
    const desksRes = await client.query(
      `SELECT id, desk_number, COALESCE(space_category, 'INDIVIDUAL_DESK') AS space_category
       FROM public.desks
       WHERE id = ANY($1::int[]) AND COALESCE(is_active, TRUE) = TRUE
       FOR UPDATE OF desks`,
      [deskIds]
    );

    if (desksRes.rows.length !== deskIds.length) {
      await client.query("ROLLBACK");
      return NextResponse.json({ success: false, error: "Sebagian meja tidak ditemukan." }, { status: 404 });
    }

    if (desksRes.rows.some((d) => NON_BOOKABLE.has(String(d.space_category || "").toUpperCase()))) {
      await client.query("ROLLBACK");
      return NextResponse.json({ success: false, error: "Fasilitas tidak dapat dikunci." }, { status: 400 });
    }

    // Check existing bookings overlap
    const bookedCheck = await client.query(
      `SELECT bd.desk_id
       FROM public.booking_desks bd
       JOIN public.bookings b ON b.id = bd.booking_id
       LEFT JOIN public.time_slots ts ON ts.id = bd.slot_id
       WHERE bd.desk_id = ANY($1::int[])
         AND b.status NOT IN ('CANCELLED', 'EXPIRED', 'FAILED')
         AND (b.status = 'PAID' OR b.expires_at > NOW())
         AND COALESCE(bd.booking_date, b.booking_date, ts.slot_date) = $2::date
         AND COALESCE(bd.start_time, b.start_time, ts.start_time) < $4::time
         AND COALESCE(bd.end_time, b.end_time, ts.end_time) > $3::time`,
      [deskIds, date, `${startHour}:00`, `${endHour}:00`]
    );

    if (bookedCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { success: false, error: "Meja sudah dipesan oleh pengguna lain pada jam tersebut." },
        { status: 409 }
      );
    }

    // Check active 10-minute locks held by ANY other user or session
    const lockCheck = await client.query(
      `SELECT l.desk_id, d.desk_number
       FROM public.hourly_desk_locks l
       JOIN public.desks d ON d.id = l.desk_id
       WHERE l.desk_id = ANY($1::int[])
         AND l.booking_date = $2::date
         AND l.start_time < $4::time
         AND l.end_time > $3::time
         AND l.expires_at > NOW()
         AND (l.user_id <> $5 OR l.session_id <> $6)`,
      [deskIds, date, `${startHour}:00`, `${endHour}:00`, userId, sessionId]
    );

    if (lockCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      const names = lockCheck.rows.map((r) => r.desk_number).join(", ");
      return NextResponse.json(
        { success: false, error: `Kursi ${names} sedang dikunci sementara (10 menit) oleh pengguna lain.` },
        { status: 409 }
      );
    }

    // Refresh or insert 10-minute hold for this user & session
    await client.query(
      `DELETE FROM public.hourly_desk_locks
       WHERE user_id = $1
         AND session_id = $2
         AND desk_id = ANY($3::int[])
         AND booking_date = $4::date
         AND start_time = $5::time
         AND end_time = $6::time`,
      [userId, sessionId, deskIds, date, `${startHour}:00`, `${endHour}:00`]
    );

    const insRes = await client.query(
      `INSERT INTO public.hourly_desk_locks (desk_id, booking_date, start_time, end_time, session_id, user_id, expires_at)
       SELECT UNNEST($1::int[]), $2::date, $3::time, $4::time, $5::text, $6::bigint, NOW() + INTERVAL '10 minutes'
       RETURNING expires_at`,
      [deskIds, date, `${startHour}:00`, `${endHour}:00`, sessionId, userId]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      expiresAt: insRes.rows[0]?.expires_at || new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("POST /api/availability/lock error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  } finally {
    client.release();
  }
}
