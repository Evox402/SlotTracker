import type { ColorKey } from '../domain/palette';

export const dotColor: Record<ColorKey, string> = {
  blue: 'bg-[var(--cat-blue)]',
  green: 'bg-[var(--cat-green)]',
  amber: 'bg-[var(--cat-amber)]',
  red: 'bg-[var(--cat-red)]',
  purple: 'bg-[var(--cat-purple)]',
  teal: 'bg-[var(--cat-teal)]',
};

export const colorVar: Record<ColorKey, string> = {
  blue: 'var(--cat-blue)',
  green: 'var(--cat-green)',
  amber: 'var(--cat-amber)',
  red: 'var(--cat-red)',
  purple: 'var(--cat-purple)',
  teal: 'var(--cat-teal)',
};
