import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';

type State<T> = { value?: T; error?: unknown };

// Re-renders with the query result whenever the underlying data changes.
// A failing query is rethrown during render so the error boundary can show it.
export function useLiveQuery<T>(query: () => Promise<T>): T | undefined {
  const [state, setState] = useState<State<T>>({});
  useEffect(() => {
    const sub = liveQuery(query).subscribe({
      next: (value) => setState({ value }),
      error: (error) => setState({ error }),
    });
    return () => sub.unsubscribe();
  }, [query]);
  if (state.error) throw state.error;
  return state.value;
}
