/**
 * Invoice line items = a SNAPSHOT stored on the invoice (invoices.items JSON).
 * Prices are copied from the project at the time of invoicing and can be edited.
 * After saving, PDFs/emails read only from these lines, never from the projects table.
 */
export type LineDraft = {
  key: string;
  project_id: string | null;
  description: string;
  amount: string;
};

export type InvoiceItem = {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  project_id?: string | null;
};

let counter = 0;
export const newLineKey = () => `ln_${Date.now().toString(36)}_${counter++}`;

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? '').trim());
  return Number.isFinite(n) ? n : 0;
};

export function linesTotal(lines: LineDraft[]): number {
  return Math.round(lines.reduce((s, l) => s + num(l.amount), 0) * 100) / 100;
}

export function linesToItems(lines: LineDraft[]): InvoiceItem[] {
  return lines.map((l) => {
    const amount = Math.round(num(l.amount) * 100) / 100;
    return {
      description: l.description.trim(),
      quantity: 1,
      rate: amount,
      amount,
      project_id: l.project_id,
    };
  });
}

export function itemsToLines(items: unknown): LineDraft[] {
  if (!Array.isArray(items)) return [];
  return items.map((it: any) => ({
    key: newLineKey(),
    project_id: it?.project_id ?? null,
    description: String(it?.description ?? ''),
    amount: it?.amount !== undefined && it?.amount !== null ? String(it.amount) : '',
  }));
}

/** Add (with the project's budget as price) or remove the line that belongs to a project. */
export function toggleProjectLine(
  lines: LineDraft[],
  project: { id: string; name: string; budget?: unknown },
  checked: boolean
): LineDraft[] {
  if (!checked) return lines.filter((l) => l.project_id !== project.id);
  if (lines.some((l) => l.project_id === project.id)) return lines;
  const budget = num(project.budget);
  return [
    ...lines,
    {
      key: newLineKey(),
      project_id: project.id,
      description: project.name,
      amount: budget > 0 ? budget.toFixed(2) : '',
    },
  ];
}

export function validateLines(lines: LineDraft[]): string | null {
  for (const l of lines) {
    if (!l.description.trim()) return 'Every invoice line needs a description';
    const a = parseFloat(l.amount);
    if (!Number.isFinite(a) || a < 0) return `Enter a valid price for "${l.description.trim()}"`;
  }
  return null;
}
