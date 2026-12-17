import nodemailer from "nodemailer";
import QRCode from "qrcode";
import { query } from "@/lib/db";
import { BRAND, BRAND_EMAIL_DOMAIN, ACCENT_COLOR, PRIMARY_TEAL } from "@/lib/brand";
import { VENUE_PROFILE } from "@/config/venue";
import { cleanPaymentMethodName } from "@/lib/payment-methods-db";

const CATEGORY_LABELS = {
  INDIVIDUAL_DESK: "Individual Desk",
  GROUP_DESK: "Group Desk",
};

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

async function ensureInvoiceColumn() {
  if (globalThis.__titikfokusInvoiceColReady) return;
  await query(`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS invoice_sent_at TIMESTAMPTZ`);
  globalThis.__titikfokusInvoiceColReady = true;
}

export async function sendBookingInvoiceEmail(bookingCode, { force = false } = {}) {
  let claimedBookingId = null;
  try {
    const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
    const hasResend = Boolean(process.env.RESEND_API_KEY);
    if (!hasSmtp && !hasResend) {
      return { delivered: false, skipped: true, reason: "SMTP / Resend belum dikonfigurasi di server." };
    }

    await ensureInvoiceColumn();

    const cleanCode = String(bookingCode || "").trim();
    if (!cleanCode) return { delivered: false, skipped: true, reason: "Kode booking tidak valid." };

    // Atomic idempotency guard unless forced resend
    const claimRes = await query(
      force
        ? `UPDATE public.bookings
           SET invoice_sent_at = CURRENT_TIMESTAMP
           WHERE UPPER(booking_code) = UPPER($1)
             AND status IN ('PAID', 'CONFIRMED')
           RETURNING id`
        : `UPDATE public.bookings
           SET invoice_sent_at = CURRENT_TIMESTAMP
           WHERE UPPER(booking_code) = UPPER($1)
             AND status IN ('PAID', 'CONFIRMED')
             AND invoice_sent_at IS NULL
           RETURNING id`,
      [cleanCode]
    );
    if (claimRes.rows.length === 0) {
      return {
        delivered: false,
        skipped: true,
        reason: force ? "Booking belum berstatus Lunas." : "Invoice sudah pernah terkirim atau booking belum Lunas.",
      };
    }
    claimedBookingId = claimRes.rows[0].id;

    const res = await query(
      `SELECT
         b.id,
         b.booking_code,
         b.total_amount,
         COALESCE(b.points_used, 0)::int AS points_used,
         COALESCE(b.points_earned, 0)::int AS points_earned,
         b.status,
         COALESCE(b.duration_hours, 1)::int AS duration_hours,
         TO_CHAR(COALESCE(b.booking_date, ts.slot_date), 'YYYY-MM-DD') AS booking_date,
         COALESCE(TO_CHAR(b.start_time, 'HH24:MI'), TO_CHAR(ts.start_time, 'HH24:MI')) AS start_time,
         COALESCE(TO_CHAR(b.end_time, 'HH24:MI'), TO_CHAR(ts.end_time, 'HH24:MI')) AS end_time,
         u.name AS user_name,
         u.email AS user_email,
         COALESCE(NULLIF(STRING_AGG(DISTINCT dr.name, ', '), ''), rm.name, fl.name, 'Lantai 1') AS floor_name,
         $2::text AS venue_name,
         p.payment_method,
         COALESCE(p.channel_fee, 0)::int AS channel_fee,
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'code', COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text),
               'floor', COALESCE(dr.name, rm.name, fl.name, 'Lantai 1'),
               'category', COALESCE(dk.space_category, 'INDIVIDUAL_DESK'),
               'price', bd.final_price
             )
             ORDER BY dr.id, dk.row_label, dk.seat_number
           ) FILTER (WHERE bd.id IS NOT NULL),
           '[]'::json
         ) AS desks
       FROM public.bookings b
       LEFT JOIN public.users u ON u.id = b.user_id
       LEFT JOIN public.time_slots ts ON ts.id = b.slot_id
       LEFT JOIN public.rooms rm ON rm.id = ts.room_id
       LEFT JOIN public.rooms fl ON fl.id = b.floor_id
       LEFT JOIN public.payments p ON p.booking_id = b.id
       LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
       LEFT JOIN public.desks dk ON dk.id = bd.desk_id
       LEFT JOIN public.rooms dr ON dr.id = dk.room_id
       WHERE b.id = $1
       GROUP BY b.id, ts.slot_date, ts.start_time, ts.end_time, u.name, u.email, rm.name, fl.name, p.payment_method, p.channel_fee
       LIMIT 1`,
      [claimedBookingId, VENUE_PROFILE.name]
    );

    if (res.rows.length === 0 || !res.rows[0].user_email) {
      await query(`UPDATE public.bookings SET invoice_sent_at = NULL WHERE id = $1`, [claimedBookingId]).catch(() => {});
      return { skipped: true, reason: "User email missing" };
    }
    const row = res.rows[0];

    const desks = Array.isArray(row.desks) ? row.desks : [];
    const deskCodes = desks.map((d) => (d.floor ? `${d.code} (${d.floor})` : d.code)).filter(Boolean).join(", ") || "-";
    const qrPngBuffer = await QRCode.toBuffer(row.booking_code, {
      width: 280,
      margin: 2,
      color: { dark: "#0B0B0C", light: "#FFFFFF" },
    });

    const brandName = BRAND.brandName || "Selasar";
    const cleanPayMethod = cleanPaymentMethodName(row.payment_method || "QRIS", "QRIS");
    const subject = `Invoice & QR Check-In ${brandName} - ${row.booking_code}`;

    const desksRowsHtml = desks
      .map(
        (d) => `
          <tr>
            <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;font-weight:700;color:#0B0B0C;">${escapeHtml(d.code)}${d.floor ? ` <span style="font-weight:500;color:#737373;font-size:12px;">(${escapeHtml(d.floor)})</span>` : ""}</td>
            <td style="padding:8px 0;border-bottom:1px solid #e7e5e4;color:#57534e;">${escapeHtml(CATEGORY_LABELS[d.category] || d.category)}</td>
            <td style="padding:8px 0;border-bottom:1px solid #e7e5e4;text-align:right;font-weight:600;color:#141414;">${escapeHtml(formatRupiah(d.price))}</td>
          </tr>`
      )
      .join("");

    const pointsUsedHtml = Number(row.points_used || 0) > 0
      ? `<tr><td colspan="2" style="padding:8px 0;color:#059669;font-weight:600;">Potongan Poin ${escapeHtml(brandName)}</td><td style="padding:8px 0;text-align:right;font-weight:700;color:#059669;">-${escapeHtml(formatRupiah(row.points_used))}</td></tr>`
      : "";

    const pointsEarnedHtml = Number(row.points_earned || 0) > 0
      ? `<div style="margin-top:14px;padding:10px 14px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;font-size:12px;color:#065f46;text-align:center;">Selamat! Anda mendapatkan cashback <strong>+${escapeHtml(formatRupiah(row.points_earned))} Poin</strong> dari transaksi ini.</div>`
      : "";

    const html = `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 16px;background-color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111111;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #d4d4d8;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background-color:#060608;color:#ffffff;border-bottom:6px solid #DF4A26;">
        <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.85;">Invoice & QR Check-In</div>
        <div style="font-size:22px;font-weight:800;margin-top:4px;">${escapeHtml(brandName)}</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Kode Booking: <strong>${escapeHtml(row.booking_code)}</strong></div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <p style="margin:0 0 14px;font-size:14px;">Halo <strong>${escapeHtml(row.user_name || "Member")}</strong>, pembayaran Anda telah berhasil dikonfirmasi. Berikut rincian invoice dan QR Check-In Anda:</p>

        <table width="100%" cellspacing="0" cellpadding="0" style="background:#FAFAFA;border:1px dashed #d4d4d8;border-radius:10px;padding:14px 16px;margin-bottom:18px;font-size:13px;">
          <tr><td style="padding:4px 0;color:#57534e;">Lokasi</td><td style="padding:4px 0;text-align:right;font-weight:700;">${escapeHtml(row.venue_name)} (${escapeHtml(row.floor_name)})</td></tr>
          <tr><td style="padding:4px 0;color:#57534e;">Tanggal</td><td style="padding:4px 0;text-align:right;font-weight:700;">${escapeHtml(row.booking_date)}</td></tr>
          <tr><td style="padding:4px 0;color:#57534e;">Jam Sewa</td><td style="padding:4px 0;text-align:right;font-weight:700;">${escapeHtml(row.start_time)} - ${escapeHtml(row.end_time)} WIB (${Number(row.duration_hours || 1)} jam)</td></tr>
          <tr><td style="padding:4px 0;color:#57534e;">Metode Bayar</td><td style="padding:4px 0;text-align:right;font-weight:700;">${escapeHtml(cleanPayMethod)}</td></tr>
          <tr><td style="padding:4px 0;color:#57534e;">Meja / Kursi</td><td style="padding:4px 0;text-align:right;font-weight:800;color:${ACCENT_COLOR};">${escapeHtml(deskCodes)}</td></tr>
        </table>

        <table width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;margin-bottom:16px;">
          <thead>
            <tr>
              <th align="left" style="padding-bottom:6px;border-bottom:2px solid #e7e5e4;color:#78716c;font-size:11px;text-transform:uppercase;">Meja</th>
              <th align="left" style="padding-bottom:6px;border-bottom:2px solid #e7e5e4;color:#78716c;font-size:11px;text-transform:uppercase;">Kategori</th>
              <th align="right" style="padding-bottom:6px;border-bottom:2px solid #e7e5e4;color:#78716c;font-size:11px;text-transform:uppercase;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${desksRowsHtml}
            ${Number(row.channel_fee || 0) > 0 ? `<tr><td colspan="2" style="padding:8px 0;color:#57534e;">Biaya Layanan</td><td style="padding:8px 0;text-align:right;font-weight:600;">${escapeHtml(formatRupiah(row.channel_fee))}</td></tr>` : ""}
            ${pointsUsedHtml}
            <tr>
              <td colspan="2" style="padding:12px 0 0;font-weight:800;font-size:15px;">Total Dibayar</td>
              <td style="padding:12px 0 0;text-align:right;font-weight:800;font-size:16px;color:#C2410C;">${escapeHtml(formatRupiah(row.total_amount))}</td>
            </tr>
          </tbody>
        </table>

        <div style="text-align:center;padding:18px;background:#fafaf9;border:1px dashed #d6d3d1;border-radius:12px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#57534e;margin-bottom:10px;">QR Code Check-In • ${escapeHtml(row.booking_code)}</div>
          <img src="cid:booking-qr" alt="QR Booking ${escapeHtml(row.booking_code)}" width="180" height="180" style="display:block;margin:0 auto;border-radius:8px;" />
          <div style="margin-top:8px;font-size:12px;color:#78716c;">Tunjukkan QR ini kepada petugas resepsionis saat check-in di lokasi.</div>
        </div>
        ${pointsEarnedHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 28px;background:#fafaf9;border-top:1px solid #e7e5e4;font-size:11px;color:#78716c;text-align:center;">
        ${escapeHtml(BRAND.footerCopyright || "© 2026 TitikFokus")} • ${escapeHtml(BRAND.footerEmail || "cs@titikfokus.id")}
      </td>
    </tr>
  </table>
</body>
</html>`;

    const plainText = `Invoice ${brandName}\nKode Booking: ${row.booking_code}\nLokasi: ${row.venue_name} (${row.floor_name})\nTanggal: ${row.booking_date}\nJam: ${row.start_time} - ${row.end_time} WIB\nMeja/Kursi: ${deskCodes}\nMetode: ${cleanPayMethod}\nTotal Dibayar: ${formatRupiah(row.total_amount)}`;

    if (hasSmtp) {
      const port = Number(process.env.SMTP_PORT || 587);
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: process.env.SMTP_SECURE === "true" || port === 465,
        connectionTimeout: 12000,
        greetingTimeout: 12000,
        socketTimeout: 15000,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      const smtpUser = String(process.env.SMTP_USER || "").trim();
      const isGmailSmtp = String(process.env.SMTP_HOST || "").toLowerCase().includes("gmail");
      const configuredFrom = String(process.env.SMTP_FROM || "").trim();
      const senderDomain = smtpUser.includes("@") ? smtpUser.split("@")[1] : BRAND_EMAIL_DOMAIN;

      await transporter.sendMail({
        from: isGmailSmtp || !configuredFrom ? { name: brandName, address: smtpUser } : configuredFrom,
        sender: smtpUser,
        replyTo: isGmailSmtp ? smtpUser : BRAND.footerEmail || smtpUser,
        to: row.user_email,
        subject,
        text: plainText,
        html,
        attachments: [
          {
            filename: `qr-${row.booking_code}.png`,
            content: qrPngBuffer,
            cid: "booking-qr",
          },
        ],
        headers: {
          "Auto-Submitted": "auto-generated",
          "X-Auto-Response-Suppress": "All",
          "X-Entity-Ref-ID": `inv-${row.booking_code}-${Date.now()}`,
        },
        messageId: `<inv-${row.booking_code}-${Date.now()}@${senderDomain}>`,
      });

      return { delivered: true, via: "smtp", to: row.user_email };
    }

    // Fallback: Resend HTTP API when SMTP is absent
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.OTP_FROM_EMAIL || `${brandName} <no-reply@${BRAND_EMAIL_DOMAIN}>`,
        reply_to: BRAND.footerEmail || undefined,
        to: [row.user_email],
        subject,
        text: plainText,
        html: html.replace("cid:booking-qr", `data:image/png;base64,${qrPngBuffer.toString("base64")}`),
      }),
    });
    if (!resendRes.ok) {
      const errText = await resendRes.text();
      throw new Error(`Resend HTTP ${resendRes.status}: ${errText}`);
    }

    return { delivered: true, via: "resend", to: row.user_email };
  } catch (err) {
    if (claimedBookingId) {
      await query(`UPDATE public.bookings SET invoice_sent_at = NULL WHERE id = $1`, [claimedBookingId]).catch(() => {});
    }
    console.warn("sendBookingInvoiceEmail warning:", err.message);
    return { delivered: false, error: err.message };
  }
}
