import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { requireStaff } from "@/lib/session";
import { VENUE_PROFILE } from "@/config/venue";

// GET /api/admin/venue (Hardcoded Single-Tenant Venue Profile + Rooms summary)
export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    try {
      await initDatabase();
    } catch {
      // Continue
    }

    const roomsRes = await query(
      `SELECT id, venue_id, name, room_type, total_capacity,
              weekday_price, weekday_surcharge, weekend_surcharge, holiday_surcharge,
              vip_surcharge, sweetbox_surcharge
       FROM public.rooms
       ORDER BY id ASC`
    );

    const totalRooms = roomsRes.rows.length;
    const totalCapacity = roomsRes.rows.reduce(
      (sum, row) => sum + Number(row.total_capacity || 0),
      0
    );

    return NextResponse.json({
      success: true,
      venue: {
        id: VENUE_PROFILE.id,
        name: VENUE_PROFILE.name,
        city: VENUE_PROFILE.city,
        address: VENUE_PROFILE.address,
        open_hours: VENUE_PROFILE.open_hours,
        facilities: VENUE_PROFILE.facilities,
        total_rooms: totalRooms,
        total_capacity: totalCapacity,
      },
      rooms: roomsRes.rows,
    });
  } catch (error) {
    console.error("GET admin venue error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal memuat profil lokasi: " + error.message },
      { status: 500 }
    );
  }
}

// PUT /api/admin/venue (Single-Tenant Venue is hardcoded)
export async function PUT(request) {
  const auth = await requireStaff(request, ["ADMIN"]);
  if (auth.error) return auth.error;

  return NextResponse.json(
    {
      success: false,
      error: "Profil lokasi dikelola secara statis di konfigurasi aplikasi (single-tenant).",
    },
    { status: 400 }
  );
}
