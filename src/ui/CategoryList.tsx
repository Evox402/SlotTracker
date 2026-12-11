import { useState } from 'react';
import { addCategory, addItem, deleteCategory, removeItem, renameCategory, renameItem } from '../app/commands';
import { run } from '../app/errors';
import { useWeek } from '../app/week-context';
import { availableColors, canAddCategory, canAddItem } from '../domain/rules';
import { COLOR_KEYS, type Category, type ColorKey } from '../domain/types';
import { strings } from '../strings';
import { catColor } from './format';

function NewCategory({ categories, startOpen }: { categories: Category[]; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [name, setName] = useState('');
  const free = availableColors(categories);
  const [picked, setPicked] = useState<ColorKey | null>(null);
  const color = picked && free.includes(picked) ? picked : free[0];
  const canAdd = canAddCategory(categories).ok;

  if (!open) {
    return (
      <button
        type="button"
        disabled={!canAdd}
        onClick={() => setOpen(true)}
        className="min-h-[var(--target-min)] w-full rounded-card border border-line bg-transparent py-3 font-bold"
      >
        {strings.categories.newCategory}
      </button>
    );
  }

  const submit = async () => {
    if (!color) return;
    const result = await run(addCategory(name, color));
    if (result?.ok) {
      setName('');
      setPicked(null);
      setOpen(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-3 rounded-card bg-card p-4"
    >
      <label className="flex flex-col gap-1 text-[length:var(--font-size-small)] font-semibold text-muted">
        {strings.categories.nameLabel}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={strings.categories.namePlaceholder}
          className="min-h-[var(--target-min)] rounded-xl border border-line bg-bg px-3 text-[length:var(--font-size-body)] text-ink"
        />
      </label>
      <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
        <legend className="mb-1 p-0 text-[length:var(--font-size-small)] font-semibold text-muted">{strings.categories.colour}</legend>
        {COLOR_KEYS.map((key) => {
          const taken = !free.includes(key);
          return (
            <label key={key} className={`relative ${taken ? 'opacity-30' : ''}`}>
              <input
                type="radio"
                name="colour"
                value={key}
                disabled={taken}
                checked={color === key}
                onChange={() => setPicked(key)}
                className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0"
              />
              <span
                aria-hidden
                style={{ background: catColor(key) }}
                className="block size-11 rounded-full border-4 border-transparent peer-checked:border-ink peer-focus-visible:outline-3 peer-focus-visible:outline-primary"
              />
              <span className="sr-only">{strings.colours[key]}</span>
            </label>
          );
        })}
      </fieldset>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!name.trim() || !color}
          className="min-h-[var(--target-min)] flex-1 rounded-pill border-0 bg-ink font-bold text-bg"
        >
          {strings.categories.add}
        </button>
        {!startOpen && (
          <button type="button" onClick={() => setOpen(false)} className="min-h-[var(--target-min)] rounded-pill border border-line bg-transparent px-5 font-semibold">
            {strings.categories.cancel}
          </button>
        )}
      </div>
    </form>
  );
}

const inlineInput = 'min-h-[var(--target-min)] min-w-0 flex-1 rounded-lg border-0 bg-transparent px-1 text-[length:var(--font-size-body)]';

function CommitInput({ value, label, onCommit, bold }: { value: string; label: string; onCommit: (v: string) => void; bold?: boolean }) {
  return (
    <input
      key={value}
      aria-label={label}
      defaultValue={value}
      onBlur={(e) => {
        if (e.target.value.trim() !== value) onCommit(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className={`${inlineInput} ${bold ? 'text-[length:var(--font-size-name)] font-extrabold' : ''}`}
    />
  );
}

function CategoryCard({ category }: { category: Category }) {
  const [draft, setDraft] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [refused, setRefused] = useState(false);
  const itemsFull = !canAddItem(category).ok;

  const submitItem = async () => {
    const result = await run(addItem(category.id, draft));
    if (result?.ok) setDraft('');
  };

  return (
    <section aria-label={category.name} className="rounded-card bg-card p-4">
      <div className="flex items-center gap-2">
        <span aria-hidden style={{ background: catColor(category.color) }} className="size-3 shrink-0 rounded-full" />
        <CommitInput bold value={category.name} label={strings.categories.renameCategory(category.name)} onCommit={(v) => void run(renameCategory(category.id, v))} />
        <span className="text-[length:var(--font-size-small)] font-semibold text-muted">{strings.categories.count(category.items.length)}</span>
      </div>
      <ul className="m-0 list-none p-0">
        {category.items.map((item, index) => (
          <li key={`${index}-${item}`} className="flex items-center">
            <CommitInput value={item} label={strings.categories.renameItem(item)} onCommit={(v) => void run(renameItem(category.id, index, v))} />
            <button
              type="button"
              aria-label={strings.categories.removeItem(item)}
              onClick={() => void run(removeItem(category.id, index))}
              className="min-h-[var(--target-min)] min-w-[var(--target-min)] border-0 bg-transparent text-xl text-muted"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      {!itemsFull && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitItem();
          }}
          className="mt-2 flex gap-2"
        >
          <input
            aria-label={strings.categories.newItemFor(category.name)}
            value={draft}
            maxLength={40}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={strings.categories.itemPlaceholder}
            className="min-h-[var(--target-min)] min-w-0 flex-1 rounded-xl border border-line bg-card px-3"
          />
          <button
            type="submit"
            aria-label={strings.categories.addItem(category.name)}
            disabled={!draft.trim()}
            className="min-h-[var(--target-min)] rounded-xl border-0 bg-ink px-5 font-bold text-bg"
          >
            {strings.categories.add}
          </button>
        </form>
      )}
      {itemsFull && <p className="m-0 mt-1 text-[length:var(--font-size-small)] text-muted">{strings.categories.itemsFull}</p>}
      <div className="mt-2 flex items-center justify-end gap-2">
        {refused && (
          <p role="alert" className="m-0 flex-1 text-[length:var(--font-size-small)] font-semibold">
            {strings.categories.refused}
          </p>
        )}
        {!confirming && (
          <button
            type="button"
            onClick={() => {
              setRefused(false);
              setConfirming(true);
            }}
            className="min-h-[var(--target-min)] border-0 bg-transparent px-2 text-[length:var(--font-size-small)] font-semibold text-muted underline"
          >
            {strings.categories.delete(category.name)}
          </button>
        )}
      </div>
      {confirming && (
        <div role="alertdialog" aria-label={strings.categories.confirmDelete(category.name)} className="mt-1 flex items-center gap-2">
          <span className="flex-1 font-semibold">{strings.categories.confirmDelete(category.name)}</span>
          <button type="button" onClick={() => setConfirming(false)} className="min-h-[var(--target-min)] rounded-pill border border-line bg-transparent px-4 font-semibold">
            {strings.categories.cancel}
          </button>
          <button
            type="button"
            onClick={async () => {
              const result = await run(deleteCategory(category.id));
              setConfirming(false);
              if (result && !result.ok) setRefused(true);
            }}
            className="min-h-[var(--target-min)] rounded-pill border-0 bg-ink px-4 font-bold text-bg"
          >
            {strings.categories.confirm}
          </button>
        </div>
      )}
    </section>
  );
}

export function CategoryList() {
  const { data } = useWeek();
  const active = data.categories.filter((c) => !c.archivedAt);
  return (
    <div className="flex flex-col gap-[var(--space-stack)]">
      {active.map((c) => (
        <CategoryCard key={c.id} category={c} />
      ))}
      <NewCategory categories={data.categories} startOpen={active.length === 0} />
    </div>
  );
}
