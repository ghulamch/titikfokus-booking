import { query } from "./db.js";

/**
 * Ensures public.audit_logs exists before writing or querying audit entries.
 */
export async function ensureAuditLogsTable(db = { query }) {
  if (globalThis.__titikfokusAuditTableReady) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.audit_logs (
      id BIGSERIAL PRIMARY KEY,
      table_name VARCHAR(100) NOT NULL,
      record_id BIGINT NOT NULL DEFAULT 0,
      action_type VARCHAR(50) NOT NULL,
      old_values JSONB NOT NULL DEFAULT '{}'::jsonb,
      new_values JSONB NOT NULL DEFAULT '{}'::jsonb,
      changed_by VARCHAR(100) NOT NULL DEFAULT 'System',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  globalThis.__titikfokusAuditTableReady = true;
}

/**
 * Safely inserts an audit entry into public.audit_logs without breaking the caller on failure.
 */
export async function recordAuditLog({
  db = { query },
  tableName,
  recordId = 0,
  actionType,
  oldValues = {},
  newValues = {},
  changedBy = "System",
}) {
  try {
    await ensureAuditLogsTable(db);
    const safeRecordId = Number.isFinite(Number(recordId)) ? Math.trunc(Number(recordId)) : 0;
    const safeAction = String(actionType || "UPDATE").trim().toUpperCase().slice(0, 50);
    const safeTable = String(tableName || "system").trim().slice(0, 100);
    const safeActor = String(changedBy || "System").trim().slice(0, 100) || "System";

    await db.query(
      `INSERT INTO public.audit_logs (table_name, record_id, action_type, old_values, new_values, changed_by)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)`,
      [
        safeTable,
        safeRecordId,
        safeAction,
        JSON.stringify(oldValues && typeof oldValues === "object" ? oldValues : {}),
        JSON.stringify(newValues && typeof newValues === "object" ? newValues : {}),
        safeActor,
      ]
    );
  } catch (err) {
    console.warn("Audit log write skipped:", err?.message || err);
  }
}
