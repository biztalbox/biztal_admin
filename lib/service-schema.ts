import { queryOne } from '@/lib/db';

let cached: boolean | null = null;

/** True once database_migrations_service_selection_mode.sql has been applied. */
export async function hasSelectionModeColumn(): Promise<boolean> {
  if (cached === true) return true;
  const row = await queryOne(
    `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'services' AND COLUMN_NAME = 'selection_mode'`
  );
  cached = Number((row as any)?.c) > 0;
  return cached;
}

export function parseSelectionMode(v: unknown): 'MULTIPLE' | 'SINGLE' | null {
  const s = String(v ?? '').toUpperCase();
  return s === 'SINGLE' || s === 'MULTIPLE' ? s : null;
}
