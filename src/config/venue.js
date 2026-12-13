export const VENUE_PROFILE = {
  id: 1,
  name: "Studyholic Tuban",
  city: "TUBAN",
  address: "Jl. Dia memilih yang lain, Kab. Tuban",
  open_hours: "08:00 - 24:00 WIB",
  facilities:
    "High-Speed Wi-Fi 1 Gbps, Free Coffee & Tea Bar, Smart Locker, Ruang Sholat, Print & Scan Corner",
};

export const DEFAULT_CATEGORY_PRICES = {
  INDIVIDUAL_DESK: 5000,
  GROUP_DESK: 5000,
};

/**
 * Reads master hourly prices per bookable desk category from public.desk_categories.
 */
export async function getCategoryPricesMap(dbQuery) {
  const prices = { ...DEFAULT_CATEGORY_PRICES };
  try {
    const res = await dbQuery(
      `SELECT code, hourly_price FROM public.desk_categories WHERE is_bookable = TRUE`
    );
    for (const row of res.rows) {
      if (row.code) {
        prices[String(row.code).toUpperCase()] = Number(row.hourly_price ?? 5000);
      }
    }
  } catch {
    // Fallback to defaults if desk_categories is not initialized yet
  }
  return prices;
}
