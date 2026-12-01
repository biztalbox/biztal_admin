'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search, X, MessageSquarePlus, Info } from 'lucide-react';
import type { ProjectServiceGroup, ServiceInput } from '@/lib/project-services';
import { isSingleChoiceService } from '@/lib/service-rules';

export type CatalogMatrixItem = { id: string; label: string; sort_order: number };
export type CatalogService = {
  id: string;
  name: string;
  sort_order: number;
  selection_mode?: 'SINGLE' | 'MULTIPLE';
  matrix_items: CatalogMatrixItem[];
};

export type MatrixLineDraft = {
  selected: boolean;
  quantity: string;
  remarks: string;
};

export type ServicesDraftState = Record<
  string,
  { enabled: boolean; matrix: Record<string, MatrixLineDraft> }
>;

export function buildEmptyDraft(catalog: CatalogService[]): ServicesDraftState {
  const state: ServicesDraftState = {};
  for (const s of catalog) {
    const matrix: Record<string, MatrixLineDraft> = {};
    for (const m of s.matrix_items) {
      matrix[m.id] = { selected: false, quantity: '', remarks: '' };
    }
    state[s.id] = { enabled: false, matrix };
  }
  return state;
}

export function draftFromSaved(
  catalog: CatalogService[],
  saved: ProjectServiceGroup[]
): ServicesDraftState {
  const draft = buildEmptyDraft(catalog);
  for (const grp of saved) {
    const block = draft[grp.service_id];
    if (!block) continue;
    block.enabled = true;
    for (const line of grp.lines) {
      const cell = block.matrix[line.matrix_item_id];
      if (!cell) continue;
      cell.selected = true;
      cell.quantity = String(line.quantity);
      cell.remarks = line.remarks ?? '';
    }
  }
  return draft;
}

export function draftToPayload(
  catalog: CatalogService[],
  draft: ServicesDraftState
): ServiceInput[] {
  const list: ServiceInput[] = [];
  for (const s of catalog) {
    const d = draft[s.id];
    if (!d) continue;
    const matrix = s.matrix_items.map((mi) => {
      const row = d.matrix[mi.id] ?? { selected: false, quantity: '', remarks: '' };
      return {
        matrix_item_id: mi.id,
        enabled: row.selected,
        quantity: row.selected ? row.quantity : null,
        remarks: row.selected ? row.remarks : null,
      };
    });
    list.push({ service_id: s.id, enabled: d.enabled, matrix });
  }
  return list;
}

function qtyError(value: string): string | null {
  const t = String(value ?? '').trim();
  if (t === '') return 'Required';
  if (!/^\d+$/.test(t) || parseInt(t, 10) < 1) return 'Whole number ≥ 1';
  return null;
}

/** Returns the first problem as a message (null when everything is valid). */
export function validateServicesDraft(
  catalog: CatalogService[],
  draft: ServicesDraftState,
): string | null {
  for (const s of catalog) {
    const d = draft[s.id];
    if (!d?.enabled) continue;
    let picked = 0;
    for (const mi of s.matrix_items) {
      const row = d.matrix[mi.id];
      if (!row?.selected) continue;
      picked += 1;
      const err = qtyError(row.quantity);
      if (err) return `${s.name} → "${mi.label}": quantity ${err.toLowerCase()}`;
    }
    if (isSingleChoiceService(s) && picked > 1) {
      return `${s.name}: only one deliverable can be selected — keep one and remove the others`;
    }
  }
  return null;
}

type Props = {
  catalog: CatalogService[];
  value: ServicesDraftState;
  onChange: (next: ServicesDraftState) => void;
  /** Set true after a failed submit so invalid rows are highlighted. */
  showErrors?: boolean;
};

export default function ProjectServicesForm({
  catalog,
  value,
  onChange,
  showErrors = false,
}: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const [noteOpen, setNoteOpen] = useState<Record<string, boolean>>({});

  const sortedCatalog = useMemo(
    () =>
      [...catalog].sort(
        (a, b) =>
          (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) ||
          a.name.localeCompare(b.name)
      ),
    [catalog]
  );

  const totals = useMemo(() => {
    let services = 0;
    let items = 0;
    for (const s of catalog) {
      const d = value[s.id];
      if (!d?.enabled) continue;
      services += 1;
      items += s.matrix_items.filter((m) => d.matrix[m.id]?.selected).length;
    }
    return { services, items };
  }, [catalog, value]);

  // After a failed submit: open the first service with an invalid row and scroll to it.
  useEffect(() => {
    if (!showErrors) return;
    for (const s of sortedCatalog) {
      const d = value[s.id];
      if (!d?.enabled) continue;
      const bad = s.matrix_items.find(
        (m) => d.matrix[m.id]?.selected && qtyError(d.matrix[m.id].quantity)
      );
      if (bad) {
        setOpen((o) => ({ ...o, [s.id]: true }));
        setTimeout(() => {
          document
            .querySelector('[data-invalid="true"]')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showErrors]);

  const patchService = (
    serviceId: string,
    fn: (cur: ServicesDraftState[string]) => ServicesDraftState[string]
  ) => {
    const cur = value[serviceId];
    if (!cur) return;
    onChange({ ...value, [serviceId]: fn(cur) });
  };

  const toggleService = (svc: CatalogService, enable: boolean) => {
    const cur = value[svc.id];
    if (!cur) return;
    if (enable) {
      patchService(svc.id, (c) => ({ ...c, enabled: true }));
      setOpen((o) => ({ ...o, [svc.id]: true }));
      return;
    }
    const hasLines = svc.matrix_items.some((m) => cur.matrix[m.id]?.selected);
    if (hasLines && !window.confirm(`Remove "${svc.name}" and its selected deliverables?`)) {
      return;
    }
    const cleared: Record<string, MatrixLineDraft> = {};
    for (const k of Object.keys(cur.matrix)) cleared[k] = { selected: false, quantity: '', remarks: '' };
    onChange({ ...value, [svc.id]: { enabled: false, matrix: cleared } });
  };

  const toggleItem = (svc: CatalogService, mi: CatalogMatrixItem, checked: boolean) => {
    const single = isSingleChoiceService(svc);
    patchService(svc.id, (cur) => {
      const matrix = { ...cur.matrix };
      if (checked && single) {
        for (const k of Object.keys(matrix)) {
          if (k !== mi.id) matrix[k] = { selected: false, quantity: '', remarks: '' };
        }
      }
      matrix[mi.id] = checked
        ? { selected: true, quantity: matrix[mi.id]?.quantity || '1', remarks: matrix[mi.id]?.remarks || '' }
        : { selected: false, quantity: '', remarks: '' };
      return { enabled: cur.enabled || checked, matrix };
    });
  };

  const setRow = (svcId: string, miId: string, patch: Partial<MatrixLineDraft>) =>
    patchService(svcId, (cur) => ({
      ...cur,
      matrix: { ...cur.matrix, [miId]: { ...cur.matrix[miId], ...patch } },
    }));

  const clearAll = () => {
    if (totals.items + totals.services === 0) return;
    if (!window.confirm('Clear all selected services and deliverables?')) return;
    onChange(buildEmptyDraft(catalog));
  };

  if (catalog.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        No services available. Add services from{' '}
        <span className="font-semibold">Dashboard → Services</span> first.
      </div>
    );
  }

  const q = search.trim().toLowerCase();

  return (
    <div id="services-section" className="space-y-3">
      {/* Toolbar: summary + search */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services or deliverables"
            className="w-full pl-9 pr-8 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium">
            {totals.services} service{totals.services === 1 ? '' : 's'} · {totals.items} deliverable
            {totals.items === 1 ? '' : 's'}
          </span>
          {totals.services > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-gray-500 hover:text-red-600 underline-offset-2 hover:underline"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 divide-y divide-gray-200 overflow-hidden bg-white">
        {sortedCatalog.map((svc) => {
          const block = value[svc.id];
          if (!block) return null;
          const single = isSingleChoiceService(svc);
          const items = [...svc.matrix_items].sort(
            (a, b) =>
              (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) ||
              a.label.localeCompare(b.label)
          );
          const nameMatch = q !== '' && svc.name.toLowerCase().includes(q);
          const visibleItems =
            q === '' || nameMatch ? items : items.filter((i) => i.label.toLowerCase().includes(q));
          if (q !== '' && !nameMatch && visibleItems.length === 0) return null;

          const selectedItems = items.filter((i) => block.matrix[i.id]?.selected);
          // Old projects may already hold several; let the user untick down to one.
          const legacyMulti = single && selectedItems.length > 1;
          const isOpen = q !== '' ? true : legacyMulti ? open[svc.id] !== false : !!open[svc.id];

          return (
            <div key={svc.id} className={block.enabled ? 'bg-white' : 'bg-gray-50/60'}>
              {/* Header */}
              <div className="flex items-center gap-3 px-3 py-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={block.enabled}
                  aria-label={`${block.enabled ? 'Remove' : 'Add'} ${svc.name}`}
                  onClick={() => toggleService(svc, !block.enabled)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    block.enabled ? 'bg-blue-600' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      block.enabled ? 'translate-x-[18px]' : 'translate-x-0.5'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [svc.id]: !o[svc.id] }))}
                  className="flex-1 min-w-0 flex items-center gap-2 text-left"
                  aria-expanded={isOpen}
                >
                  <span
                    className={`font-medium truncate ${
                      block.enabled ? 'text-gray-900' : 'text-gray-600'
                    }`}
                  >
                    {svc.name}
                  </span>
                  {single && (
                    <span className="shrink-0 text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                      Pick one
                    </span>
                  )}
                  {block.enabled && (
                    <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                      {selectedItems.length}/{items.length}
                    </span>
                  )}
                  {!isOpen && selectedItems.length > 0 && (
                    <span className="hidden md:block text-xs text-gray-500 truncate">
                      {selectedItems
                        .map((i) => `${i.label} ×${block.matrix[i.id].quantity || '?'}`)
                        .join(' · ')}
                    </span>
                  )}
                  <ChevronDown
                    size={16}
                    className={`ml-auto shrink-0 text-gray-400 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Body */}
              {isOpen && (
                <div className="px-3 pb-3 pl-[3.25rem]">
                  {!block.enabled && (
                    <p className="text-xs text-gray-500 mb-2">
                      Turn the switch on, or tick a deliverable, to add this service.
                    </p>
                  )}
                  {single && (
                    <p className="flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1.5 mb-2">
                      <Info size={13} />
                      {legacyMulti
                        ? `This project has ${selectedItems.length} deliverables saved, but only one is allowed. Untick the extra ones before saving.`
                        : 'Only one deliverable can be chosen for this service.'}
                    </p>
                  )}
                  {items.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No deliverables defined for this service yet (add them under Services).
                    </p>
                  ) : visibleItems.length === 0 ? (
                    <p className="text-sm text-gray-500">No deliverables match your search.</p>
                  ) : (
                    <ul className="divide-y divide-gray-100 border border-gray-200 rounded-md">
                      {visibleItems.map((mi) => {
                        const row = block.matrix[mi.id] ?? {
                          selected: false,
                          quantity: '',
                          remarks: '',
                        };
                        const err = row.selected ? qtyError(row.quantity) : null;
                        const invalid = showErrors && !!err;
                        const noteKey = `${svc.id}:${mi.id}`;
                        const noteShown = row.remarks !== '' || noteOpen[noteKey];
                        return (
                          <li
                            key={mi.id}
                            data-invalid={invalid ? 'true' : undefined}
                            className={`px-3 py-2 ${row.selected ? 'bg-blue-50/50' : ''}`}
                          >
                            <div className="flex items-center gap-3">
                              <input
                                id={`mi-${mi.id}`}
                                type={single && !legacyMulti ? 'radio' : 'checkbox'}
                                name={single && !legacyMulti ? `single-${svc.id}` : undefined}
                                className="h-4 w-4 border-gray-300 text-blue-600 focus:ring-blue-500"
                                checked={row.selected}
                                onChange={(e) => toggleItem(svc, mi, e.target.checked)}
                              />
                              <label
                                htmlFor={`mi-${mi.id}`}
                                className="flex-1 min-w-0 text-sm text-gray-800 cursor-pointer truncate"
                                title={mi.label}
                              >
                                {mi.label}
                              </label>
                              {row.selected && (
                                <>
                                  {!noteShown && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setNoteOpen((n) => ({ ...n, [noteKey]: true }))
                                      }
                                      className="text-gray-400 hover:text-blue-600"
                                      title="Add remarks"
                                      aria-label="Add remarks"
                                    >
                                      <MessageSquarePlus size={16} />
                                    </button>
                                  )}
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs text-gray-500">Qty</span>
                                    <input
                                      type="number"
                                      min={1}
                                      step={1}
                                      inputMode="numeric"
                                      value={row.quantity}
                                      onChange={(e) => setRow(svc.id, mi.id, { quantity: e.target.value })}
                                      aria-invalid={!!err}
                                      className={`w-20 px-2 py-1 text-sm border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                        invalid ? 'border-red-400 bg-red-50' : 'border-gray-300'
                                      }`}
                                    />
                                  </div>
                                </>
                              )}
                            </div>
                            {row.selected && invalid && (
                              <p className="mt-1 ml-7 text-xs text-red-600">Quantity: {err}</p>
                            )}
                            {row.selected && noteShown && (
                              <input
                                type="text"
                                value={row.remarks}
                                onChange={(e) => setRow(svc.id, mi.id, { remarks: e.target.value })}
                                placeholder="Remarks (optional)"
                                className="mt-2 ml-7 w-[calc(100%-1.75rem)] px-2.5 py-1 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
