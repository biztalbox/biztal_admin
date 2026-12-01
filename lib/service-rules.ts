/**
 * Client-safe business rules for services (no DB imports here).
 *
 * Each service has a selection_mode: 'MULTIPLE' (any number of deliverables)
 * or 'SINGLE' (only one deliverable per project).
 *
 * If the DB column has not been migrated yet (selection_mode is undefined),
 * we fall back to the old rule: Influencer Marketing = SINGLE.
 */
export type SelectionMode = 'MULTIPLE' | 'SINGLE';

export function isSingleChoiceService(svc: {
  name?: string | null;
  selection_mode?: string | null;
}): boolean {
  if (svc.selection_mode === 'SINGLE') return true;
  if (svc.selection_mode === 'MULTIPLE') return false;
  return /influencer/i.test(svc.name ?? '');
}
