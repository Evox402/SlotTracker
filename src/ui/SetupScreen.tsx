import { useState, type FormEvent } from 'react';
import { addCategory } from '../app/useCategories';
import { finishSetup } from '../app/useSettings';
import { MAX_CATEGORIES } from '../domain/palette';
import type { Category } from '../store/store';
import { strings } from '../strings';
import { CategoryList } from './CategoryList';

export function SetupScreen({ categories }: { categories: Category[] }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const full = categories.length >= MAX_CATEGORIES;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || full) return;
    try {
      await addCategory(name);
      setName('');
      setError(undefined);
    } catch {
      setError(strings.setup.addFailed);
    }
  }

  async function next() {
    try {
      await finishSetup();
    } catch {
      setError(strings.setup.nextFailed);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col gap-stack px-page pt-8 pb-6">
      <h1 className="text-title font-extrabold">{strings.setup.title}</h1>
      <p className="text-muted">{full ? strings.setup.max : strings.setup.hint}</p>
      <form onSubmit={submit} className="flex gap-2">
        <label className="sr-only" htmlFor="category-name">
          {strings.setup.nameLabel}
        </label>
        <input
          id="category-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={full}
          maxLength={30}
          placeholder={strings.setup.placeholder}
          className="min-h-target flex-1 rounded-card border border-line bg-card px-4 text-ink placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={!name.trim() || full}
          className="min-h-target rounded-pill bg-ink px-6 font-bold text-bg disabled:opacity-50"
        >
          {strings.setup.add}
        </button>
      </form>
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <CategoryList categories={categories} />
      <button
        type="button"
        onClick={() => void next()}
        disabled={categories.length === 0}
        className="mt-auto min-h-primary rounded-pill bg-primary text-lg font-bold text-white disabled:opacity-50"
      >
        {strings.setup.next}
      </button>
    </main>
  );
}
