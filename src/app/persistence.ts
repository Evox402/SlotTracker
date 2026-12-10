import { useEffect, useState } from 'react';

export type StorageStatus = 'checking' | 'persistent' | 'may-be-cleared';

// Asked once at app start; the answer is shown in Settings (PRD risk 1).
const request: Promise<boolean> =
  typeof navigator !== 'undefined' && navigator.storage?.persist
    ? navigator.storage.persist().catch(() => false)
    : Promise.resolve(false);

export function useStorageStatus(): StorageStatus {
  const [status, setStatus] = useState<StorageStatus>('checking');
  useEffect(() => {
    let live = true;
    void request.then((ok) => live && setStatus(ok ? 'persistent' : 'may-be-cleared'));
    return () => {
      live = false;
    };
  }, []);
  return status;
}
