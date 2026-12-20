import {
  AppMeta,
  AppNotification,
  Category,
  DatabaseSnapshot,
  MonthlyBudget,
  PersonalGoal,
  SavingsGoal,
  Transaction,
  UserPreferences,
  WeeklySpendingRecord,
} from '../types';
import { computeWeeklySpendingRecords } from '../utils/format';
import { createInitialSeedData, DEFAULT_PREFERENCES } from './seed';

export const DB_NAME = 'impr0vo_db';
export const DB_VERSION = 1;

export type StoreName =
  | 'transactions'
  | 'categories'
  | 'monthlyBudgets'
  | 'weeklySpending'
  | 'goals'
  | 'savingsGoals'
  | 'notifications'
  | 'preferences'
  | 'meta';

export const ALL_STORES: StoreName[] = [
  'transactions',
  'categories',
  'monthlyBudgets',
  'weeklySpending',
  'goals',
  'savingsGoals',
  'notifications',
  'preferences',
  'meta',
];

export interface StorageHealth {
  available: boolean;
  error?: string;
  usageBytes?: number;
  quotaBytes?: number;
  persisted?: boolean;
}

class StorageError extends Error {
  public readonly isQuota: boolean;
  constructor(message: string, isQuota = false) {
    super(message);
    this.name = 'StorageError';
    this.isQuota = isQuota;
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name;
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED';
}

export function isIndexedDBSupported(): boolean {
  try {
    return typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
  } catch {
    return false;
  }
}

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (!isIndexedDBSupported()) {
      reject(
        new StorageError(
          'IndexedDB is unavailable in this browser context. Your changes cannot be permanently saved.'
        )
      );
      return;
    }

    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(
        new StorageError(
          err instanceof Error ? err.message : 'Unable to open browser database.'
        )
      );
      return;
    }

    // Additive-only upgrades: never delete or clear existing user stores.
    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains('transactions')) {
        const s = db.createObjectStore('transactions', { keyPath: 'id' });
        s.createIndex('date', 'date', { unique: false });
        s.createIndex('type', 'type', { unique: false });
        s.createIndex('categoryId', 'categoryId', { unique: false });
      }
      if (!db.objectStoreNames.contains('categories')) {
        const s = db.createObjectStore('categories', { keyPath: 'id' });
        s.createIndex('type', 'type', { unique: false });
      }
      if (!db.objectStoreNames.contains('monthlyBudgets')) {
        const s = db.createObjectStore('monthlyBudgets', { keyPath: 'id' });
        s.createIndex('month', 'month', { unique: false });
      }
      if (!db.objectStoreNames.contains('weeklySpending')) {
        db.createObjectStore('weeklySpending', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('goals')) {
        const s = db.createObjectStore('goals', { keyPath: 'id' });
        s.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains('savingsGoals')) {
        const s = db.createObjectStore('savingsGoals', { keyPath: 'id' });
        s.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains('notifications')) {
        const s = db.createObjectStore('notifications', { keyPath: 'id' });
        s.createIndex('read', 'read', { unique: false });
      }
      if (!db.objectStoreNames.contains('preferences')) {
        db.createObjectStore('preferences', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      const msg = request.error?.message ?? 'Failed to open IndexedDB.';
      reject(new StorageError(msg, isQuotaError(request.error)));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(
        new StorageError(
          'Database upgrade is blocked by another open Impr0vo tab. Close other tabs and reload.'
        )
      );
    };
  });

  return dbPromise;
}

function wrapRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      reject(
        new StorageError(
          req.error?.message ?? 'Browser storage operation failed.',
          isQuotaError(req.error)
        )
      );
    };
  });
}

function awaitTx(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => {
      reject(
        new StorageError(
          tx.error?.message ?? 'Browser storage transaction failed.',
          isQuotaError(tx.error)
        )
      );
    };
    tx.onabort = () => {
      reject(
        new StorageError(
          tx.error?.message ?? 'Browser storage transaction was aborted.',
          isQuotaError(tx.error)
        )
      );
    };
  });
}

export async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const store = tx.objectStore(storeName);
  const res = await wrapRequest(store.getAll());
  return res as T[];
}

export async function addRecord<T>(storeName: StoreName, record: T): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  // Uses .add so adding a new record can NEVER silently overwrite an existing key.
  tx.objectStore(storeName).add(record);
  await awaitTx(tx);
}

export async function putRecord<T>(storeName: StoreName, record: T): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(record);
  await awaitTx(tx);
}

export async function putManyRecords<T>(storeName: StoreName, records: T[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  for (const r of records) {
    store.put(r);
  }
  await awaitTx(tx);
}

export async function deleteRecord(storeName: StoreName, key: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(key);
  await awaitTx(tx);
}

/**
 * Synchronizes the persisted weeklySpending store from the authoritative transactions store.
 * Never touches transactions or any other user store.
 */
export async function syncWeeklySpendingStore(
  transactions: Transaction[]
): Promise<WeeklySpendingRecord[]> {
  const records = computeWeeklySpendingRecords(transactions);
  const db = await openDatabase();
  const tx = db.transaction('weeklySpending', 'readwrite');
  const store = tx.objectStore('weeklySpending');
  store.clear();
  for (const r of records) {
    store.put(r);
  }
  await awaitTx(tx);
  return records;
}

/**
 * Loads the complete database snapshot.
 * Only seeds initial starter records on a genuinely brand-new database where `meta.initialized`
 * has never been set and all primary user stores are empty.
 * NEVER clears or resets existing user data!
 */
export async function loadOrInitializeDatabase(): Promise<DatabaseSnapshot> {
  const [
    transactions,
    categories,
    monthlyBudgets,
    weeklySpending,
    goals,
    savingsGoals,
    notifications,
    prefsList,
    metaList,
  ] = await Promise.all([
    getAllFromStore<Transaction>('transactions'),
    getAllFromStore<Category>('categories'),
    getAllFromStore<MonthlyBudget>('monthlyBudgets'),
    getAllFromStore<WeeklySpendingRecord>('weeklySpending'),
    getAllFromStore<PersonalGoal>('goals'),
    getAllFromStore<SavingsGoal>('savingsGoals'),
    getAllFromStore<AppNotification>('notifications'),
    getAllFromStore<UserPreferences>('preferences'),
    getAllFromStore<AppMeta>('meta'),
  ]);

  const initializedMeta = metaList.find((m) => m.key === 'initialized');
  const hasAnyData =
    transactions.length > 0 ||
    categories.length > 0 ||
    monthlyBudgets.length > 0 ||
    goals.length > 0 ||
    savingsGoals.length > 0 ||
    notifications.length > 0 ||
    prefsList.length > 0;

  if (!initializedMeta && !hasAnyData) {
    const seed = createInitialSeedData();
    const db = await openDatabase();
    const tx = db.transaction(ALL_STORES, 'readwrite');

    seed.categories.forEach((c) => tx.objectStore('categories').put(c));
    seed.transactions.forEach((t) => tx.objectStore('transactions').put(t));
    seed.monthlyBudgets.forEach((b) => tx.objectStore('monthlyBudgets').put(b));
    seed.weeklySpending.forEach((w) => tx.objectStore('weeklySpending').put(w));
    seed.goals.forEach((g) => tx.objectStore('goals').put(g));
    seed.savingsGoals.forEach((s) => tx.objectStore('savingsGoals').put(s));
    seed.notifications.forEach((n) => tx.objectStore('notifications').put(n));
    tx.objectStore('preferences').put(seed.preferences);
    seed.meta.forEach((m) => tx.objectStore('meta').put(m));

    await awaitTx(tx);
    return seed;
  }

  // Ensure default preferences & initialized marker exist without overwriting anything.
  const preferences = prefsList[0] ?? { ...DEFAULT_PREFERENCES, updatedAt: new Date().toISOString() };
  if (prefsList.length === 0) {
    await putRecord('preferences', preferences);
  }
  if (!initializedMeta) {
    const marker: AppMeta = {
      key: 'initialized',
      value: true,
      updatedAt: new Date().toISOString(),
    };
    await putRecord('meta', marker);
    metaList.push(marker);
  }

  // Keep weekly spending rollup fresh if transactions exist and rollup is empty
  const resolvedWeekly =
    weeklySpending.length > 0 || transactions.length === 0
      ? weeklySpending
      : await syncWeeklySpendingStore(transactions);

  return {
    transactions,
    categories,
    monthlyBudgets,
    weeklySpending: resolvedWeekly,
    goals,
    savingsGoals,
    notifications,
    preferences,
    meta: metaList,
  };
}

/**
 * Restores a validated backup snapshot in either 'merge' or 'replace' mode.
 * Merge mode preserves all existing records and only adds records whose ID does not exist yet.
 * Replace mode only runs when the user explicitly confirms in the UI.
 */
export async function restoreDatabaseSnapshot(
  snapshot: DatabaseSnapshot,
  mode: 'merge' | 'replace'
): Promise<DatabaseSnapshot> {
  const db = await openDatabase();

  if (mode === 'replace') {
    const tx = db.transaction(ALL_STORES, 'readwrite');
    for (const storeName of ALL_STORES) {
      tx.objectStore(storeName).clear();
    }
    snapshot.categories.forEach((r) => tx.objectStore('categories').put(r));
    snapshot.transactions.forEach((r) => tx.objectStore('transactions').put(r));
    snapshot.monthlyBudgets.forEach((r) => tx.objectStore('monthlyBudgets').put(r));
    snapshot.goals.forEach((r) => tx.objectStore('goals').put(r));
    snapshot.savingsGoals.forEach((r) => tx.objectStore('savingsGoals').put(r));
    snapshot.notifications.forEach((r) => tx.objectStore('notifications').put(r));
    tx.objectStore('preferences').put({ ...snapshot.preferences, id: 'default' });
    const meta = [...snapshot.meta];
    if (!meta.some((m) => m.key === 'initialized')) {
      meta.push({ key: 'initialized', value: true, updatedAt: new Date().toISOString() });
    }
    meta.forEach((m) => tx.objectStore('meta').put(m));
    const weekly = computeWeeklySpendingRecords(snapshot.transactions);
    weekly.forEach((w) => tx.objectStore('weeklySpending').put(w));
    await awaitTx(tx);
  } else {
    // Merge: collect existing keys in a readonly transaction first, then write missing records
    // in a clean readwrite transaction so no microtask ever risks auto-committing the write tx.
    const mergeStores: StoreName[] = [
      'categories',
      'transactions',
      'monthlyBudgets',
      'goals',
      'savingsGoals',
      'notifications',
    ];
    const readTx = db.transaction(mergeStores, 'readonly');
    const keyEntries = await Promise.all(
      mergeStores.map(async (storeName) => {
        const keys = await wrapRequest(readTx.objectStore(storeName).getAllKeys());
        return [storeName, new Set(keys.map(String))] as const;
      })
    );
    const existingKeys = new Map<StoreName, Set<string>>(keyEntries);

    const writeTx = db.transaction(mergeStores, 'readwrite');
    const addMissing = <T extends { id: string }>(storeName: StoreName, rows: T[]) => {
      const seen = existingKeys.get(storeName) ?? new Set<string>();
      const store = writeTx.objectStore(storeName);
      for (const row of rows) {
        if (!seen.has(row.id)) {
          store.put(row);
        }
      }
    };

    addMissing('categories', snapshot.categories);
    addMissing('transactions', snapshot.transactions);
    addMissing('monthlyBudgets', snapshot.monthlyBudgets);
    addMissing('goals', snapshot.goals);
    addMissing('savingsGoals', snapshot.savingsGoals);
    addMissing('notifications', snapshot.notifications);
    await awaitTx(writeTx);
  }

  // Re-read authoritative state & sync weeklySpending rollup
  const fresh = await loadOrInitializeDatabase();
  const weeklySpending = await syncWeeklySpendingStore(fresh.transactions);
  return { ...fresh, weeklySpending };
}

export async function getStorageHealth(): Promise<StorageHealth> {
  if (!isIndexedDBSupported()) {
    return {
      available: false,
      error: 'IndexedDB is not available in this browser (e.g., restricted private mode).',
    };
  }
  try {
    await openDatabase();
    let usageBytes: number | undefined;
    let quotaBytes: number | undefined;
    let persisted: boolean | undefined;

    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage;
      quotaBytes = est.quota;
    }
    if (navigator.storage && typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
    return { available: true, usageBytes, quotaBytes, persisted };
  } catch (err) {
    return {
      available: false,
      error: err instanceof Error ? err.message : 'Unable to access browser storage.',
    };
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported browsers
  }
  return false;
}
