import { now } from '../clock';
import {
  adjustedLength,
  adjustedMax,
  availableColors,
  canAddBonus,
  canAddCategory,
  canAddItem,
  canDeleteCategory,
  canEditPlan,
  canStart,
  clampCount,
  type Ok,
  type Refusal,
} from '../domain/rules';
import { nextWeek } from '../domain/week';
import type { ColorKey, WeekKey } from '../domain/types';
import type { Result } from '../store/backup';
import { store } from './store';
import { loadWeekData, viewOf } from './week-data';

async function currentView() {
  const t = now();
  const data = await loadWeekData(t);
  return { data, view: viewOf(data, t), t };
}

export async function addCategory(name: string, color: ColorKey): Promise<Ok | Refusal<'max-categories' | 'colour-taken' | 'empty-name'>> {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, reason: 'empty-name' };
  const categories = await store.categories.list();
  const allowed = canAddCategory(categories);
  if (!allowed.ok) return allowed;
  if (!availableColors(categories).includes(color)) return { ok: false, reason: 'colour-taken' };
  await store.categories.add({ name: trimmed, color });
  return { ok: true };
}

export async function renameCategory(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (trimmed) await store.categories.update(id, { name: trimmed });
}

async function itemsOf(id: string): Promise<string[]> {
  return (await store.categories.list()).find((c) => c.id === id)?.items ?? [];
}

export async function addItem(categoryId: string, text: string): Promise<Ok | Refusal<'max-items' | 'empty-name'>> {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, reason: 'empty-name' };
  const category = (await store.categories.list()).find((c) => c.id === categoryId);
  if (!category) return { ok: false, reason: 'empty-name' };
  const allowed = canAddItem(category);
  if (!allowed.ok) return allowed;
  await store.categories.update(categoryId, { items: [...category.items, trimmed] });
  return { ok: true };
}

export async function renameItem(categoryId: string, index: number, text: string): Promise<void> {
  const trimmed = text.trim();
  const items = await itemsOf(categoryId);
  if (trimmed && index < items.length) await store.categories.update(categoryId, { items: items.map((it, i) => (i === index ? trimmed : it)) });
}

export async function removeItem(categoryId: string, index: number): Promise<void> {
  const items = await itemsOf(categoryId);
  await store.categories.update(categoryId, { items: items.filter((_, i) => i !== index) });
}

export async function deleteCategory(categoryId: string): Promise<Ok | Refusal<'open-slots'>> {
  const { view, t } = await currentView();
  const allowed = canDeleteCategory(view, categoryId);
  if (!allowed.ok) return allowed;
  await store.categories.archive(categoryId, t.toISOString());
  return { ok: true };
}

/** Saves the plan of this week (until its first slot starts) or of the next one (always open). */
export async function savePlan(allocations: Record<string, number>, weekStart?: WeekKey): Promise<Ok | Refusal<'locked' | 'out-of-range'>> {
  const { data, view } = await currentView();
  const target = weekStart ?? view.weekStart;
  if (target !== view.weekStart && target !== nextWeek(view.weekStart)) return { ok: false, reason: 'out-of-range' };
  if (target === view.weekStart) {
    const allowed = canEditPlan(view);
    if (!allowed.ok) return allowed;
  }
  const max = data.settings.maxPerCategory;
  const clamped = Object.fromEntries(Object.entries(allocations).map(([id, n]) => [id, clampCount(n, max)]));
  const existing = target === view.weekStart ? data.plan : await store.plans.get(target);
  await store.plans.put({ weekStart: target, allocations: clamped, bonus: existing?.bonus ?? {} });
  return { ok: true };
}

/** One more open slot in a category this week, regardless of the per-category max. */
export async function addBonus(categoryId: string): Promise<Ok | Refusal<'not-complete' | 'unknown-category'>> {
  const { data, view } = await currentView();
  const allowed = canAddBonus(view);
  if (!allowed.ok || !data.plan) return { ok: false, reason: 'not-complete' };
  if (!data.categories.some((c) => c.id === categoryId && !c.archivedAt)) return { ok: false, reason: 'unknown-category' };
  const bonus = { ...data.plan.bonus, [categoryId]: (data.plan.bonus[categoryId] ?? 0) + 1 };
  await store.plans.put({ ...data.plan, bonus });
  return { ok: true };
}

export async function completeSetup(): Promise<void> {
  await store.settings.put({ setupDone: true });
}

export async function startSlot(categoryId: string): Promise<Ok | Refusal<'running' | 'none-open'>> {
  const { data, view, t } = await currentView();
  const allowed = canStart(view, categoryId);
  if (!allowed.ok) return allowed;
  await store.slots.start({ categoryId, weekStart: view.weekStart, startedAt: t.toISOString(), lengthMin: data.settings.defaultLengthMin });
  return { ok: true };
}

export async function adjustLength(slotId: string, currentMin: number, deltaMin: number): Promise<void> {
  const next = adjustedLength(currentMin, deltaMin);
  if (next !== currentMin) await store.slots.adjustLength(slotId, next);
}

export const finishSlot = (slotId: string) => store.slots.finish(slotId, now().toISOString());
export const cancelSlot = (slotId: string) => store.slots.cancel(slotId, now().toISOString());

/** Changes the default for the next slot; a running slot keeps its own length. */
export async function changeDefaultLength(deltaMin: number): Promise<void> {
  const { defaultLengthMin } = await store.settings.get();
  await store.settings.put({ defaultLengthMin: adjustedLength(defaultLengthMin, deltaMin) });
}

/** Changes the cap of the Plan steppers; saved plans keep their counts. */
export async function changeMaxPerCategory(delta: number): Promise<void> {
  const { maxPerCategory } = await store.settings.get();
  await store.settings.put({ maxPerCategory: adjustedMax(maxPerCategory, delta) });
}

export const backupFileName = (t: Date) =>
  `slottracker-backup-${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}.json`;

/** Downloads everything as `slottracker-backup-YYYY-MM-DD.json`. */
export async function exportBackup(): Promise<void> {
  const t = now();
  const text = await store.exportJson(t.toISOString());
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName(t);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** All-or-nothing: the result says what is wrong with the file, and the data stays as it was. */
export async function importBackup(file: File): Promise<Result> {
  return store.importJson(await file.text());
}
