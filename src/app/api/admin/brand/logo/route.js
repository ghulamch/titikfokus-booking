import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { requireStaff } from "@/lib/session";
import { isCdnConfigured, uploadBufferToCdn } from "@/lib/cdn.server";
import { recordAuditLog } from "@/lib/audit";

const BRAND_PATH = path.join(process.cwd(), "src", "config", "brand.json");
const ALLOWED_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]);
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export async function POST(request) {
  const { user, error } = await requireStaff(request, ["ADMIN"]);
  if (error) return error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ success: false, error: "File logo wajib dipilih." }, { status: 400 });
    }

    const originalName = String(file.name || "logo.png");
    const ext = path.extname(originalName).toLowerCase() || ".png";
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { success: false, error: "Format logo harus PNG, JPG, WebP, atau SVG." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      return NextResponse.json(
        { success: false, error: "Ukuran file logo maksimal 2 MB." },
        { status: 400 }
      );
    }

    const fileName = `logo-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
    let logoUrl = "";
    let provider = "local";

    if (isCdnConfigured()) {
      try {
        const cdnRes = await uploadBufferToCdn(buffer, {
          filename: fileName,
          mimeType: file.type || "image/png",
          folder: "brand",
        });
        if (cdnRes?.url) {
          logoUrl = cdnRes.url;
          provider = "cdn";
        }
      } catch (cdnErr) {
        console.warn("CDN brand logo upload fallback to local:", cdnErr?.message || cdnErr);
      }
    }

    if (!logoUrl) {
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, fileName), buffer);
      logoUrl = `/uploads/${fileName}`;
    }

    const raw = await fs.readFile(BRAND_PATH, "utf-8");
    const current = JSON.parse(raw);
    const updated = { ...current, logoUrl };
    await fs.writeFile(BRAND_PATH, JSON.stringify(updated, null, 2) + "\n", "utf-8");

    await recordAuditLog({
      tableName: "brand_settings",
      recordId: 1,
      actionType: "UPDATE",
      oldValues: { logoUrl: current.logoUrl || "/logo_titikfokus.svg" },
      newValues: { logoUrl, provider },
      changedBy: user.name || user.email || "Admin",
    });

    return NextResponse.json({ success: true, logoUrl, provider, brand: updated });
  } catch (err) {
    console.error("POST /api/admin/brand/logo error:", err);
    return NextResponse.json({ success: false, error: err.message || "Gagal mengunggah logo." }, { status: 500 });
  }
}
