'use client';

import toast from 'react-hot-toast';
import { readImageFileAsDataUrl } from '@/lib/utils';

type Props = {
  po_no: string;
  po_date: string;
  signature_image: string;
  onChange: (patch: Partial<{ po_no: string; po_date: string; signature_image: string }>) => void;
};

export default function InvoicePdfExtras({ po_no, po_date, signature_image, onChange }: Props) {
  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      onChange({ signature_image: dataUrl });
      toast.success('Signature uploaded');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to upload signature';
      toast.error(message);
    }
    e.target.value = '';
  };

  return (
    <div className="col-span-full grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-4">
      <div>
        <label htmlFor="po_no" className="block text-sm font-medium text-gray-700 mb-1">
          P.O. No. <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <input
          type="text"
          id="po_no"
          name="po_no"
          value={po_no}
          onChange={(e) => onChange({ po_no: e.target.value })}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      <div>
        <label htmlFor="po_date" className="block text-sm font-medium text-gray-700 mb-1">
          P.O. Date <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <input
          type="date"
          id="po_date"
          name="po_date"
          value={po_date}
          onChange={(e) => onChange({ po_date: e.target.value })}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      <div>
        <label htmlFor="signature_image" className="block text-sm font-medium text-gray-700 mb-1">
          Authorized signature <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <div className="flex items-center gap-3">
          <input
            type="file"
            id="signature_image"
            accept="image/png,image/jpeg,image/jpg"
            onChange={handleSignatureUpload}
            className="block w-full text-xs text-gray-600 file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
          />
          {signature_image ? (
            <div className="flex items-center gap-2 shrink-0">
              <img
                src={signature_image}
                alt="Signature preview"
                className="h-8 max-w-[90px] object-contain border border-gray-200 rounded bg-white p-0.5"
              />
              <button
                type="button"
                onClick={() => onChange({ signature_image: '' })}
                className="text-xs text-red-600 hover:text-red-800"
              >
                Remove
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
