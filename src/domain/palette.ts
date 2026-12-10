export const COLOR_KEYS = ['blue', 'green', 'amber', 'red', 'purple', 'teal'] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];
export const MAX_CATEGORIES = COLOR_KEYS.length;
export const MAX_ITEMS = 5;
