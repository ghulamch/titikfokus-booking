import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getPricingSettings } from "@/lib/pricing-db";
import { requireStaff } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { VENUE_PROFILE } from "@/config/venue";

export async function GET(request) {
  try {
    const { error } = await requireStaff(request, ["ADMIN", "OFFICER"]);
    if (error) return error;

    const settings = await getPricingSettings();
    const roomsRes = await query(
      `SELECT rm.id, rm.name, rm.room_type, rm.venue_id, $1::text AS venue_name, $2::text AS city,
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

    const body = await request.json();

    if (body.type === "ROOM" || body.type === "STUDIO") {
      const roomId = Number(body.roomId || body.studioId);
      if (!roomId) {
        return NextResponse.json({ success: false, error: "ID zona/ruangan tidak valid." }, { status: 400 });
      }
      const vipSurcharge = Math.max(0, Number(body.vipSurcharge ?? 15000));
      const sweetboxSurcharge = Math.max(0, Number(body.sweetboxSurcharge ?? 20000));
      await query(
        `UPDATE public.rooms
         SET vip_surcharge = $1,
             sweetbox_surcharge = $2
         WHERE id = $3`,
        [vipSurcharge, sweetboxSurcharge, roomId]
      );
      await recordAuditLog({
        tableName: "rooms",
        recordId: roomId,
        actionType: "UPDATE",
        oldValues: {},
        newValues: { roomId, vipSurcharge, sweetboxSurcharge },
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
