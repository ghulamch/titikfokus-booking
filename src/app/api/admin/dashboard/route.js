import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { initDatabase } from "@/lib/init-db";
import { computeEffectiveTicketPrice, getPricingSettings } from "@/lib/pricing-db";
import { requireStaff } from "@/lib/session";
import { VENUE_PROFILE } from "@/config/venue";

export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;

    try {
      await initDatabase();
    } catch {
      // Continue if already initialized
    }

    const [
      roomCountRes,
      deskCountRes,
      spaceCountRes,
      availableSpaceCountRes,
      comingSoonCountRes,
      slotCountRes,
      userCountRes,
      bookingStatsRes,
      deskStatsRes,
      stockStatsRes,
    ] = await Promise.all([
      query("SELECT COUNT(*) FROM public.rooms"),
      query("SELECT COUNT(*) FROM public.desks"),
      query("SELECT COUNT(*) FROM public.spaces"),
      query("SELECT COUNT(*) FROM public.spaces WHERE status = 'AVAILABLE'"),
      query("SELECT COUNT(*) FROM public.spaces WHERE status = 'COMING_SOON'"),
      query("SELECT COUNT(*) FROM public.time_slots"),
      query("SELECT COUNT(*) FROM public.users"),
      query(`
        SELECT
          COUNT(*)::int AS total_bookings,
          COUNT(*) FILTER (WHERE b.status = 'PAID')::int AS paid_bookings,
          COUNT(*) FILTER (WHERE b.status IN ('CANCELLED', 'EXPIRED'))::int AS refunded_bookings,
          COUNT(*) FILTER (WHERE b.status IN ('CANCELLED', 'EXPIRED') AND DATE(b.created_at AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date)::int AS today_refunded,
          COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'PAID'), 0)::float AS total_revenue,
          COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'PAID' AND DATE(b.created_at AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date), 0)::float AS today_revenue
        FROM public.bookings b
      `),
      query(`
        SELECT
          COUNT(*) FILTER (WHERE b.status = 'PAID')::int AS total_desks_booked,
          COUNT(*) FILTER (WHERE b.status = 'PAID' AND DATE(b.created_at AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date)::int AS today_desks_booked,
          COUNT(*) FILTER (WHERE bd.desk_status = 'CHECKED_IN')::int AS checked_in_count
        FROM public.booking_desks bd
        JOIN public.bookings b ON bd.booking_id = b.id
      `),
      query(`
        SELECT
          COALESCE((
            SELECT SUM(rm.total_capacity)
            FROM public.time_slots ts
            JOIN public.rooms rm ON ts.room_id = rm.id
            WHERE ts.status = 'OPEN'
          ), 0)::int AS total_open_capacity,
          COALESCE((
            SELECT COUNT(*)
            FROM public.booking_desks bd
            JOIN public.time_slots ts ON bd.slot_id = ts.id
            WHERE ts.status = 'OPEN' AND bd.desk_status IN ('LOCKED', 'BOOKED', 'CHECKED_IN')
          ), 0)::int AS booked_open_desks,
          COALESCE((
            SELECT SUM(rm.total_capacity)
            FROM public.time_slots ts
            JOIN public.rooms rm ON ts.room_id = rm.id
            WHERE ts.slot_date = (NOW() AT TIME ZONE 'Asia/Jakarta')::date AND ts.status = 'OPEN'
          ), 0)::int AS today_open_capacity,
          COALESCE((
            SELECT COUNT(*)
            FROM public.booking_desks bd
            JOIN public.time_slots ts ON bd.slot_id = ts.id
            WHERE ts.slot_date = (NOW() AT TIME ZONE 'Asia/Jakarta')::date AND ts.status = 'OPEN' AND bd.desk_status IN ('LOCKED', 'BOOKED', 'CHECKED_IN')
          ), 0)::int AS today_booked_desks
      `),
    ]);

    const [
      spacesRes,
      roomsRes,
      slotsRes,
      bookingsRes,
      topProductsRes,
      topBuyersRes,
      dailyAnalyticsRes,
      hourlyTodayRes,
      hourlyAllRes,
      monthlyTrendRes,
      yearlyTrendRes,
    ] = await Promise.all([
      query(`
        SELECT
          sp.id,
          sp.title,
          sp.category,
          sp.duration_minutes,
          sp.capacity_label,
          sp.booking_mode,
          sp.amenities,
          sp.status,
          sp.image_src AS poster_src,
          sp.badge_format,
          sp.description,
          sp.base_price,
          sp.tour_url AS trailer_id,
          COUNT(ts.id)::int AS slot_count
        FROM public.spaces sp
        LEFT JOIN public.time_slots ts ON ts.space_id = sp.id
        GROUP BY sp.id
        ORDER BY sp.id ASC
      `),
      query(`
        SELECT
          rm.id,
          rm.venue_id,
          rm.name,
          rm.room_type,
          rm.total_capacity,
          $1::text AS venue_name,
          $2::text AS venue_city
        FROM public.rooms rm
        ORDER BY rm.id ASC
      `, [VENUE_PROFILE.name, VENUE_PROFILE.city]),
      query(`
        SELECT
          ts.id,
          ts.space_id,
          ts.room_id,
          TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS slot_date,
          ts.start_time,
          ts.end_time,
          ts.base_price,
          ts.status,
          sp.title AS space_title,
          sp.duration_minutes,
          sp.capacity_label,
          sp.booking_mode,
          COALESCE(sp.base_price, ts.base_price, 45000) AS space_base_price,
          rm.name AS room_name,
          rm.room_type,
          rm.venue_id,
          COALESCE(rm.weekday_price, 45000) AS weekday_price,
          COALESCE(rm.weekday_surcharge, 0) AS weekday_surcharge,
          COALESCE(rm.weekend_surcharge, 10000) AS weekend_surcharge,
          COALESCE(rm.holiday_surcharge, 10000) AS holiday_surcharge,
          $1::text AS venue_name
        FROM public.time_slots ts
        JOIN public.spaces sp ON ts.space_id = sp.id
        JOIN public.rooms rm ON ts.room_id = rm.id
        ORDER BY ts.slot_date ASC, ts.start_time ASC
      `, [VENUE_PROFILE.name]),
      query(`
        SELECT
          b.id,
          b.booking_code,
          b.booking_scope,
          b.total_amount,
          b.status,
          b.created_at,
          COALESCE(u.name, 'Pengguna Terhapus') AS customer_name,
          COALESCE(u.phone_number, '-') AS customer_phone,
          COALESCE(sp.title, CONCAT('Booking ', COALESCE(TO_CHAR(b.start_time, 'HH24:MI'), ''), '–', COALESCE(TO_CHAR(b.end_time, 'HH24:MI'), ''))) AS space_title,
          COALESCE(rm.name, fl.name, 'Lantai 1') AS room_name,
          COUNT(bd.id)::int AS desk_count
        FROM public.bookings b
        LEFT JOIN public.users u ON b.user_id = u.id
        LEFT JOIN public.time_slots ts ON b.slot_id = ts.id
        LEFT JOIN public.spaces sp ON ts.space_id = sp.id
        LEFT JOIN public.rooms rm ON ts.room_id = rm.id
        LEFT JOIN public.rooms fl ON b.floor_id = fl.id
        LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
        GROUP BY b.id, u.name, u.phone_number, sp.title, rm.name, fl.name
        ORDER BY b.created_at DESC
        LIMIT 10
      `),
      query(`
        SELECT
          sp.id,
          sp.title,
          COUNT(bd.id)::int AS tickets_sold,
          COALESCE(SUM(bd.final_price), 0)::float AS revenue
        FROM public.spaces sp
        LEFT JOIN public.time_slots ts ON ts.space_id = sp.id
        LEFT JOIN public.bookings b ON b.slot_id = ts.id AND b.status = 'PAID'
        LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
        GROUP BY sp.id, sp.title
        ORDER BY tickets_sold DESC, revenue DESC, sp.id ASC
        LIMIT 5
      `),
      query(`
        SELECT
          u.id,
          u.name,
          u.email,
          COUNT(b.id)::int AS total_orders,
          COALESCE(SUM(sc.cnt), 0)::int AS tickets_bought,
          COALESCE(SUM(b.total_amount), 0)::float AS total_spent
        FROM public.users u
        JOIN public.bookings b ON b.user_id = u.id AND b.status = 'PAID'
        LEFT JOIN (
          SELECT booking_id, COUNT(*)::int AS cnt
          FROM public.booking_desks
          GROUP BY booking_id
        ) sc ON sc.booking_id = b.id
        GROUP BY u.id, u.name, u.email
        ORDER BY tickets_bought DESC, total_spent DESC
        LIMIT 5
      `),
      query(`
        SELECT
          TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS date_str,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(sc.cnt), 0)::int AS tickets,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM public.bookings b
        LEFT JOIN (
          SELECT booking_id, COUNT(*)::int AS cnt
          FROM public.booking_desks
          GROUP BY booking_id
        ) sc ON sc.booking_id = b.id
        WHERE b.status = 'PAID'
          AND b.created_at >= NOW() - INTERVAL '90 days'
        GROUP BY date_str
        ORDER BY date_str ASC
      `),
      query(`
        SELECT
          EXTRACT(HOUR FROM b.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour_num,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM public.bookings b
        WHERE b.status = 'PAID'
          AND DATE(b.created_at AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date
        GROUP BY hour_num
        ORDER BY hour_num ASC
      `),
      query(`
        SELECT
          EXTRACT(HOUR FROM b.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour_num,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM public.bookings b
        WHERE b.status = 'PAID'
        GROUP BY hour_num
        ORDER BY hour_num ASC
      `),
      query(`
        SELECT
          TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS period,
          TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'Mon') AS label,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM public.bookings b
        WHERE b.status = 'PAID'
          AND b.created_at >= NOW() - INTERVAL '12 months'
        GROUP BY period, label
        ORDER BY period ASC
      `),
      query(`
        SELECT
          TO_CHAR(b.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY') AS label,
          COUNT(DISTINCT b.id)::int AS orders,
          COALESCE(SUM(b.total_amount), 0)::float AS revenue
        FROM public.bookings b
        WHERE b.status = 'PAID'
        GROUP BY label
        ORDER BY label ASC
      `),
    ]);

    const bStats = bookingStatsRes.rows[0];
    const tStats = deskStatsRes.rows[0];
    const sStats = stockStatsRes.rows[0];

    const availableStockAll = Math.max(0, (sStats.total_open_capacity || 0) - (sStats.booked_open_desks || 0));
    const availableStockToday = Math.max(0, (sStats.today_open_capacity || 0) - (sStats.today_booked_desks || 0));

    const pricingSettings = await getPricingSettings();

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

    const [peakHoursRes, shiftTodayRes, feedbackStatsRes, recentFeedbacksRes] = await Promise.all([
      query(`
        SELECT
          EXTRACT(HOUR FROM COALESCE(bd.start_time, b.start_time, ts.start_time))::int AS start_hour,
          COALESCE(b.duration_hours, 1)::int AS duration_hours
        FROM public.booking_desks bd
        JOIN public.bookings b ON b.id = bd.booking_id
        LEFT JOIN public.time_slots ts ON ts.id = b.slot_id
        WHERE b.status IN ('PAID', 'CONFIRMED')
          AND COALESCE(bd.booking_date, b.booking_date, ts.slot_date, DATE(b.created_at)) >= (NOW() AT TIME ZONE 'Asia/Jakarta')::date - INTERVAL '30 days'
      `),
      query(`
        SELECT
          COALESCE(SUM(COALESCE(p.amount_paid, b.total_amount)) FILTER (WHERE UPPER(COALESCE(p.payment_method, 'CASH')) LIKE '%CASH%' OR UPPER(COALESCE(p.payment_method, 'CASH')) LIKE '%TUNAI%' OR UPPER(COALESCE(p.payment_method, 'CASH')) LIKE '%KASIR%'), 0)::bigint AS cash_today,
          COALESCE(SUM(COALESCE(p.amount_paid, b.total_amount)) FILTER (WHERE NOT (UPPER(COALESCE(p.payment_method, 'CASH')) LIKE '%CASH%' OR UPPER(COALESCE(p.payment_method, 'CASH')) LIKE '%TUNAI%' OR UPPER(COALESCE(p.payment_method, 'CASH')) LIKE '%KASIR%')), 0)::bigint AS non_cash_today,
          COUNT(DISTINCT b.id)::int AS tx_count_today
        FROM public.bookings b
        LEFT JOIN public.payments p ON p.booking_id = b.id
        WHERE b.status IN ('PAID', 'CONFIRMED')
          AND DATE(COALESCE(p.paid_at, b.created_at) AT TIME ZONE 'Asia/Jakarta') = (NOW() AT TIME ZONE 'Asia/Jakarta')::date
      `),
      query(`
        SELECT
          COALESCE(ROUND(AVG(rating), 2), 0)::float AS avg_rating,
          COUNT(*)::int AS total_count
        FROM public.booking_feedbacks
      `),
      query(`
        SELECT
          bf.id,
          bf.rating,
          bf.comment,
          bf.created_at,
          b.booking_code,
          COALESCE(u.name, 'Member') AS user_name
        FROM public.booking_feedbacks bf
        JOIN public.bookings b ON b.id = bf.booking_id
        LEFT JOIN public.users u ON u.id = bf.user_id
        ORDER BY bf.updated_at DESC
        LIMIT 6
      `),
    ]);

    const peakHourBuckets = {};
    for (let h = 8; h <= 22; h += 1) {
      peakHourBuckets[h] = { hour: `${String(h).padStart(2, "0")}:00`, count: 0 };
    }
    peakHoursRes.rows.forEach((row) => {
      const sh = Number(row.start_hour ?? 9);
      const dur = Math.max(1, Math.min(15, Number(row.duration_hours || 1)));
      for (let off = 0; off < dur; off += 1) {
        if (peakHourBuckets[sh + off]) peakHourBuckets[sh + off].count += 1;
      }
    });
    const peakHours = Object.values(peakHourBuckets);
    const shiftSummaryToday = shiftTodayRes.rows[0] || { cash_today: 0, non_cash_today: 0, tx_count_today: 0 };
    const feedbackStats = feedbackStatsRes.rows[0] || { avg_rating: 0, total_count: 0 };

    const enrichedSlots = slotsRes.rows.map((sl) => {
      const effective = computeEffectiveTicketPrice({
        basePrice: sl.space_base_price,
        studioWeekdayPrice: sl.weekday_price,
        studioWeekdaySurcharge: sl.weekday_surcharge,
        weekendSurcharge: sl.weekend_surcharge,
        holidaySurcharge: sl.holiday_surcharge,
        showDate: sl.slot_date,
        holidayDates: pricingSettings.holidayDates,
        weekendDays: pricingSettings.weekendDays,
      });
      return {
        ...sl,
        price: effective.price,
        price_type: effective.priceType,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        metrics: {
          totalVenues: 1,
          totalRooms: parseInt(roomCountRes.rows[0].count, 10),
          totalDesks: parseInt(deskCountRes.rows[0].count, 10),
          totalSpaces: parseInt(spaceCountRes.rows[0].count, 10),
          availableSpaceCount: parseInt(availableSpaceCountRes.rows[0].count, 10),
          comingSoonCount: parseInt(comingSoonCountRes.rows[0].count, 10),
          totalSlots: parseInt(slotCountRes.rows[0].count, 10),
          totalUsers: parseInt(userCountRes.rows[0].count, 10),
          totalBookings: bStats.total_bookings || 0,
          paidBookings: bStats.paid_bookings || 0,
          refundedBookings: bStats.refunded_bookings || 0,
          todayRefunded: bStats.today_refunded || 0,
          totalRevenue: bStats.total_revenue || 0,
          todayRevenue: bStats.today_revenue || 0,
          totalDesksBooked: tStats.total_desks_booked || 0,
          todayDesksBooked: tStats.today_desks_booked || 0,
          checkedInCount: tStats.checked_in_count || 0,
          availableStockAll,
          availableStockToday,
        },
        analytics: {
          daily90: dailyAnalyticsRes.rows,
        },
        salesTrend: {
          hourlyToday: hourlyTodayRes.rows,
          hourlyAll: hourlyAllRes.rows,
          monthly: monthlyTrendRes.rows,
          yearly: yearlyTrendRes.rows,
        },
        topProducts: topProductsRes.rows,
        topBuyers: topBuyersRes.rows,
        venue: {
          id: VENUE_PROFILE.id,
          name: VENUE_PROFILE.name,
          city: VENUE_PROFILE.city,
          address: VENUE_PROFILE.address,
          open_hours: VENUE_PROFILE.open_hours,
          facilities: VENUE_PROFILE.facilities,
        },
        spaces: spacesRes.rows,
        rooms: roomsRes.rows,
        slots: enrichedSlots,
        recentBookings: bookingsRes.rows,
        peakHours,
        shiftSummaryToday,
        feedbackSummary: {
          avgRating: Number(feedbackStats.avg_rating || 0),
          feedbackCount: Number(feedbackStats.total_count || 0),
          recentFeedbacks: recentFeedbacksRes.rows,
        },
      },
    });
  } catch (error) {
    console.error("Admin dashboard API error:", error.message);
    return NextResponse.json(
      { success: false, error: "Gagal mengambil data dashboard: " + error.message },
      { status: 500 }
    );
  }
}
