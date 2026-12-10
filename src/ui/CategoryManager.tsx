import { useState, type FormEvent } from 'react';
import {
  addCategory,
  addItem,
  removeItem,
  renameCategory,
  renameItem,
} from '../app/useCategories';
import { deleteCategory, RefusedError } from '../app/useSlots';
import { COLOR_KEYS, MAX_CATEGORIES, MAX_ITEMS, type ColorKey } from '../domain/palette';
import type { Category } from '../store/store';
import { strings } from '../strings';
import { dotColor } from './colors';
import { InlineEdit } from './InlineEdit';

const t = strings.categories;

function NewCategoryForm({
  categories,
  onDone,
  onError,
}: {
  categories: Category[];
  onDone: () => void;
  onError: (message: string) => void;
}) {
  const used = new Set(categories.map((c) => c.color));
  const [name, setName] = useState('');
  const [color, setColor] = useState<ColorKey>(() => COLOR_KEYS.find((k) => !used.has(k)) ?? COLOR_KEYS[0]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await addCategory(name, color);
      onDone();
    } catch {
      onError(t.addFailed);
    }
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="flex flex-col gap-3 rounded-card border border-line bg-card p-4"
    >
      <label className="sr-only" htmlFor="category-name">
        {t.nameLabel}
      </label>
      <input
        id="category-name"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={30}
        placeholder={t.placeholder}
        className="min-h-target rounded-card border border-line bg-bg px-4 text-ink placeholder:text-muted"
      />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{t.colour}</legend>
        {COLOR_KEYS.map((key) => (
          <label key={key} className="relative">
            <input
              type="radio"
              name="category-colour"
              value={key}
              aria-label={t.colours[key]}
              checked={color === key}
              disabled={used.has(key)}
              onChange={() => setColor(key)}
              className="peer sr-only"
            />
            <span
              className={`flex size-target items-center justify-center rounded-full text-white outline-offset-2 peer-checked:outline-3 peer-checked:outline-ink peer-focus-visible:outline-3 peer-focus-visible:outline-primary peer-disabled:opacity-25 ${dotColor[key]}`}
            >
              <span aria-hidden className={color === key ? 'font-extrabold' : 'hidden'}>
                ✓
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!name.trim()}
          className="min-h-target rounded-pill bg-ink px-6 font-bold text-bg disabled:opacity-50"
        >
          {t.add}
        </button>
        <button type="button" onClick={onDone} className="min-h-target rounded-pill px-4 font-semibold">
          {t.cancel}
        </button>
      </div>
    </form>
  );
}

function CategoryCard({ category, run }: { category: Category; run: (action: Promise<unknown>, onSaved?: () => void, onFailed?: () => void) => void }) {
  const [item, setItem] = useState('');
  const [confirming, setConfirming] = useState(false);
  const full = category.items.length >= MAX_ITEMS;

  function submitItem(e: FormEvent) {
    e.preventDefault();
    if (!item.trim()) return;
    // Keep the typed text if saving fails; don't wipe text typed meanwhile.
    const submitted = item;
    run(addItem(category.id, submitted), () => setItem((now) => (now === submitted ? '' : now)));
  }

  return (
    <li className="flex flex-col gap-2 rounded-card border border-line bg-card p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden className={`size-3 shrink-0 rounded-full ${dotColor[category.color]}`} />
        <InlineEdit
          value={category.name}
          label={t.renameCategory(category.name)}
          onSave={(name) => run(renameCategory(category.id, name))}
          className="font-bold"
        />
        <span className="ml-auto text-small text-muted">{strings.itemCount(category.items.length)}</span>
      </div>
      {category.items.length > 0 && (
        <ul className="flex flex-col">
          {category.items.map((name, index) => (
            <li key={`${index}-${name}`} className="flex items-center gap-2">
              <InlineEdit
                value={name}
                label={t.renameItem(name)}
                onSave={(next) => run(renameItem(category.id, index, next))}
                maxLength={60}
                className="min-w-0 flex-1 break-words"
              />
              <button
                type="button"
                aria-label={t.removeItem(name)}
                onClick={() => run(removeItem(category.id, index))}
                className="size-target shrink-0 text-muted"
              >
                <span aria-hidden>×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <form onSubmit={submitItem} className="flex gap-2">
          <label className="sr-only" htmlFor={`item-${category.id}`}>
            {t.itemLabel(category.name)}
          </label>
          <input
            id={`item-${category.id}`}
            value={item}
            onChange={(e) => setItem(e.target.value)}
            maxLength={60}
            placeholder={t.itemPlaceholder}
            className="min-h-target min-w-0 flex-1 rounded-card border border-line bg-card px-4 text-ink placeholder:text-muted"
          />
          <button
            type="submit"
            aria-label={t.addItemTo(category.name)}
            className="min-h-target rounded-pill bg-ink px-5 font-bold text-bg disabled:opacity-50"
          >
            {t.addItem}
          </button>
        </form>
      )}
      {confirming ? (
        <div role="alertdialog" aria-label={t.delete(category.name)} className="flex flex-col gap-2">
          <p className="font-semibold">{t.confirmDelete(category.name)}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => run(deleteCategory(category.id), undefined, () => setConfirming(false))}
              className="min-h-target rounded-pill bg-ink px-5 font-bold text-bg"
            >
              {t.confirm}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="min-h-target rounded-pill px-4 font-semibold"
            >
              {t.keep}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-label={t.delete(category.name)}
          onClick={() => setConfirming(true)}
          className="min-h-target self-start text-small font-semibold text-muted underline"
        >
          {strings.categories.confirm}
        </button>
      )}
    </li>
  );
}

/** Category cards plus "New category"; shared by the Categories tab and the setup flow. */
export function CategoryManager({ categories }: { categories: Category[] }) {
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string>();
  const full = categories.length >= MAX_CATEGORIES;

  function run(action: Promise<unknown>, onSaved?: () => void, onFailed?: () => void) {
    setError(undefined);
    action.then(onSaved, (e: unknown) => {
      setError(e instanceof RefusedError ? e.message : t.saveFailed);
      onFailed?.();
    });
  }

  return (
    <div className="flex flex-col gap-stack">
      {error && (
        <p role="alert" className="font-semibold">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-2" aria-label={t.listLabel}>
        {categories.map((c) => (
          <CategoryCard key={c.id} category={c} run={run} />
        ))}
      </ul>
      {adding && !full ? (
        <NewCategoryForm categories={categories} onDone={() => setAdding(false)} onError={setError} />
      ) : (
        <button
          type="button"
          disabled={full}
          onClick={() => setAdding(true)}
          className="min-h-target rounded-pill border border-line bg-card px-6 font-bold disabled:opacity-50"
        >
          {t.newCategory}
        </button>
      )}
      {full && <p className="text-muted">{strings.setup.max}</p>}
    </div>
  );
}
