import { query } from "@/lib/db";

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
