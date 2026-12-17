import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { sendBookingInvoiceEmail } from "@/lib/invoice-mailer";

export async function POST(request, { params }) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    const { code } = await params;
    const bookingCode = String(code || "").trim().toUpperCase();
    if (!bookingCode) {
      return NextResponse.json({ success: false, error: "Kode booking wajib disertakan." }, { status: 400 });
    }

    const res = await query(
      `SELECT b.id, b.user_id, b.status, u.email AS user_email
       FROM public.bookings b
       LEFT JOIN public.users u ON u.id = b.user_id
       WHERE UPPER(b.booking_code) = UPPER($1)
       LIMIT 1`,
      [bookingCode]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    const booking = res.rows[0];
    const isStaff = ["ADMIN", "OFFICER", "KASIR"].includes(String(auth.user?.role || "").toUpperCase());
    if (Number(booking.user_id) !== Number(auth.user.id) && !isStaff) {
      return NextResponse.json({ success: false, error: "Anda tidak memiliki akses ke pesanan ini." }, { status: 403 });
    }

    if (!["PAID", "CONFIRMED"].includes(String(booking.status || "").toUpperCase())) {
      return NextResponse.json(
        { success: false, error: "Invoice hanya dapat dikirim untuk pesanan berstatus Lunas / Terkonfirmasi." },
        { status: 400 }
      );
    }

    if (!booking.user_email) {
      return NextResponse.json(
        { success: false, error: "Email pengguna pada akun ini belum terdaftar." },
        { status: 400 }
      );
    }

    const mailRes = await sendBookingInvoiceEmail(bookingCode, { force: true });
    if (!mailRes?.delivered) {
      return NextResponse.json(
        {
          success: false,
          error: mailRes?.error || mailRes?.reason || "Gagal mengirim email invoice melalui server SMTP.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      to: mailRes.to,
      via: mailRes.via || "smtp",
      message: `Invoice berhasil dikirim ke ${mailRes.to}. Periksa folder Inbox atau Spam jika belum terlihat.`,
    });
  } catch (err) {
    console.error("POST /api/bookings/[code]/invoice error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
