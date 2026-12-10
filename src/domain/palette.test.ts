import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLOR_KEYS } from './palette';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe('category palette', () => {
  const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');

  it.each(COLOR_KEYS)('%s is defined and has at least 4.5:1 contrast with white text', (key) => {
    const match = css.match(new RegExp(`--cat-${key}:\\s*(#[0-9a-fA-F]{6})`));
    if (!match) throw new Error(`--cat-${key} missing in index.css`);
    const ratio = 1.05 / (luminance(match[1]) + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
