export const DEFAULT_SERVICE_FEE_PER_TICKET = 4000;

export async function ensurePricingSchema() {
  return;
}

export async function getPricingSettings() {
  return {
    serviceFeePerTicket: DEFAULT_SERVICE_FEE_PER_TICKET,
    holidayDates: [],
    weekendDays: [],
  };
}

export function computeEffectiveTicketPrice({
  basePrice,
  studioWeekdayPrice,
}) {
  const base = Number(basePrice || studioWeekdayPrice || 35000);
  return { price: base, priceType: "FIXED", surcharge: 0 };
}

export function computeDeskTierPrice({
  baseTicketPrice,
  deskTier,
  vipSurcharge = 15000,
  sweetboxSurcharge = 20000,
}) {
  const base = Number(baseTicketPrice || 0);
  const tier = String(deskTier || "STANDARD").toUpperCase();
  if (tier === "VIP" || tier === "VIP_POD") {
    return base + Math.max(0, Number(vipSurcharge ?? 15000));
  }
  if (tier === "SWEETBOX" || tier === "COUPLE" || tier === "COUPLE_DESK") {
    return base + Math.round(Math.max(0, Number(sweetboxSurcharge ?? 20000)) / 2);
  }
  return base;
}

export const computeSeatTierPrice = ({ seatTier, deskTier, ...rest }) =>
  computeDeskTierPrice({ ...rest, deskTier: deskTier || seatTier });
