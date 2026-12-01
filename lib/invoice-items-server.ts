export type CleanItem = {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  project_id: string | null;
};

/** Validates invoice lines coming from the client. Returns [] for "no lines", 'invalid' on bad data. */
export function sanitizeInvoiceItems(raw: unknown): CleanItem[] | 'invalid' {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) return 'invalid';
  const out: CleanItem[] = [];
  for (const it of raw) {
    if (typeof it !== 'object' || it === null) return 'invalid';
    const r = it as Record<string, unknown>;
    const description = typeof r.description === 'string' ? r.description.trim() : '';
    const amount = Math.round(parseFloat(String(r.amount)) * 100) / 100;
    if (!description || !Number.isFinite(amount) || amount < 0) return 'invalid';
    out.push({
      description,
      quantity: 1,
      rate: amount,
      amount,
      project_id: typeof r.project_id === 'string' && r.project_id ? r.project_id : null,
    });
  }
  return out;
}
