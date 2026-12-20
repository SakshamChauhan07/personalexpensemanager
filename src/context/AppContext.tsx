import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppNotification,
  BackupFile,
  Category,
  DatabaseSnapshot,
  GoalHistoryEntry,
  MonthlyBudget,
  NavSection,
  PersonalGoal,
  SavingsContribution,
  SavingsGoal,
  ToastMessage,
  Transaction,
  UIPreferences,
  UIThemeVariant,
  UndoItem,
  UserPreferences,
  WeeklySpendingRecord,
} from '../types';
import {
  addRecord,
  deleteRecord,
  getStorageHealth,
  loadOrInitializeDatabase,
  putManyRecords,
  putRecord,
  restoreDatabaseSnapshot,
  StorageHealth,
  syncWeeklySpendingStore,
} from '../storage/db';
import { DEFAULT_PREFERENCES } from '../storage/seed';
import { buildBackupFile, downloadJSONBackup } from '../storage/backup';
import {
  loadUIPreferences,
  saveSidebarState,
  saveUIPrefsExtra,
  saveUITheme,
} from '../storage/uiPrefs';
import { currentMonthKey, formatCurrency, generateId, todayISO } from '../utils/format';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  detail?: string;
}

interface AppContextValue {
  ready: boolean;
  storageHealth: StorageHealth;
  storageError: string | null;
  dismissStorageError: () => void;

  // Navigation & UI preferences (LocalStorage)
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  uiPrefs: UIPreferences;
  toggleSidebar: () => void;
  setThemeVariant: (theme: UIThemeVariant) => void;
  dismissLocalNotice: () => void;

  // Data (IndexedDB)
  transactions: Transaction[];
  categories: Category[];
  monthlyBudgets: MonthlyBudget[];
  weeklySpending: WeeklySpendingRecord[];
  goals: PersonalGoal[];
  savingsGoals: SavingsGoal[];
  notifications: AppNotification[];
  preferences: UserPreferences;
  unreadCount: number;

  // Category helper
  categoryMap: Map<string, Category>;
  formatMoney: (amount: number, signed?: boolean) => string;

  // CRUD: Transactions
  addTransaction: (input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTransaction: (tx: Transaction) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;

  // CRUD: Categories
  addCategory: (input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateCategory: (cat: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  // CRUD: Monthly Budgets
  upsertBudget: (month: string, categoryId: string, limit: number, notes?: string) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  copyBudgetsFromMonth: (sourceMonth: string, targetMonth: string) => Promise<number>;

  // CRUD: Personal Goals
  addGoal: (input: Omit<PersonalGoal, 'id' | 'status' | 'history' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateGoal: (goal: PersonalGoal, historyNote?: string) => Promise<void>;
  logGoalProgress: (id: string, deltaOrValue: number, mode: 'add' | 'set', note?: string) => Promise<void>;
  markGoalStatus: (id: string, status: PersonalGoal['status'], note?: string) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;

  // CRUD: Savings Goals
  addSavingsGoal: (
    input: Omit<SavingsGoal, 'id' | 'status' | 'contributions' | 'createdAt' | 'updatedAt'>,
    initialNote?: string
  ) => Promise<void>;
  updateSavingsGoal: (goal: SavingsGoal) => Promise<void>;
  addSavingsContribution: (goalId: string, amount: number, date: string, note?: string) => Promise<void>;
  deleteSavingsContribution: (goalId: string, contributionId: string) => Promise<void>;
  markSavingsGoalStatus: (id: string, status: SavingsGoal['status']) => Promise<void>;
  deleteSavingsGoal: (id: string) => Promise<void>;

  // Notifications
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;

  // Preferences
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;

  // Backup & Restore
  exportBackup: () => Promise<void>;
  importBackup: (backup: BackupFile, mode: 'merge' | 'replace') => Promise<void>;
  refreshStorageHealth: () => Promise<void>;

  // Confirm Dialog & Toasts/Undo
  confirmState: (ConfirmOptions & { resolve: (confirmed: boolean) => void }) | null;
  requestConfirm: (options: ConfirmOptions) => Promise<boolean>;
  closeConfirm: (result: boolean) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  triggerUndo: (undoId: string) => Promise<void>;
  notify: (message: string, tone?: ToastMessage['tone']) => void;

  // Quick Transaction Modal trigger
  quickTxOpen: boolean;
  quickTxDefaultType: 'income' | 'expense';
  editingTransaction: Transaction | null;
  openAddTransactionModal: (defaultType?: 'income' | 'expense') => void;
  openEditTransactionModal: (tx: Transaction) => void;
  closeTransactionModal: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [storageHealth, setStorageHealth] = useState<StorageHealth>({ available: true });
  const [storageError, setStorageError] = useState<string | null>(null);

  const [uiPrefs, setUiPrefs] = useState<UIPreferences>(() => loadUIPreferences());
  const [activeSection, setActiveSectionState] = useState<NavSection>(() => loadUIPreferences().lastSection);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [monthlyBudgets, setMonthlyBudgets] = useState<MonthlyBudget[]>([]);
  const [weeklySpending, setWeeklySpending] = useState<WeeklySpendingRecord[]>([]);
  const [goals, setGoals] = useState<PersonalGoal[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [meta, setMeta] = useState<DatabaseSnapshot['meta']>([]);

  const [confirmState, setConfirmState] = useState<
    (ConfirmOptions & { resolve: (confirmed: boolean) => void }) | null
  >(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const undoMapRef = useRef<Map<string, UndoItem>>(new Map());

  const [quickTxOpen, setQuickTxOpen] = useState(false);
  const [quickTxDefaultType, setQuickTxDefaultType] = useState<'income' | 'expense'>('expense');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  // Sync theme attribute on document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', uiPrefs.themeVariant);
  }, [uiPrefs.themeVariant]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'neutral', undoItem?: UndoItem) => {
      const id = generateId();
      if (undoItem) {
        undoMapRef.current.set(undoItem.id, undoItem);
      }
      setToasts((prev) => [...prev.slice(-3), { id, message, tone, undoId: undoItem?.id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, undoItem ? 7000 : 4200);
    },
    []
  );

  const notify = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'neutral') => {
      pushToast(message, tone);
    },
    [pushToast]
  );

  const handleStorageFailure = useCallback(
    (err: unknown, contextLabel: string) => {
      const raw = err instanceof Error ? err.message : 'Browser storage error.';
      const msg = `${contextLabel}: ${raw} Your existing saved data was not altered.`;
      setStorageError(msg);
      pushToast(msg, 'danger');
    },
    [pushToast]
  );

  const triggerUndo = useCallback(
    async (undoId: string) => {
      const item = undoMapRef.current.get(undoId);
      if (!item) return;
      undoMapRef.current.delete(undoId);
      setToasts((prev) => prev.filter((t) => t.undoId !== undoId));
      try {
        await item.restore();
        pushToast(`Restored: ${item.label}`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not undo');
      }
    },
    [handleStorageFailure, pushToast]
  );

  const requestConfirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ ...options, resolve });
    });
  }, []);

  const closeConfirm = useCallback(
    (result: boolean) => {
      setConfirmState((current) => {
        if (current) current.resolve(result);
        return null;
      });
    },
    []
  );

  const setActiveSection = useCallback((section: NavSection) => {
    setActiveSectionState(section);
    setUiPrefs((prev) => {
      const next = { ...prev, lastSection: section };
      saveUIPrefsExtra({
        lastSection: next.lastSection,
        dismissedLocalNotice: next.dismissedLocalNotice,
      });
      return next;
    });
  }, []);

  const toggleSidebar = useCallback(() => {
    setUiPrefs((prev) => {
      const next = { ...prev, sidebarCollapsed: !prev.sidebarCollapsed };
      saveSidebarState(next.sidebarCollapsed);
      return next;
    });
  }, []);

  const setThemeVariant = useCallback((theme: UIThemeVariant) => {
    saveUITheme(theme);
    setUiPrefs((prev) => ({ ...prev, themeVariant: theme }));
  }, []);

  const dismissLocalNotice = useCallback(() => {
    setUiPrefs((prev) => {
      const next = { ...prev, dismissedLocalNotice: true };
      saveUIPrefsExtra({
        lastSection: next.lastSection,
        dismissedLocalNotice: true,
      });
      return next;
    });
  }, []);

  const refreshStorageHealth = useCallback(async () => {
    const health = await getStorageHealth();
    setStorageHealth(health);
    if (!health.available && health.error) {
      setStorageError(health.error);
    }
  }, []);

  const emitNotification = useCallback(
    async (
      title: string,
      message: string,
      type: AppNotification['type'],
      relatedId?: string,
      relatedSection?: NavSection
    ) => {
      const item: AppNotification = {
        id: generateId(),
        title,
        message,
        type,
        read: false,
        relatedId,
        relatedSection,
        createdAt: new Date().toISOString(),
      };
      try {
        await addRecord('notifications', item);
        setNotifications((prev) => [item, ...prev]);
      } catch {
        // Non-fatal
      }
    },
    []
  );

  // Check expired active goals & savings goals on load; mark failed & keep forever in DB
  const reconcileExpiredGoals = useCallback(
    async (loadedGoals: PersonalGoal[], loadedSavings: SavingsGoal[]) => {
      const today = todayISO();
      const now = new Date().toISOString();
      const updatedGoals: PersonalGoal[] = [];
      const updatedSavings: SavingsGoal[] = [];
      const newNotifs: AppNotification[] = [];

      const nextGoals = loadedGoals.map((g) => {
        if (g.status === 'active' && g.deadline.slice(0, 10) < today) {
          const entry: GoalHistoryEntry = {
            id: generateId(),
            timestamp: now,
            event: 'failed',
            note: `Deadline (${g.deadline.slice(0, 10)}) passed at ${g.currentValue} / ${g.targetValue} ${g.unit}. Preserved in history.`,
            value: g.currentValue,
          };
          const failed: PersonalGoal = {
            ...g,
            status: 'failed',
            failedAt: now,
            history: [...(g.history ?? []), entry],
            updatedAt: now,
          };
          updatedGoals.push(failed);
          newNotifs.push({
            id: generateId(),
            title: 'Goal deadline passed',
            message: `"${g.title}" moved to Failed Goals history. It remains permanently saved for reflection.`,
            type: 'goal_failed',
            read: false,
            relatedId: g.id,
            relatedSection: 'goals',
            createdAt: now,
          });
          return failed;
        }
        return g;
      });

      const nextSavings = loadedSavings.map((s) => {
        if (s.status === 'active' && s.deadline.slice(0, 10) < today) {
          const failed: SavingsGoal = {
            ...s,
            status: 'failed',
            failedAt: now,
            updatedAt: now,
          };
          updatedSavings.push(failed);
          newNotifs.push({
            id: generateId(),
            title: 'Savings goal deadline passed',
            message: `"${s.title}" did not reach its target by ${s.deadline.slice(0, 10)} and is kept in your history.`,
            type: 'goal_failed',
            read: false,
            relatedId: s.id,
            relatedSection: 'goals',
            createdAt: now,
          });
          return failed;
        }
        return s;
      });

      if (updatedGoals.length > 0) await putManyRecords('goals', updatedGoals);
      if (updatedSavings.length > 0) await putManyRecords('savingsGoals', updatedSavings);
      if (newNotifs.length > 0) await putManyRecords('notifications', newNotifs);

      return { nextGoals, nextSavings, newNotifs };
    },
    []
  );

  // Initial load from IndexedDB
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const health = await getStorageHealth();
        if (!active) return;
        setStorageHealth(health);
        if (!health.available) {
          setStorageError(
            health.error ?? 'Browser storage is unavailable. Changes cannot be saved persistently.'
          );
          setReady(true);
          return;
        }

        const snap = await loadOrInitializeDatabase();
        if (!active) return;

        const { nextGoals, nextSavings, newNotifs } = await reconcileExpiredGoals(
          snap.goals,
          snap.savingsGoals
        );

        setTransactions(snap.transactions);
        setCategories(snap.categories);
        setMonthlyBudgets(snap.monthlyBudgets);
        setWeeklySpending(snap.weeklySpending);
        setGoals(nextGoals);
        setSavingsGoals(nextSavings);
        setNotifications(
          [...newNotifs, ...snap.notifications].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt)
          )
        );
        setPreferences(snap.preferences);
        setMeta(snap.meta);
      } catch (err) {
        if (!active) return;
        handleStorageFailure(err, 'Failed to initialize local database');
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [handleStorageFailure, reconcileExpiredGoals]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const formatMoney = useCallback(
    (amount: number, signed = false) =>
      formatCurrency(amount, preferences.currencySymbol, preferences.showDecimals, signed),
    [preferences.currencySymbol, preferences.showDecimals]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Helper to refresh weeklySpending store whenever transactions change
  const resyncWeekly = useCallback(async (nextTx: Transaction[]) => {
    const weekly = await syncWeeklySpendingStore(nextTx);
    setWeeklySpending(weekly);
  }, []);

  // Budget threshold check after adding/editing an expense
  const checkBudgetWarning = useCallback(
    async (tx: Transaction, allTx: Transaction[]) => {
      if (tx.type !== 'expense') return;
      const month = tx.date.slice(0, 7);
      const budget = monthlyBudgets.find(
        (b) => b.month === month && b.categoryId === tx.categoryId
      );
      if (!budget || budget.limit <= 0) return;

      const spent = allTx
        .filter((t) => t.type === 'expense' && t.categoryId === tx.categoryId && t.date.startsWith(month))
        .reduce((sum, t) => sum + t.amount, 0);

      const pct = (spent / budget.limit) * 100;
      const catName = categoryMap.get(tx.categoryId)?.name ?? 'Category';

      if (pct >= 100) {
        const tag = `${month}_${tx.categoryId}_over`;
        if (!notifications.some((n) => n.relatedId === tag)) {
          await emitNotification(
            `${catName} budget exceeded`,
            `You have spent ${formatMoney(spent)} of your ${formatMoney(budget.limit)} budget for ${month}.`,
            'budget',
            tag,
            'budgets'
          );
        }
      } else if (pct >= 85 && month === currentMonthKey()) {
        const tag = `${month}_${tx.categoryId}_near`;
        if (!notifications.some((n) => n.relatedId === tag)) {
          await emitNotification(
            `${catName} nearing budget limit`,
            `You have used ${Math.round(pct)}% (${formatMoney(spent)} / ${formatMoney(budget.limit)}) this month.`,
            'budget',
            tag,
            'budgets'
          );
        }
      }
    },
    [categoryMap, emitNotification, formatMoney, monthlyBudgets, notifications]
  );

  // ---------------- Transactions CRUD ----------------
  const addTransaction = useCallback(
    async (input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: Transaction = {
        ...input,
        id: generateId(),
        createdAt: now,
        updatedAt: now,
      };
      try {
        await addRecord('transactions', record);
        const next = [record, ...transactions];
        setTransactions(next);
        await resyncWeekly(next);
        await checkBudgetWarning(record, next);
        pushToast(`Saved "${record.title}"`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not save transaction');
        throw err;
      }
    },
    [checkBudgetWarning, handleStorageFailure, pushToast, resyncWeekly, transactions]
  );

  const updateTransaction = useCallback(
    async (tx: Transaction) => {
      const updated: Transaction = { ...tx, updatedAt: new Date().toISOString() };
      try {
        await putRecord('transactions', updated);
        const next = transactions.map((t) => (t.id === updated.id ? updated : t));
        setTransactions(next);
        await resyncWeekly(next);
        await checkBudgetWarning(updated, next);
        pushToast(`Updated "${updated.title}"`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not update transaction');
        throw err;
      }
    },
    [checkBudgetWarning, handleStorageFailure, pushToast, resyncWeekly, transactions]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      const existing = transactions.find((t) => t.id === id);
      if (!existing) return;
      try {
        await deleteRecord('transactions', id);
        const next = transactions.filter((t) => t.id !== id);
        setTransactions(next);
        await resyncWeekly(next);
        pushToast(`Deleted "${existing.title}"`, 'neutral', {
          id: generateId(),
          label: existing.title,
          restore: async () => {
            await addRecord('transactions', existing);
            setTransactions((prev) => {
              const restored = [existing, ...prev];
              void resyncWeekly(restored);
              return restored;
            });
          },
        });
      } catch (err) {
        handleStorageFailure(err, 'Could not delete transaction');
      }
    },
    [handleStorageFailure, pushToast, resyncWeekly, transactions]
  );

  // ---------------- Categories CRUD ----------------
  const addCategory = useCallback(
    async (input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: Category = {
        ...input,
        id: generateId(),
        createdAt: now,
        updatedAt: now,
      };
      try {
        await addRecord('categories', record);
        setCategories((prev) => [...prev, record]);
        pushToast(`Category "${record.name}" added`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not add category');
        throw err;
      }
    },
    [handleStorageFailure, pushToast]
  );

  const updateCategory = useCallback(
    async (cat: Category) => {
      const updated: Category = { ...cat, updatedAt: new Date().toISOString() };
      try {
        await putRecord('categories', updated);
        setCategories((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        pushToast(`Category "${updated.name}" updated`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not update category');
        throw err;
      }
    },
    [handleStorageFailure, pushToast]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      const existing = categories.find((c) => c.id === id);
      if (!existing) return;
      try {
        await deleteRecord('categories', id);
        setCategories((prev) => prev.filter((c) => c.id !== id));
        pushToast(`Deleted category "${existing.name}"`, 'neutral', {
          id: generateId(),
          label: existing.name,
          restore: async () => {
            await addRecord('categories', existing);
            setCategories((prev) => [...prev, existing]);
          },
        });
      } catch (err) {
        handleStorageFailure(err, 'Could not delete category');
      }
    },
    [categories, handleStorageFailure, pushToast]
  );

  // ---------------- Monthly Budgets CRUD ----------------
  const upsertBudget = useCallback(
    async (month: string, categoryId: string, limit: number, notes?: string) => {
      const id = `${month}_${categoryId}`;
      const existing = monthlyBudgets.find((b) => b.id === id);
      const now = new Date().toISOString();
      const record: MonthlyBudget = {
        id,
        month,
        categoryId,
        limit,
        notes,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      try {
        await putRecord('monthlyBudgets', record);
        setMonthlyBudgets((prev) => {
          const idx = prev.findIndex((b) => b.id === id);
          if (idx >= 0) {
            return prev.map((b) => (b.id === id ? record : b));
          }
          return [...prev, record];
        });
        pushToast(existing ? 'Budget limit updated' : 'Budget limit saved', 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not save budget');
        throw err;
      }
    },
    [handleStorageFailure, monthlyBudgets, pushToast]
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      const existing = monthlyBudgets.find((b) => b.id === id);
      if (!existing) return;
      try {
        await deleteRecord('monthlyBudgets', id);
        setMonthlyBudgets((prev) => prev.filter((b) => b.id !== id));
        const catName = categoryMap.get(existing.categoryId)?.name ?? 'Budget';
        pushToast(`Removed ${catName} budget`, 'neutral', {
          id: generateId(),
          label: `${catName} budget`,
          restore: async () => {
            await addRecord('monthlyBudgets', existing);
            setMonthlyBudgets((prev) => [...prev, existing]);
          },
        });
      } catch (err) {
        handleStorageFailure(err, 'Could not delete budget');
      }
    },
    [categoryMap, handleStorageFailure, monthlyBudgets, pushToast]
  );

  const copyBudgetsFromMonth = useCallback(
    async (sourceMonth: string, targetMonth: string): Promise<number> => {
      const sourceItems = monthlyBudgets.filter((b) => b.month === sourceMonth);
      if (sourceItems.length === 0) return 0;
      const now = new Date().toISOString();
      const existingTargetIds = new Set(
        monthlyBudgets.filter((b) => b.month === targetMonth).map((b) => b.id)
      );
      const toAdd: MonthlyBudget[] = sourceItems
        .filter((s) => !existingTargetIds.has(`${targetMonth}_${s.categoryId}`))
        .map((s) => ({
          id: `${targetMonth}_${s.categoryId}`,
          month: targetMonth,
          categoryId: s.categoryId,
          limit: s.limit,
          notes: s.notes,
          createdAt: now,
          updatedAt: now,
        }));
      if (toAdd.length === 0) return 0;
      try {
        await putManyRecords('monthlyBudgets', toAdd);
        setMonthlyBudgets((prev) => [...prev, ...toAdd]);
        pushToast(`Copied ${toAdd.length} budget(s) to ${targetMonth}`, 'success');
        return toAdd.length;
      } catch (err) {
        handleStorageFailure(err, 'Could not copy budgets');
        return 0;
      }
    },
    [handleStorageFailure, monthlyBudgets, pushToast]
  );

  // ---------------- Personal Goals CRUD ----------------
  const addGoal = useCallback(
    async (input: Omit<PersonalGoal, 'id' | 'status' | 'history' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const completed = input.currentValue >= input.targetValue && input.targetValue > 0;
      const expired = !completed && input.deadline.slice(0, 10) < todayISO();
      const status: PersonalGoal['status'] = completed ? 'completed' : expired ? 'failed' : 'active';
      const record: PersonalGoal = {
        ...input,
        id: generateId(),
        status,
        completedAt: completed ? now : undefined,
        failedAt: expired ? now : undefined,
        history: [
          {
            id: generateId(),
            timestamp: now,
            event: 'created',
            note: `Created goal with target ${input.targetValue} ${input.unit}.`,
            value: input.currentValue,
          },
          ...(completed
            ? [
                {
                  id: generateId(),
                  timestamp: now,
                  event: 'completed' as const,
                  note: 'Target already reached upon creation.',
                  value: input.currentValue,
                },
              ]
            : []),
        ],
        createdAt: now,
        updatedAt: now,
      };
      try {
        await addRecord('goals', record);
        setGoals((prev) => [record, ...prev]);
        pushToast(`Goal "${record.title}" created`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not save goal');
        throw err;
      }
    },
    [handleStorageFailure, pushToast]
  );

  const updateGoal = useCallback(
    async (goal: PersonalGoal, historyNote?: string) => {
      const now = new Date().toISOString();
      const history = [...(goal.history ?? [])];
      if (historyNote) {
        history.push({ id: generateId(), timestamp: now, event: 'updated', note: historyNote, value: goal.currentValue });
      }
      const updated: PersonalGoal = { ...goal, history, updatedAt: now };
      try {
        await putRecord('goals', updated);
        setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
        pushToast(`Updated "${updated.title}"`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not update goal');
        throw err;
      }
    },
    [handleStorageFailure, pushToast]
  );

  const logGoalProgress = useCallback(
    async (id: string, deltaOrValue: number, mode: 'add' | 'set', note?: string) => {
      const goal = goals.find((g) => g.id === id);
      if (!goal) return;
      const now = new Date().toISOString();
      const nextVal = Math.max(0, mode === 'add' ? goal.currentValue + deltaOrValue : deltaOrValue);
      const justCompleted = goal.status !== 'completed' && nextVal >= goal.targetValue && goal.targetValue > 0;
      const history: GoalHistoryEntry[] = [
        ...(goal.history ?? []),
        {
          id: generateId(),
          timestamp: now,
          event: justCompleted ? 'completed' : 'progress',
          note:
            note?.trim() ||
            (justCompleted
              ? `Reached target ${goal.targetValue} ${goal.unit}!`
              : `Progress updated to ${nextVal} / ${goal.targetValue} ${goal.unit}.`),
          value: nextVal,
        },
      ];
      const updated: PersonalGoal = {
        ...goal,
        currentValue: nextVal,
        status: justCompleted ? 'completed' : goal.status,
        completedAt: justCompleted ? now : goal.completedAt,
        history,
        updatedAt: now,
      };
      try {
        await putRecord('goals', updated);
        setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
        if (justCompleted) {
          pushToast(`Goal completed: "${goal.title}"`, 'success');
          await emitNotification(
            'Goal completed',
            `"${goal.title}" reached ${goal.targetValue} ${goal.unit} and is saved in Goal History.`,
            'goal_completed',
            goal.id,
            'goals'
          );
        } else {
          pushToast(`Progress saved (${nextVal} ${goal.unit})`, 'success');
        }
      } catch (err) {
        handleStorageFailure(err, 'Could not update goal progress');
      }
    },
    [emitNotification, goals, handleStorageFailure, pushToast]
  );

  const markGoalStatus = useCallback(
    async (id: string, status: PersonalGoal['status'], note?: string) => {
      const goal = goals.find((g) => g.id === id);
      if (!goal) return;
      const now = new Date().toISOString();
      const event: GoalHistoryEntry['event'] =
        status === 'completed' ? 'completed' : status === 'failed' ? 'failed' : 'reopened';
      const updated: PersonalGoal = {
        ...goal,
        status,
        currentValue: status === 'completed' ? Math.max(goal.currentValue, goal.targetValue) : goal.currentValue,
        completedAt: status === 'completed' ? now : goal.completedAt,
        failedAt: status === 'failed' ? now : goal.failedAt,
        history: [
          ...(goal.history ?? []),
          {
            id: generateId(),
            timestamp: now,
            event,
            note:
              note ||
              (status === 'completed'
                ? 'Marked as completed.'
                : status === 'failed'
                  ? 'Marked as failed and preserved in history.'
                  : 'Reopened to active goals.'),
            value: goal.currentValue,
          },
        ],
        updatedAt: now,
      };
      try {
        await putRecord('goals', updated);
        setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
        pushToast(
          status === 'completed'
            ? `Completed "${goal.title}"`
            : status === 'failed'
              ? `Moved "${goal.title}" to Failed History`
              : `Reopened "${goal.title}"`,
          status === 'completed' ? 'success' : 'neutral'
        );
      } catch (err) {
        handleStorageFailure(err, 'Could not update goal status');
      }
    },
    [goals, handleStorageFailure, pushToast]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      const existing = goals.find((g) => g.id === id);
      if (!existing) return;
      try {
        await deleteRecord('goals', id);
        setGoals((prev) => prev.filter((g) => g.id !== id));
        pushToast(`Deleted goal "${existing.title}"`, 'neutral', {
          id: generateId(),
          label: existing.title,
          restore: async () => {
            await addRecord('goals', existing);
            setGoals((prev) => [existing, ...prev]);
          },
        });
      } catch (err) {
        handleStorageFailure(err, 'Could not delete goal');
      }
    },
    [goals, handleStorageFailure, pushToast]
  );

  // ---------------- Savings Goals CRUD ----------------
  const addSavingsGoal = useCallback(
    async (
      input: Omit<SavingsGoal, 'id' | 'status' | 'contributions' | 'createdAt' | 'updatedAt'>,
      initialNote?: string
    ) => {
      const now = new Date().toISOString();
      const contributions: SavingsContribution[] =
        input.currentAmount > 0
          ? [
              {
                id: generateId(),
                amount: input.currentAmount,
                date: todayISO(),
                note: initialNote || 'Starting balance',
                createdAt: now,
              },
            ]
          : [];
      const completed = input.currentAmount >= input.targetAmount && input.targetAmount > 0;
      const expired = !completed && input.deadline.slice(0, 10) < todayISO();
      const record: SavingsGoal = {
        ...input,
        id: generateId(),
        status: completed ? 'completed' : expired ? 'failed' : 'active',
        completedAt: completed ? now : undefined,
        failedAt: expired ? now : undefined,
        contributions,
        createdAt: now,
        updatedAt: now,
      };
      try {
        await addRecord('savingsGoals', record);
        setSavingsGoals((prev) => [record, ...prev]);
        pushToast(`Savings goal "${record.title}" created`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not save savings goal');
        throw err;
      }
    },
    [handleStorageFailure, pushToast]
  );

  const updateSavingsGoal = useCallback(
    async (goal: SavingsGoal) => {
      const updated: SavingsGoal = { ...goal, updatedAt: new Date().toISOString() };
      try {
        await putRecord('savingsGoals', updated);
        setSavingsGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
        pushToast(`Updated "${updated.title}"`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not update savings goal');
        throw err;
      }
    },
    [handleStorageFailure, pushToast]
  );

  const addSavingsContribution = useCallback(
    async (goalId: string, amount: number, date: string, note?: string) => {
      const goal = savingsGoals.find((g) => g.id === goalId);
      if (!goal || amount <= 0) return;
      const now = new Date().toISOString();
      const contrib: SavingsContribution = {
        id: generateId(),
        amount,
        date,
        note,
        createdAt: now,
      };
      const nextAmount = goal.currentAmount + amount;
      const justCompleted = goal.status !== 'completed' && nextAmount >= goal.targetAmount;
      const updated: SavingsGoal = {
        ...goal,
        currentAmount: nextAmount,
        contributions: [contrib, ...(goal.contributions ?? [])],
        status: justCompleted ? 'completed' : goal.status,
        completedAt: justCompleted ? now : goal.completedAt,
        updatedAt: now,
      };
      try {
        await putRecord('savingsGoals', updated);
        setSavingsGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
        if (justCompleted) {
          pushToast(`Savings target reached: "${goal.title}"!`, 'success');
          await emitNotification(
            'Savings goal achieved',
            `You reached ${formatMoney(goal.targetAmount)} for "${goal.title}".`,
            'savings',
            goal.id,
            'goals'
          );
        } else {
          pushToast(`Added ${formatMoney(amount)} to "${goal.title}"`, 'success');
        }
      } catch (err) {
        handleStorageFailure(err, 'Could not record contribution');
      }
    },
    [emitNotification, formatMoney, handleStorageFailure, pushToast, savingsGoals]
  );

  const deleteSavingsContribution = useCallback(
    async (goalId: string, contributionId: string) => {
      const goal = savingsGoals.find((g) => g.id === goalId);
      if (!goal) return;
      const contrib = goal.contributions.find((c) => c.id === contributionId);
      if (!contrib) return;
      const now = new Date().toISOString();
      const nextAmount = Math.max(0, goal.currentAmount - contrib.amount);
      const updated: SavingsGoal = {
        ...goal,
        currentAmount: nextAmount,
        contributions: goal.contributions.filter((c) => c.id !== contributionId),
        status: goal.status === 'completed' && nextAmount < goal.targetAmount ? 'active' : goal.status,
        updatedAt: now,
      };
      try {
        await putRecord('savingsGoals', updated);
        setSavingsGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
        pushToast(`Removed ${formatMoney(contrib.amount)} contribution`, 'neutral', {
          id: generateId(),
          label: 'Savings contribution',
          restore: async () => {
            await putRecord('savingsGoals', goal);
            setSavingsGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
          },
        });
      } catch (err) {
        handleStorageFailure(err, 'Could not remove contribution');
      }
    },
    [formatMoney, handleStorageFailure, pushToast, savingsGoals]
  );

  const markSavingsGoalStatus = useCallback(
    async (id: string, status: SavingsGoal['status']) => {
      const goal = savingsGoals.find((g) => g.id === id);
      if (!goal) return;
      const now = new Date().toISOString();
      const updated: SavingsGoal = {
        ...goal,
        status,
        completedAt: status === 'completed' ? now : goal.completedAt,
        failedAt: status === 'failed' ? now : goal.failedAt,
        updatedAt: now,
      };
      try {
        await putRecord('savingsGoals', updated);
        setSavingsGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
        pushToast(`Updated "${goal.title}" status`, 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not update savings goal');
      }
    },
    [handleStorageFailure, pushToast, savingsGoals]
  );

  const deleteSavingsGoal = useCallback(
    async (id: string) => {
      const existing = savingsGoals.find((g) => g.id === id);
      if (!existing) return;
      try {
        await deleteRecord('savingsGoals', id);
        setSavingsGoals((prev) => prev.filter((g) => g.id !== id));
        pushToast(`Deleted savings goal "${existing.title}"`, 'neutral', {
          id: generateId(),
          label: existing.title,
          restore: async () => {
            await addRecord('savingsGoals', existing);
            setSavingsGoals((prev) => [existing, ...prev]);
          },
        });
      } catch (err) {
        handleStorageFailure(err, 'Could not delete savings goal');
      }
    },
    [handleStorageFailure, pushToast, savingsGoals]
  );

  // ---------------- Notifications CRUD ----------------
  const markNotificationRead = useCallback(
    async (id: string) => {
      const target = notifications.find((n) => n.id === id);
      if (!target || target.read) return;
      const updated: AppNotification = { ...target, read: true };
      try {
        await putRecord('notifications', updated);
        setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
      } catch (err) {
        handleStorageFailure(err, 'Could not update notification');
      }
    },
    [handleStorageFailure, notifications]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    const updated = unread.map((n) => ({ ...n, read: true }));
    try {
      await putManyRecords('notifications', updated);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      pushToast('All notifications marked read', 'success');
    } catch (err) {
      handleStorageFailure(err, 'Could not update notifications');
    }
  }, [handleStorageFailure, notifications, pushToast]);

  const deleteNotification = useCallback(
    async (id: string) => {
      const existing = notifications.find((n) => n.id === id);
      if (!existing) return;
      try {
        await deleteRecord('notifications', id);
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        pushToast('Notification deleted', 'neutral', {
          id: generateId(),
          label: existing.title,
          restore: async () => {
            await addRecord('notifications', existing);
            setNotifications((prev) =>
              [existing, ...prev].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
        });
      } catch (err) {
        handleStorageFailure(err, 'Could not delete notification');
      }
    },
    [handleStorageFailure, notifications, pushToast]
  );

  // ---------------- Preferences ----------------
  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const updated: UserPreferences = {
        ...preferences,
        ...patch,
        id: 'default',
        updatedAt: new Date().toISOString(),
      };
      try {
        await putRecord('preferences', updated);
        setPreferences(updated);
        pushToast('Preferences saved', 'success');
      } catch (err) {
        handleStorageFailure(err, 'Could not save preferences');
        throw err;
      }
    },
    [handleStorageFailure, preferences, pushToast]
  );

  // ---------------- Backup & Restore ----------------
  const exportBackup = useCallback(async () => {
    try {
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
      const backup = buildBackupFile(snapshot, uiPrefs);
      downloadJSONBackup(backup);
      const updatedPrefs: UserPreferences = {
        ...preferences,
        lastBackupAt: backup.exportedAt,
        updatedAt: backup.exportedAt,
      };
      await putRecord('preferences', updatedPrefs);
      setPreferences(updatedPrefs);
      pushToast('Backup JSON downloaded', 'success');
    } catch (err) {
      handleStorageFailure(err, 'Could not export backup');
    }
  }, [
    categories,
    goals,
    handleStorageFailure,
    meta,
    monthlyBudgets,
    notifications,
    preferences,
    pushToast,
    savingsGoals,
    transactions,
    uiPrefs,
    weeklySpending,
  ]);

  const importBackup = useCallback(
    async (backup: BackupFile, mode: 'merge' | 'replace') => {
      try {
        const fresh = await restoreDatabaseSnapshot(backup.data, mode);
        setTransactions(fresh.transactions);
        setCategories(fresh.categories);
        setMonthlyBudgets(fresh.monthlyBudgets);
        setWeeklySpending(fresh.weeklySpending);
        setGoals(fresh.goals);
        setSavingsGoals(fresh.savingsGoals);
        setNotifications(
          [...fresh.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
        setPreferences(fresh.preferences);
        setMeta(fresh.meta);

        if (mode === 'replace' && backup.uiPreferences?.themeVariant) {
          setThemeVariant(backup.uiPreferences.themeVariant);
        }

        await refreshStorageHealth();
        pushToast(
          mode === 'merge'
            ? 'Backup merged safely — existing records preserved'
            : 'Backup restored successfully',
          'success'
        );
      } catch (err) {
        handleStorageFailure(err, 'Could not import backup');
        throw err;
      }
    },
    [handleStorageFailure, pushToast, refreshStorageHealth, setThemeVariant]
  );

  // Quick Transaction Modal helpers
  const openAddTransactionModal = useCallback((defaultType: 'income' | 'expense' = 'expense') => {
    setEditingTransaction(null);
    setQuickTxDefaultType(defaultType);
    setQuickTxOpen(true);
  }, []);

  const openEditTransactionModal = useCallback((tx: Transaction) => {
    setEditingTransaction(tx);
    setQuickTxDefaultType(tx.type);
    setQuickTxOpen(true);
  }, []);

  const closeTransactionModal = useCallback(() => {
    setQuickTxOpen(false);
    setEditingTransaction(null);
  }, []);

  const value: AppContextValue = {
    ready,
    storageHealth,
    storageError,
    dismissStorageError: () => setStorageError(null),
    activeSection,
    setActiveSection,
    uiPrefs,
    toggleSidebar,
    setThemeVariant,
    dismissLocalNotice,
    transactions,
    categories,
    monthlyBudgets,
    weeklySpending,
    goals,
    savingsGoals,
    notifications,
    preferences,
    unreadCount,
    categoryMap,
    formatMoney,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
    updateCategory,
    deleteCategory,
    upsertBudget,
    deleteBudget,
    copyBudgetsFromMonth,
    addGoal,
    updateGoal,
    logGoalProgress,
    markGoalStatus,
    deleteGoal,
    addSavingsGoal,
    updateSavingsGoal,
    addSavingsContribution,
    deleteSavingsContribution,
    markSavingsGoalStatus,
    deleteSavingsGoal,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    updatePreferences,
    exportBackup,
    importBackup,
    refreshStorageHealth,
    confirmState,
    requestConfirm,
    closeConfirm,
    toasts,
    dismissToast,
    triggerUndo,
    notify,
    quickTxOpen,
    quickTxDefaultType,
    editingTransaction,
    openAddTransactionModal,
    openEditTransactionModal,
    closeTransactionModal,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
