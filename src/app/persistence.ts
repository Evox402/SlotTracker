/** Asks the browser once, at startup, to keep our data; Settings shows the answer. */
export const persistence: Promise<boolean> = (async () => {
  if (!navigator.storage?.persist) return false;
  return (await navigator.storage.persisted()) || navigator.storage.persist();
})();
