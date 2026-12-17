import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";

async function ensureFeedbackTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS public.booking_feedbacks (
      id SERIAL PRIMARY KEY,
      booking_id INTEGER NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      comment TEXT DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

export async function GET(request, { params }) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    await ensureFeedbackTable();
    const { code } = await params;
    const bookingCode = String(code || "").trim().toUpperCase();

    const res = await query(
      `SELECT bf.id, bf.rating, bf.comment, bf.created_at, bf.updated_at
       FROM public.booking_feedbacks bf
       JOIN public.bookings b ON b.id = bf.booking_id
       WHERE b.booking_code = $1
         AND (b.user_id = $2 OR $3 = TRUE)
       LIMIT 1`,
      [bookingCode, auth.user.id, ["ADMIN", "OFFICER", "KASIR"].includes(auth.user.role)]
    );

    return NextResponse.json({
      success: true,
      feedback: res.rows[0] || null,
    });
  } catch (err) {
    console.error("GET /api/bookings/[code]/feedback error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    await ensureFeedbackTable();
    const { code } = await params;
    const bookingCode = String(code || "").trim().toUpperCase();
    const body = await request.json();
    const rating = Number(body?.rating || 0);
    const comment = String(body?.comment || "").trim().slice(0, 500);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, error: "Pilih rating antara 1 hingga 5 bintang." }, { status: 400 });
    }

    const bookingRes = await query(
      `SELECT id, user_id, status
       FROM public.bookings
       WHERE booking_code = $1
       LIMIT 1`,
      [bookingCode]
    );
    if (bookingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Booking tidak ditemukan." }, { status: 404 });
    }
    const booking = bookingRes.rows[0];
    if (Number(booking.user_id) !== Number(auth.user.id)) {
      return NextResponse.json({ success: false, error: "Hanya pemilik pesanan yang dapat memberi ulasan." }, { status: 403 });
    }
    if (!["PAID", "CONFIRMED"].includes(String(booking.status || "").toUpperCase())) {
      return NextResponse.json({ success: false, error: "Ulasan hanya dapat dikirim untuk pesanan Lunas." }, { status: 400 });
    }

    const saveRes = await query(
      `INSERT INTO public.booking_feedbacks (booking_id, user_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (booking_id)
       DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = CURRENT_TIMESTAMP
       RETURNING id, rating, comment, created_at, updated_at`,
      [booking.id, auth.user.id, rating, comment]
    );

    await recordAuditLog({
      tableName: "booking_feedbacks",
      recordId: saveRes.rows[0].id,
      actionType: "INSERT",
      changedBy: auth.user?.email || auth.user?.fullName || "Member",
    });

    return NextResponse.json({
      success: true,
      message: "Terima kasih atas ulasan Anda untuk pengalaman bekerja di Selasar.",
      feedback: saveRes.rows[0],
    });
  } catch (err) {
    console.error("POST /api/bookings/[code]/feedback error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
