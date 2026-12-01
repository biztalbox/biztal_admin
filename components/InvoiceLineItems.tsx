'use client';

import { Plus, Trash2 } from 'lucide-react';
import { newLineKey, linesTotal, type LineDraft } from '@/lib/invoice-lines';

type Props = {
  lines: LineDraft[];
  onChange: (next: LineDraft[]) => void;
  currencySymbol?: string;
};

export default function InvoiceLineItems({ lines, onChange, currencySymbol = '₹' }: Props) {
  const patch = (key: string, p: Partial<LineDraft>) =>
    onChange(lines.map((l) => (l.key === key ? { ...l, ...p } : l)));

  return (
    <div className="col-span-full border border-gray-200 rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-200">
        <h3 className="text-sm font-semibold text-gray-800">Invoice lines</h3>
        <button
          type="button"
          onClick={() =>
            onChange([...lines, { key: newLineKey(), project_id: null, description: '', amount: '' }])
          }
          className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
        >
          <Plus size={15} /> Add line
        </button>
      </div>

      {lines.length === 0 ? (
        <p className="px-4 py-3 text-sm text-gray-500">No lines — pick a project or add a line.</p>
      ) : (
        <>
          <ul className="divide-y divide-gray-100">
            {lines.map((l) => (
              <li key={l.key} className="flex items-center gap-3 px-4 py-2">
                <input
                  type="text"
                  value={l.description}
                  onChange={(e) => patch(l.key, { description: e.target.value })}
                  placeholder="Description"
                  className="flex-1 min-w-0 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <div className="flex items-center gap-1">
                  <span className="text-sm text-gray-500">{currencySymbol}</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={l.amount}
                    onChange={(e) => patch(l.key, { amount: e.target.value })}
                    placeholder="0.00"
                    className="w-32 px-2 py-1.5 text-sm text-right border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onChange(lines.filter((x) => x.key !== l.key))}
                  className="text-gray-400 hover:text-red-600"
                  aria-label="Remove line"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex justify-end px-4 py-2 bg-gray-50 border-t border-gray-200 text-sm">
            <span className="text-gray-600 mr-3">Lines total</span>
            <span className="font-semibold text-gray-900">
              {currencySymbol}
              {linesTotal(lines).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
