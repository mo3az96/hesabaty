/** Two small stores on the phone: lines not sent yet, and the last answers of the server. */
const NAME = 'hesabaty-notebook';
/** The accounting app's. The notebook never reads it, so nothing in it can reach the new server. */
const OLD_NAME = 'hesabaty';

/** Repeated on every start, because a tab of the old app that is still open holds it back. Costs nothing once it is gone. */
export function forgetOldApp() {
  if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase(OLD_NAME);
}

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('outbox', { keyPath: 'uuid' });
      request.result.createObjectStore('cache');
    };
    request.onsuccess = () => {
      // The browser may close it under pressure; the next use opens it again.
      request.result.onclose = () => (opening = null);
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error('IndexedDB'));
  }).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

/** Resolves only once the change is really stored. */
export async function change(
  store: 'outbox' | 'cache',
  work: (store: IDBObjectStore) => void,
): Promise<void> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, 'readwrite');
    work(transaction.objectStore(store));
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB'));
  });
}

export async function read<T>(
  store: 'outbox' | 'cache',
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = work(db.transaction(store).objectStore(store));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB'));
  });
}
