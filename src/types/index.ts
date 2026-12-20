export type TransactionType = 'income' | 'expense';

export type PaymentMethod =
  | 'Card'
  | 'Bank Transfer'
  | 'UPI / Instant'
  | 'Cash'
  | 'Wallet'
  | 'Other';

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  description?: string;
  defaultBudget?: number;
  isSystem?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  title: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  notes?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyBudget {
  id: string;
  month: string; // YYYY-MM
  categoryId: string;
  limit: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklySpendingRecord {
  id: string; // weekStart e.g. 2026-12-14
  weekStart: string; // YYYY-MM-DD (Monday)
  weekEnd: string; // YYYY-MM-DD (Sunday)
  label: string;
  totalSpent: number;
  totalIncome: number;
  transactionCount: number;
  byCategory: Record<string, number>;
  updatedAt: string;
}

export type GoalStatus = 'active' | 'completed' | 'failed';
export type GoalKind = 'personal' | 'habit' | 'milestone';

export interface GoalHistoryEntry {
  id: string;
  timestamp: string;
  event: 'created' | 'updated' | 'progress' | 'completed' | 'failed' | 'reopened';
  note: string;
  value?: number;
}

export interface PersonalGoal {
  id: string;
  title: string;
  description?: string;
  kind: GoalKind;
  category: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  startDate: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
  priority: 'low' | 'medium' | 'high';
  status: GoalStatus;
  completedAt?: string;
  failedAt?: string;
  history: GoalHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface SavingsContribution {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  description?: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD
  category: string;
  color: string;
  status: GoalStatus;
  completedAt?: string;
  failedAt?: string;
  contributions: SavingsContribution[];
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'info'
  | 'budget'
  | 'goal_completed'
  | 'goal_failed'
  | 'savings'
  | 'backup'
  | 'storage';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  relatedId?: string;
  relatedSection?: NavSection;
  createdAt: string;
}

export interface UserPreferences {
  id: 'default';
  displayName: string;
  currencyCode: string;
  currencySymbol: string;
  monthlyBudgetTarget: number;
  weeklySpendingTarget: number;
  fiscalMonthStartDay: number;
  backupReminderDays: number;
  lastBackupAt?: string;
  compactTables: boolean;
  showDecimals: boolean;
  updatedAt: string;
}

export interface AppMeta {
  key: string;
  value: string | number | boolean;
  updatedAt: string;
}

export type NavSection =
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'goals'
  | 'analytics'
  | 'settings';

export type UIThemeVariant = 'classic' | 'linen';

export interface UIPreferences {
  sidebarCollapsed: boolean;
  themeVariant: UIThemeVariant;
  lastSection: NavSection;
  dismissedLocalNotice: boolean;
}

export interface DatabaseSnapshot {
  transactions: Transaction[];
  categories: Category[];
  monthlyBudgets: MonthlyBudget[];
  weeklySpending: WeeklySpendingRecord[];
  goals: PersonalGoal[];
  savingsGoals: SavingsGoal[];
  notifications: AppNotification[];
  preferences: UserPreferences;
  meta: AppMeta[];
}

export interface BackupFile {
  appName: 'Impr0vo';
  schemaVersion: number;
  exportedAt: string;
  recordCounts: {
    transactions: number;
    categories: number;
    monthlyBudgets: number;
    weeklySpending: number;
    goals: number;
    savingsGoals: number;
    notifications: number;
  };
  data: DatabaseSnapshot;
  uiPreferences?: Partial<UIPreferences>;
}

export interface UndoItem {
  id: string;
  label: string;
  restore: () => Promise<void>;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'neutral' | 'success' | 'warning' | 'danger';
  undoId?: string;
}
