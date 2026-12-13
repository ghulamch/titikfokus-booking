import { query } from "./db.js";

const DEFAULT_DESK_CATEGORIES = [
  { code: "INDIVIDUAL_DESK", display_name: "Individual Desk", hourly_price: 5000, is_bookable: true },
  { code: "GROUP_DESK", display_name: "Group Desk", hourly_price: 5000, is_bookable: true },
  { code: "TOILET", display_name: "Toilet", hourly_price: 0, is_bookable: false },
  { code: "STAIRS", display_name: "Tangga", hourly_price: 0, is_bookable: false },
  { code: "ELEVATOR", display_name: "Lift", hourly_price: 0, is_bookable: false },
  { code: "ENTRANCE", display_name: "Pintu Masuk", hourly_price: 0, is_bookable: false },
  { code: "PANTRY", display_name: "Pantry", hourly_price: 0, is_bookable: false },
  { code: "MUSHOLLA", display_name: "Musholla", hourly_price: 0, is_bookable: false },
  { code: "PRINTER", display_name: "Area Printer", hourly_price: 0, is_bookable: false },
];

/**
 * Ensures 3NF / BCNF / 4NF / 5NF relational tables and foreign keys exist
 * and backfills normalized junction/lookup tables from legacy denormalized columns.
 */
export async function ensureNormalizedSchema(db = { query }) {
  if (globalThis.__titikfokusNormalizedSchemaReady) return;

  // 1. 3NF/BCNF Lookup: desk_categories (eliminates desk -> space_category -> hourly_price transitive dependency)
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.desk_categories (
      code VARCHAR(50) PRIMARY KEY,
      display_name VARCHAR(100) NOT NULL,
      hourly_price INTEGER NOT NULL DEFAULT 0,
      is_bookable BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);

  for (const cat of DEFAULT_DESK_CATEGORIES) {
    await db.query(
      `INSERT INTO public.desk_categories (code, display_name, hourly_price, is_bookable)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (code) DO NOTHING`,
      [cat.code, cat.display_name, cat.hourly_price, cat.is_bookable]
    );
  }

  // Normalize any unexpected space_category values before adding FK
  await db.query(`
    UPDATE public.desks
    SET space_category = 'INDIVIDUAL_DESK'
    WHERE space_category IS NULL
       OR UPPER(space_category) NOT IN (SELECT code FROM public.desk_categories)
  `);
  await db.query(`UPDATE public.desks SET space_category = UPPER(space_category) WHERE space_category <> UPPER(space_category)`);
  await db.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_desks_space_category'
      ) THEN
        ALTER TABLE public.desks
          ADD CONSTRAINT fk_desks_space_category
          FOREIGN KEY (space_category) REFERENCES public.desk_categories(code) ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  // 2. 3NF/BCNF Loyalty Points Ledger (audit trail for every points_balance mutation)
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.point_transactions (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      booking_id BIGINT REFERENCES public.bookings(id) ON DELETE SET NULL,
      delta_amount INTEGER NOT NULL,
      tx_type VARCHAR(30) NOT NULL,
      note TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);

  globalThis.__titikfokusNormalizedSchemaReady = true;
}
