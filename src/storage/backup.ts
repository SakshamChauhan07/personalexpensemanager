import {
  AppMeta,
  AppNotification,
  BackupFile,
  Category,
  DatabaseSnapshot,
  MonthlyBudget,
  PersonalGoal,
  SavingsGoal,
  Transaction,
  UIPreferences,
  UserPreferences,
  WeeklySpendingRecord,
} from '../types';
import { computeWeeklySpendingRecords, isValidISODate, todayISO } from '../utils/format';
import { DEFAULT_PREFERENCES } from './seed';
import { DB_VERSION } from './db';

export function buildBackupFile(
  snapshot: DatabaseSnapshot,
  uiPreferences?: Partial<UIPreferences>
): BackupFile {
  return {
    appName: 'Impr0vo',
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    recordCounts: {
      transactions: snapshot.transactions.length,
      categories: snapshot.categories.length,
      monthlyBudgets: snapshot.monthlyBudgets.length,
      weeklySpending: snapshot.weeklySpending.length,
      goals: snapshot.goals.length,
      savingsGoals: snapshot.savingsGoals.length,
      notifications: snapshot.notifications.length,
    },
    data: snapshot,
    uiPreferences,
  };
}

export function downloadJSONBackup(backup: BackupFile): void {
  const filename = `impr0vo-backup-${todayISO()}.json`;
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTransactionsCSV(transactions: Transaction[], categories: Category[]): void {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const escape = (v: string | number | undefined) => {
    const s = String(v ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const header = ['Date', 'Title', 'Type', 'Category', 'Amount', 'Payment Method', 'Notes'];
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) =>
      [
        tx.date,
        tx.title,
        tx.type,
        catMap.get(tx.categoryId) ?? 'Uncategorized',
        tx.type === 'expense' ? -tx.amount : tx.amount,
        tx.paymentMethod,
        tx.notes ?? '',
      ]
        .map(escape)
        .join(',')
    );
  const csv = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `impr0vo-transactions-${todayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface BackupValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  backup?: BackupFile;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFinitePositiveOrZero(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

export function validateBackupJSON(rawText: string): BackupValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      errors: ['The selected file is not valid JSON. Please choose an Impr0vo backup file.'],
      warnings,
    };
  }

  if (!isObject(parsed)) {
    return {
      ok: false,
      errors: ['Backup root must be a JSON object.'],
      warnings,
    };
  }

  if (parsed.appName !== 'Impr0vo') {
    errors.push('File does not match Impr0vo backup format (missing appName: "Impr0vo").');
  }

  if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion < 1) {
    errors.push('Missing or invalid schemaVersion field.');
  } else if (parsed.schemaVersion > DB_VERSION) {
    warnings.push(
      `Backup schema version (${parsed.schemaVersion}) is newer than this app version (${DB_VERSION}). Some fields may be ignored.`
    );
  }

  if (!isObject(parsed.data)) {
    errors.push('Backup is missing the "data" payload object.');
    return { ok: false, errors, warnings };
  }

  const d = parsed.data;
  const arrayKeys = [
    'transactions',
    'categories',
    'monthlyBudgets',
    'goals',
    'savingsGoals',
    'notifications',
  ] as const;

  for (const k of arrayKeys) {
    if (!Array.isArray(d[k])) {
      errors.push(`Backup data.${k} must be an array.`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  // Validate individual records thoroughly
  const now = new Date().toISOString();
  const categories = (d.categories as unknown[]).filter((item, idx): item is Category => {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      (item.type !== 'income' && item.type !== 'expense')
    ) {
      errors.push(`Invalid category record at index ${idx}.`);
      return false;
    }
    return true;
  });

  const transactions = (d.transactions as unknown[]).filter((item, idx): item is Transaction => {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.title !== 'string' ||
      (item.type !== 'income' && item.type !== 'expense') ||
      !isFinitePositiveOrZero(item.amount) ||
      typeof item.categoryId !== 'string' ||
      !isValidISODate(item.date)
    ) {
      errors.push(`Invalid transaction record at index ${idx}.`);
      return false;
    }
    return true;
  });

  const monthlyBudgets = (d.monthlyBudgets as unknown[]).filter((item, idx): item is MonthlyBudget => {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.month !== 'string' ||
      !/^\d{4}-\d{2}$/.test(item.month) ||
      typeof item.categoryId !== 'string' ||
      !isFinitePositiveOrZero(item.limit)
    ) {
      errors.push(`Invalid monthly budget record at index ${idx}.`);
      return false;
    }
    return true;
  });

  const goals = (d.goals as unknown[]).filter((item, idx): item is PersonalGoal => {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.title !== 'string' ||
      !isFinitePositiveOrZero(item.targetValue) ||
      !isFinitePositiveOrZero(item.currentValue) ||
      !isValidISODate(item.deadline) ||
      (item.status !== 'active' && item.status !== 'completed' && item.status !== 'failed')
    ) {
      errors.push(`Invalid personal goal record at index ${idx}.`);
      return false;
    }
    return true;
  });

  const savingsGoals = (d.savingsGoals as unknown[]).filter((item, idx): item is SavingsGoal => {
    if (
      !isObject(item) ||
      typeof item.id !== 'string' ||
      typeof item.title !== 'string' ||
      !isFinitePositiveOrZero(item.targetAmount) ||
      !isFinitePositiveOrZero(item.currentAmount) ||
      !isValidISODate(item.deadline) ||
      (item.status !== 'active' && item.status !== 'completed' && item.status !== 'failed')
    ) {
      errors.push(`Invalid savings goal record at index ${idx}.`);
      return false;
    }
    return true;
  });

  const notifications = (d.notifications as unknown[]).filter((item, idx): item is AppNotification => {
    if (!isObject(item) || typeof item.id !== 'string' || typeof item.title !== 'string') {
      errors.push(`Invalid notification record at index ${idx}.`);
      return false;
    }
    return true;
  });

  // Cap error noise
  if (errors.length > 0) {
    return {
      ok: false,
      errors: errors.slice(0, 8),
      warnings,
    };
  }

  // Check duplicate IDs
  const checkDupes = (label: string, arr: { id: string }[]) => {
    const s = new Set<string>();
    let dups = 0;
    for (const r of arr) {
      if (s.has(r.id)) dups++;
      s.add(r.id);
    }
    if (dups > 0) {
      warnings.push(`${label} contains ${dups} duplicate ID(s); the latest entry will be used.`);
    }
  };
  checkDupes('Transactions', transactions);
  checkDupes('Categories', categories);
  checkDupes('Goals', goals);

  const preferences: UserPreferences = isObject(d.preferences)
    ? {
        ...DEFAULT_PREFERENCES,
        ...(d.preferences as Partial<UserPreferences>),
        id: 'default',
        updatedAt: now,
      }
    : { ...DEFAULT_PREFERENCES, updatedAt: now };

  const meta: AppMeta[] = Array.isArray(d.meta)
    ? (d.meta.filter((m) => isObject(m) && typeof m.key === 'string') as AppMeta[])
    : [{ key: 'initialized', value: true, updatedAt: now }];

  const weeklySpending: WeeklySpendingRecord[] = computeWeeklySpendingRecords(transactions);

  const snapshot: DatabaseSnapshot = {
    transactions,
    categories,
    monthlyBudgets,
    weeklySpending,
    goals,
    savingsGoals,
    notifications,
    preferences,
    meta,
  };

  const backup: BackupFile = {
    appName: 'Impr0vo',
    schemaVersion: parsed.schemaVersion as number,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : now,
    recordCounts: {
      transactions: transactions.length,
      categories: categories.length,
      monthlyBudgets: monthlyBudgets.length,
      weeklySpending: weeklySpending.length,
      goals: goals.length,
      savingsGoals: savingsGoals.length,
      notifications: notifications.length,
    },
    data: snapshot,
    uiPreferences: isObject(parsed.uiPreferences)
      ? (parsed.uiPreferences as Partial<UIPreferences>)
      : undefined,
  };

  return { ok: true, errors: [], warnings, backup };
}
