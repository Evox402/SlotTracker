import type { Category } from '../store/store';
import { dotColor } from './colors';

export function CategoryList({ categories }: { categories: Category[] }) {
  return (
    <ul className="flex flex-col gap-2" aria-label="Your categories">
      {categories.map((c) => (
        <li
          key={c.id}
          className="flex min-h-target items-center gap-3 rounded-card border border-line bg-card px-4 py-3"
        >
          <span aria-hidden className={`size-3 rounded-full ${dotColor[c.color]}`} />
          <span className="font-bold">{c.name}</span>
          <span className="ml-auto text-small text-muted">{c.items.length}/5</span>
        </li>
      ))}
    </ul>
  );
}
