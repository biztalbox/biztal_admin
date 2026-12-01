'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import axios from 'axios';
import toast from 'react-hot-toast';
import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';
import InvoicePdfExtras from '@/components/InvoicePdfExtras';
import InvoiceLineItems from '@/components/InvoiceLineItems';
import InvoiceFormSection from '@/components/InvoiceFormSection';
import { linesToItems, linesTotal, toggleProjectLine, validateLines, type LineDraft } from '@/lib/invoice-lines';
import InvoiceBankPrintOption from '@/components/InvoiceBankPrintOption';
import InvoiceGstSection, { recalcGstTotals, type InvoiceGstFormValues } from '@/components/InvoiceGstSection';
import type { GstMode } from '@/lib/invoice-gst';

function CreateInvoiceForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get('client_id');
  const [loading, setLoading] = useState(false);
  const [invoiceNumberLoading, setInvoiceNumberLoading] = useState(false);
  const [clients, setClients] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [formData, setFormData] = useState({
    client_id: clientId || '',
    project_id: '',
    invoice_number: 'Generating…',
    amount: '',
    tax: '0',
    discount: '0',
    total_amount: '0',
    status: 'DRAFT',
    due_date: '',
    issued_date: new Date().toISOString().split('T')[0],
    notes: '',
    po_no: '',
    po_date: '',
    signature_image: '',
    print_bank_details: true,
    currency: 'INR',
    currency_symbol: '₹',
  });

  const [gstData, setGstData] = useState<InvoiceGstFormValues>({
    gst_mode: 'INTRA',
    sgst_igst_percent: '9',
    cgst_percent: '9',
  });

  useEffect(() => {
    fetchClients();
    if (clientId) {
      fetchProjects(clientId);
    }
  }, [clientId]);

  useEffect(() => {
    fetchNextInvoiceNumber();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchNextInvoiceNumber = async () => {
    setInvoiceNumberLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/invoices?next_number=1', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data?.success && response.data?.data?.invoice_number) {
        setFormData((prev) => ({ ...prev, invoice_number: response.data.data.invoice_number }));
      } else {
        // Server will still assign on save, but keep UI informative.
        setFormData((prev) => ({ ...prev, invoice_number: 'Will be assigned on save' }));
      }
    } catch (error) {
      console.error('Fetch next invoice number error:', error);
      setFormData((prev) => ({ ...prev, invoice_number: 'Will be assigned on save' }));
    } finally {
      setInvoiceNumberLoading(false);
    }
  };

  const fetchClients = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/clients', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data.success) {
        setClients(response.data.data);
      }
    } catch (error) {
      console.error('Fetch clients error:', error);
    }
  };

  const fetchProjects = async (cid: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`/api/projects?client_id=${cid}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data.success) {
        setProjects(response.data.data || []);
      }
    } catch (error) {
      console.error('Fetch projects error:', error);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };

      if (name === 'amount' || name === 'discount') {
        const totals = recalcGstTotals(updated.amount, updated.discount, gstData);
        updated.tax = totals.tax;
        updated.total_amount = totals.total_amount;
      }

      return updated;
    });
  };

  const handleGstChange = (patch: Partial<InvoiceGstFormValues>) => {
    const nextGst = { ...gstData, ...patch };
    setGstData(nextGst);
    setFormData((prev) => {
      const totals = recalcGstTotals(prev.amount, prev.discount, nextGst);
      return { ...prev, tax: totals.tax, total_amount: totals.total_amount };
    });
  };

  // Lines drive the amount: keep amount / GST / total in sync.
  const applyLines = (next: LineDraft[], gst: InvoiceGstFormValues = gstData) => {
    setLines(next);
    setFormData((prev) => {
      if (next.length === 0) return prev;
      const amount = linesTotal(next).toFixed(2);
      const totals = recalcGstTotals(amount, prev.discount, gst);
      return { ...prev, amount, tax: totals.tax, total_amount: totals.total_amount };
    });
  };

  const toggleProject = (project: any, checked: boolean) => {
    setSelectedProjects((cur) =>
      checked ? (cur.includes(project.id) ? cur : [...cur, project.id]) : cur.filter((id) => id !== project.id)
    );
    applyLines(toggleProjectLine(lines, project, checked));
  };

  const handleClientChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const clientId = e.target.value;
    setFormData((prev) => ({ ...prev, client_id: clientId, project_id: '' }));
    setSelectedProjects([]); // Clear selected projects when client changes
    setLines([]);
    if (clientId) {
      fetchProjects(clientId);
    } else {
      setProjects([]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.client_id || !formData.amount) {
      toast.error('Client and amount are required');
      return;
    }

    const lineErr = validateLines(lines);
    if (lineErr) {
      toast.error(lineErr);
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      // Use first selected project as primary project_id, or empty string
      const submitData = {
        ...formData,
        ...gstData,
        items: lines.length > 0 ? linesToItems(lines) : undefined,
        project_id: selectedProjects.length > 0 ? selectedProjects[0] : '',
        project_ids: selectedProjects,
      };
      const response = await axios.post('/api/invoices', submitData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data.success) {
        toast.success('Invoice created successfully!');
        router.push(`/dashboard/clients/${formData.client_id}`);
      } else {
        toast.error(response.data.error || 'Failed to create invoice');
      }
    } catch (error: any) {
      console.error('Create invoice error:', error);
      toast.error(error.response?.data?.error || 'Failed to create invoice. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center space-x-4">
        <Link
          href={clientId ? `/dashboard/clients/${clientId}` : '/dashboard/clients'}
          className="p-2 hover:bg-gray-100 rounded-lg transition"
        >
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Create Invoice</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <InvoiceFormSection title="Invoice details">
          <div className="sm:col-span-2">
            <label htmlFor="client_id" className="block text-sm font-medium text-gray-700 mb-1">
              Client <span className="text-red-500">*</span>
            </label>
            <select
              id="client_id"
              name="client_id"
              value={formData.client_id}
              onChange={handleClientChange}
              required
              disabled={!!clientId}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
            >
              <option value="">Select Client</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name} ({client.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="invoice_number" className="block text-sm font-medium text-gray-700 mb-1">
              Invoice Number <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="invoice_number"
              name="invoice_number"
              value={formData.invoice_number}
              required
              readOnly
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              id="status"
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="DRAFT">Draft</option>
              <option value="PENDING">Pending</option>
              <option value="PAID">Paid</option>
            </select>
          </div>

          <div>
            <label htmlFor="issued_date" className="block text-sm font-medium text-gray-700 mb-1">
              Issued Date
            </label>
            <input
              type="date"
              id="issued_date"
              name="issued_date"
              value={formData.issued_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label htmlFor="due_date" className="block text-sm font-medium text-gray-700 mb-1">
              Due Date
            </label>
            <input
              type="date"
              id="due_date"
              name="due_date"
              value={formData.due_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </InvoiceFormSection>

        <InvoiceFormSection title="Projects &amp; line items">
          <div className="col-span-full">
            <label htmlFor="projects" className="block text-sm font-medium text-gray-700 mb-1">
              Projects (Optional - Select Multiple)
            </label>
            <div className="border border-gray-300 rounded-lg p-2 max-h-40 overflow-y-auto">
              {projects.length > 0 ? (
                projects.map((project) => (
                  <label key={project.id} className="flex items-center space-x-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedProjects.includes(project.id)}
                      onChange={(e) => toggleProject(project, e.target.checked)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">{project.name}</span>
                  </label>
                ))
              ) : (
                <p className="text-sm text-gray-500 p-2">No projects available</p>
              )}
            </div>
          </div>

          <InvoiceLineItems lines={lines} onChange={applyLines} currencySymbol={formData.currency_symbol} />
        </InvoiceFormSection>

        <InvoiceFormSection title="Amount &amp; tax">
          <div>
            <label htmlFor="currency" className="block text-sm font-medium text-gray-700 mb-1">
              Currency
            </label>
            <div className="flex space-x-2">
              <select
                id="currency"
                name="currency"
                value={formData.currency}
                onChange={(e) => {
                  const currencyMap: { [key: string]: string } = {
                    'INR': '₹',
                    'USD': '$',
                    'EUR': '€',
                    'GBP': '£',
                    'JPY': '¥',
                    'AUD': 'A$',
                    'CAD': 'C$',
                  };
                  setFormData({
                    ...formData,
                    currency: e.target.value,
                    currency_symbol: currencyMap[e.target.value] || '₹',
                  });
                }}
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="JPY">JPY (¥)</option>
                <option value="AUD">AUD (A$)</option>
                <option value="CAD">CAD (C$)</option>
                <option value="CUSTOM">Custom</option>
              </select>
              {formData.currency === 'CUSTOM' && (
                <input
                  type="text"
                  placeholder="Currency Code (e.g., SGD)"
                  value={formData.currency}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              )}
              {formData.currency !== 'CUSTOM' && (
                <input
                  type="text"
                  placeholder="₹" title="Currency symbol" aria-label="Currency symbol"
                  value={formData.currency_symbol}
                  onChange={(e) => setFormData({ ...formData, currency_symbol: e.target.value })}
                  className="w-16 px-2 py-1.5 text-sm text-center border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              )}
            </div>
          </div>

          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-1">
              Amount <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              id="amount"
              name="amount"
              value={formData.amount}
              onChange={handleChange}
              required
              readOnly={lines.length > 0}
              step="0.01"
              min="0"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent read-only:bg-gray-50"
            />
          </div>

          <div>
            <label htmlFor="discount" className="block text-sm font-medium text-gray-700 mb-1">
              Discount
            </label>
            <input
              type="number"
              id="discount"
              name="discount"
              value={formData.discount}
              onChange={handleChange}
              step="0.01"
              min="0"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <InvoiceGstSection
            amount={formData.amount}
            discount={formData.discount}
            currencySymbol={formData.currency_symbol}
            value={gstData}
            onChange={handleGstChange}
            onTotalsChange={(totals) =>
              setFormData((prev) => ({ ...prev, tax: totals.tax, total_amount: totals.total_amount }))
            }
          />
        </InvoiceFormSection>

        <InvoiceFormSection title="Additional details">
          <div className="col-span-full">
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              id="notes"
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              rows={2}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <InvoicePdfExtras
            po_no={formData.po_no}
            po_date={formData.po_date}
            signature_image={formData.signature_image}
            onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
          />
        </InvoiceFormSection>

        <InvoiceFormSection title="Payment">
          <InvoiceBankPrintOption
            printBankDetails={formData.print_bank_details}
            onChange={(print_bank_details) => setFormData((prev) => ({ ...prev, print_bank_details }))}
          />
        </InvoiceFormSection>

        <div className="flex items-center justify-end gap-3 pb-2">
          <Link
            href={clientId ? `/dashboard/clients/${clientId}` : '/dashboard/clients'}
            className="px-4 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 transition"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 transition"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Creating...</span>
              </>
            ) : (
              <>
                <Save size={18} />
                <span>Create Invoice</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CreateInvoicePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Loading...</div>
      </div>
    }>
      <CreateInvoiceForm />
    </Suspense>
  );
}

