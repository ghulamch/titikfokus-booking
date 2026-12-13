import { NextResponse } from "next/server";
import { getPricingSettings } from "@/lib/pricing-db";

export async function GET() {
  const settings = await getPricingSettings();
  return NextResponse.json({ success: true, ...settings });
}
