import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensurePricingSchema, getPricingSettings } from "@/lib/pricing-db";
import { requireStaff } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { VENUE_PROFILE } from "@/config/venue";

export async function GET(request) {
  try {
    const { error } = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (error) return error;

    await ensurePricingSchema();
    const settings = await getPricingSettings();
    const roomsRes = await query(
      `SELECT rm.id, rm.name, rm.room_type, rm.venue_id, $1::text AS venue_name, $2::text AS city,
              COALESCE(rm.weekday_surcharge, 0) AS weekday_surcharge,
              COALESCE(rm.weekend_surcharge, 10000) AS weekend_surcharge,
              COALESCE(rm.holiday_surcharge, 10000) AS holiday_surcharge,
              COALESCE(rm.vip_surcharge, 15000) AS vip_surcharge,
              COALESCE(rm.sweetbox_surcharge, 20000) AS sweetbox_surcharge
       FROM public.rooms rm
       ORDER BY rm.id ASC`,
      [VENUE_PROFILE.name, VENUE_PROFILE.city]
    );

    return NextResponse.json({
      success: true,
      settings,
      rooms: roomsRes.rows,
    });
  } catch (error) {
    console.error("GET /api/admin/pricing error:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat pengaturan harga." }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const { user: sessionUser, error } = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (error) return error;

    await ensurePricingSchema();
    const body = await request.json();

    if (body.type === "GLOBAL") {
      if (sessionUser.role !== "ADMIN") {
        return NextResponse.json(
          { success: false, error: "Hanya Admin yang dapat mengubah biaya layanan & hari libur nasional." },
          { status: 403 }
        );
      }
      const fee = Math.max(0, Number(body.serviceFeePerTicket ?? 4000));
      const holidayDates = JSON.stringify(Array.isArray(body.holidayDates) ? body.holidayDates : []);
      const weekendDays = JSON.stringify(Array.isArray(body.weekendDays) ? body.weekendDays : [0, 6]);

      await query(
        `UPDATE public.pricing_settings
         SET service_fee_per_ticket = $1,
             holiday_dates = $2,
             weekend_days = $3,
             updated_at = NOW()
         WHERE id = (SELECT id FROM public.pricing_settings ORDER BY id ASC LIMIT 1)`,
        [fee, holidayDates, weekendDays]
      );
      await recordAuditLog({
        tableName: "pricing_settings",
        recordId: 1,
        actionType: "UPDATE",
        oldValues: {},
        newValues: { serviceFeePerTicket: fee, holidayDates: body.holidayDates || [], weekendDays: body.weekendDays || [0, 6] },
        changedBy: sessionUser.name || sessionUser.email || "Admin",
      });
      return NextResponse.json({ success: true });
    }

    if (body.type === "ROOM" || body.type === "STUDIO") {
      const roomId = Number(body.roomId || body.studioId);
      if (!roomId) {
        return NextResponse.json({ success: false, error: "ID zona/ruangan tidak valid." }, { status: 400 });
      }
      await query(
        `UPDATE public.rooms
         SET weekday_surcharge = $1,
             weekend_surcharge = $2,
             holiday_surcharge = $3,
             vip_surcharge = $4,
             sweetbox_surcharge = $5
         WHERE id = $6`,
        [
          Math.max(0, Number(body.weekdaySurcharge ?? 0)),
          Math.max(0, Number(body.weekendSurcharge ?? 10000)),
          Math.max(0, Number(body.holidaySurcharge ?? 10000)),
          Math.max(0, Number(body.vipSurcharge ?? 15000)),
          Math.max(0, Number(body.sweetboxSurcharge ?? 20000)),
          roomId,
        ]
      );
      await recordAuditLog({
        tableName: "rooms",
        recordId: roomId,
        actionType: "UPDATE",
        oldValues: {},
        newValues: {
          roomId,
          weekdaySurcharge: body.weekdaySurcharge ?? 0,
          weekendSurcharge: body.weekendSurcharge ?? 10000,
          holidaySurcharge: body.holidaySurcharge ?? 10000,
        },
        changedBy: sessionUser.name || sessionUser.email || "Admin",
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: "Tipe pembaruan tidak valid." }, { status: 400 });
  } catch (error) {
    console.error("PUT /api/admin/pricing error:", error);
    return NextResponse.json({ success: false, error: "Gagal menyimpan pengaturan harga." }, { status: 500 });
  }
}
