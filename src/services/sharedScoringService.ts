import { openDB } from './IndexedDBService';

export interface PendingDelivery {
  eventId: string;
  matchId: string;
  inningsId: string;
  expectedMatchVersion: number;
  sequenceNumber: number;
  payload: unknown;
  status: 'PENDING' | 'CONFLICT';
  error?: string;
  createdAt: string;
}

const STORE = 'sync_queue';

export async function queueDelivery(delivery: Omit<PendingDelivery, 'status' | 'createdAt'>): Promise<void> {
  const database = await openDB();
  const record: PendingDelivery = { ...delivery, status: 'PENDING', createdAt: new Date().toISOString() };
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction([STORE], 'readwrite');
    transaction.objectStore(STORE).put({ ...record, id: record.eventId, entityType: 'delivery', operation: 'CREATE' });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function retryPending(apiBase: string): Promise<{ submitted: number; conflicts: number; pending: number }> {
  const database = await openDB();
  const records = await new Promise<PendingDelivery[]>((resolve, reject) => {
    const transaction = database.transaction([STORE], 'readonly');
    const request = transaction.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result.filter((item: any) => item.entityType === 'delivery') as PendingDelivery[]);
    request.onerror = () => reject(request.error);
  });

  let submitted = 0;
  let conflicts = 0;
  for (const record of records) {
    if (record.status === 'CONFLICT') {
      conflicts++;
      continue;
    }
    const response = await fetch(`${apiBase}/api/v1/matches/${record.matchId}/deliveries`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record.payload),
    });
    if (response.ok) {
      submitted++;
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction([STORE], 'readwrite');
        transaction.objectStore(STORE).delete(record.eventId);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    } else if (response.status === 409) {
      conflicts++;
      record.status = 'CONFLICT';
      record.error = 'Server match version changed; automatic replay stopped.';
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction([STORE], 'readwrite');
        transaction.objectStore(STORE).put({ ...record, id: record.eventId, entityType: 'delivery', operation: 'CREATE' });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    }
  }
  return { submitted, conflicts, pending: records.length - submitted };
}
