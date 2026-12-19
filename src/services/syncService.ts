import { openDB } from './IndexedDBService';

export type SyncStatus = 'LOCAL_ONLY' | 'PENDING_UPLOAD' | 'SYNCED' | 'CONFLICT' | 'FAILED';

export interface SyncQueueItem {
  id: string;
  entityType: 'team' | 'player' | 'tournament' | 'match';
  localEntityId: string;
  cloudEntityId?: string;
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  status: SyncStatus;
  lastModifiedAt: string;
  lastSyncedVersion?: string;
  error?: string;
  payload?: unknown;
}

const STORE = 'sync_queue';

export async function enqueue(item: Omit<SyncQueueItem, 'id'> & { id?: string }): Promise<void> {
  const database = await openDB();
  const record: SyncQueueItem = { ...item, id: item.id || crypto.randomUUID() };
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction([STORE], 'readwrite');
    transaction.objectStore(STORE).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function pending(): Promise<SyncQueueItem[]> {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE], 'readonly');
    const request = transaction.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as SyncQueueItem[]);
    request.onerror = () => reject(request.error);
  });
}
