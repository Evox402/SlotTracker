import { useSyncExternalStore } from 'react';

let current: string | null = null;
const listeners = new Set<() => void>();

function set(message: string | null) {
  current = message;
  listeners.forEach((l) => l());
}

/** Runs a command and surfaces a failure to the user instead of leaving an unhandled rejection. */
export async function run<T>(command: Promise<T>): Promise<T | undefined> {
  try {
    return await command;
  } catch (error) {
    set(error instanceof Error ? error.message : String(error));
    return undefined;
  }
}

export const dismissError = () => set(null);

export function useError(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
