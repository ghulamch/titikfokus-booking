import { query } from "@/lib/db";
import { refundBookingPoints } from "@/lib/points";

export async function ensureHourlyLocksSchema(db = { query }) {
  if (globalThis.__hourlyDeskLocksReady) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.hourly_desk_locks (
      id BIGSERIAL PRIMARY KEY,
      desk_id INTEGER NOT NULL,
      booking_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      session_id VARCHAR(255) NOT NULL,
      user_id BIGINT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_hourly_desk_locks_lookup
    ON public.hourly_desk_locks (booking_date, desk_id, expires_at)
  `).catch(() => {});
  globalThis.__hourlyDeskLocksReady = true;
}

export async function purgeExpiredHourlyLocks(db = { query }) {
  await ensureHourlyLocksSchema(db);
  await db.query(`DELETE FROM public.hourly_desk_locks WHERE expires_at <= NOW()`);
}

export async function cleanupExpiredPendingBookings(db = { query }) {
  const expiredRes = await db.query(
    `UPDATE public.bookings
     SET status = 'EXPIRED'
     WHERE status = 'PENDING'
       AND expires_at IS NOT NULL
       AND expires_at <= NOW()
     RETURNING id`
  );
  if (expiredRes.rows.length === 0) return 0;

  const ids = expiredRes.rows.map((r) => Number(r.id));
  await db.query(
    `UPDATE public.payments
     SET payment_status = 'EXPIRED'
     WHERE booking_id = ANY($1::bigint[])
       AND payment_status IN ('PENDING', 'UNPAID')`,
    [ids]
  ).catch(() => {});

  for (const id of ids) {
    await refundBookingPoints(id, db).catch(() => {});
  }

  await db.query(`DELETE FROM public.booking_desks WHERE booking_id = ANY($1::bigint[])`, [ids]).catch(() => {});
  return ids.length;
}
