'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { isBankConfigured, printableBankRows, type CompanyBankDetails } from '@/lib/company-bank';

type Props = {
  printBankDetails: boolean;
  onChange: (value: boolean) => void;
};

export default function InvoiceBankPrintOption({ printBankDetails, onChange }: Props) {
  const [loading, setLoading] = useState(true);
  const [bank, setBank] = useState<CompanyBankDetails | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get('/api/settings/bank', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data?.success) {
          setBank(response.data.data);
        }
      } catch (error) {
        console.error('Load bank details error:', error);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const configured = isBankConfigured(bank);
  const rows = printableBankRows(bank);

  return (
    <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <label className="inline-flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          checked={printBankDetails}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="font-medium text-gray-800">Print bank details on this invoice</span>
      </label>

      {!loading && !configured && (
        <span className="text-xs text-amber-700">
          No bank account saved —{' '}
          <Link href="/dashboard/settings" className="font-medium underline">
            add in Settings
          </Link>
        </span>
      )}

      {!loading && configured && printBankDetails && (
        <details className="text-xs text-gray-600">
          <summary className="cursor-pointer text-blue-600 hover:text-blue-800">Preview</summary>
          <dl className="mt-1 grid grid-cols-[120px_1fr] gap-x-3 gap-y-0.5 rounded-md border border-gray-200 bg-gray-50 p-2">
            {rows.map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-gray-500">{row.label}</dt>
                <dd className="text-gray-900 font-medium break-all">{row.value}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}
