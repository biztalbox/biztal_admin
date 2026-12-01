'use client';

import { computeInvoiceGstTotals, type GstMode } from '@/lib/invoice-gst';

export type InvoiceGstFormValues = {
  gst_mode: GstMode;
  sgst_igst_percent: string;
  cgst_percent: string;
};

type Props = {
  amount: string;
  discount: string;
  currencySymbol?: string;
  value: InvoiceGstFormValues;
  onChange: (patch: Partial<InvoiceGstFormValues>) => void;
  onTotalsChange: (totals: { tax: string; total_amount: string }) => void;
};

export default function InvoiceGstSection({
  amount,
  discount,
  currencySymbol = '₹',
  value,
  onChange,
  onTotalsChange,
}: Props) {
  const totals = computeInvoiceGstTotals({
    amount,
    discount,
    gst_mode: value.gst_mode,
    sgst_igst_percent: value.sgst_igst_percent,
    cgst_percent: value.cgst_percent,
  });

  const fmt = (n: number) =>
    `${currencySymbol}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const setMode = (mode: GstMode) => {
    if (mode === 'INTER') {
      onChange({ gst_mode: 'INTER', cgst_percent: '0', sgst_igst_percent: '18' });
    } else {
      onChange({
        gst_mode: 'INTRA',
        sgst_igst_percent: value.sgst_igst_percent || '9',
        cgst_percent: value.cgst_percent === '0' ? '9' : value.cgst_percent || '9',
      });
    }
    const next = computeInvoiceGstTotals({
      amount,
      discount,
      gst_mode: mode,
      sgst_igst_percent: mode === 'INTER' ? '18' : value.sgst_igst_percent,
      cgst_percent: mode === 'INTRA' ? value.cgst_percent || '9' : '0',
    });
    onTotalsChange({
      tax: next.tax.toFixed(2),
      total_amount: next.total_amount.toFixed(2),
    });
  };

  const handlePercentChange = (field: 'sgst_igst_percent' | 'cgst_percent', nextValue: string) => {
    const patch = { [field]: nextValue } as Partial<InvoiceGstFormValues>;
    onChange(patch);
    const next = computeInvoiceGstTotals({
      amount,
      discount,
      gst_mode: value.gst_mode,
      sgst_igst_percent: field === 'sgst_igst_percent' ? nextValue : value.sgst_igst_percent,
      cgst_percent: field === 'cgst_percent' ? nextValue : value.cgst_percent,
    });
    onTotalsChange({
      tax: next.tax.toFixed(2),
      total_amount: next.total_amount.toFixed(2),
    });
  };

  const amountNum = parseFloat(amount) || 0;
  const discountNum = parseFloat(discount) || 0;
  const isInter = value.gst_mode === 'INTER';

  const rateField = (label: string, field: 'sgst_igst_percent' | 'cgst_percent', val: string) => (
    <div className="w-28">
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          min={0}
          step="0.01"
          value={val}
          onChange={(e) => handlePercentChange(field, e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <span className="text-sm text-gray-500">%</span>
      </div>
    </div>
  );

  const row = (label: string, val: string, strong = false) => (
    <div className={`flex justify-between ${strong ? 'font-semibold text-gray-900 pt-1.5 mt-1.5 border-t border-gray-300' : 'text-gray-700'}`}>
      <dt>{label}</dt>
      <dd>{val}</dd>
    </div>
  );

  return (
    <div className="col-span-full grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
      <div className="space-y-4">
        <div>
          <span className="block text-sm font-medium text-gray-700 mb-1">Tax type</span>
          <div className="inline-flex rounded-md border border-gray-300 bg-white overflow-hidden text-sm">
            {(['INTRA', 'INTER'] as GstMode[]).map((m) => (
              <label
                key={m}
                className={`px-3 py-2 cursor-pointer ${
                  value.gst_mode === m ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <input
                  type="radio"
                  name="gst_mode"
                  className="sr-only"
                  checked={value.gst_mode === m}
                  onChange={() => setMode(m)}
                />
                {m === 'INTRA' ? 'Intra-state (SGST + CGST)' : 'Inter-state (IGST)'}
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-4">
          {rateField(isInter ? 'IGST rate' : 'SGST rate', 'sgst_igst_percent', value.sgst_igst_percent)}
          {!isInter && rateField('CGST rate', 'cgst_percent', value.cgst_percent)}
        </div>
      </div>

      <dl className="rounded-md border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
        {row('Amount', fmt(amountNum))}
        {discountNum > 0 && row('Discount', `− ${fmt(discountNum)}`)}
        {row(isInter ? 'IGST' : 'SGST', fmt(totals.sgst_igst_amount))}
        {!isInter && row('CGST', fmt(totals.cgst_amount))}
        {row('Total', fmt(totals.total_amount), true)}
      </dl>
    </div>
  );
}

export function recalcGstTotals(
  amount: string,
  discount: string,
  gst: InvoiceGstFormValues
): { tax: string; total_amount: string } {
  const totals = computeInvoiceGstTotals({
    amount,
    discount,
    gst_mode: gst.gst_mode,
    sgst_igst_percent: gst.sgst_igst_percent,
    cgst_percent: gst.cgst_percent,
  });
  return {
    tax: totals.tax.toFixed(2),
    total_amount: totals.total_amount.toFixed(2),
  };
}
