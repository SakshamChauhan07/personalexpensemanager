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
} from '../types';
import {
  computeWeeklySpendingRecords,
  currentMonthKey,
  shiftDaysISO,
  shiftMonthKey,
  todayISO,
} from '../utils/format';

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: 'default',
  displayName: 'Alex',
  currencyCode: 'USD',
  currencySymbol: '$',
  monthlyBudgetTarget: 3600,
  weeklySpendingTarget: 850,
  fiscalMonthStartDay: 1,
  backupReminderDays: 14,
  compactTables: false,
  showDecimals: true,
  updatedAt: new Date().toISOString(),
};

export function createInitialSeedData(): DatabaseSnapshot {
  const now = new Date().toISOString();
  const today = todayISO();
  const thisMonth = currentMonthKey();
  const prevMonth = shiftMonthKey(thisMonth, -1);
  const twoMonthsAgo = shiftMonthKey(thisMonth, -2);
  const threeMonthsAgo = shiftMonthKey(thisMonth, -3);

  const categories: Category[] = [
    { id: 'cat-salary', name: 'Salary', type: 'income', color: '#5F6F4E', icon: 'Briefcase', description: 'Primary monthly compensation', isSystem: true, createdAt: now, updatedAt: now },
    { id: 'cat-freelance', name: 'Freelance & Consulting', type: 'income', color: '#8A8D5E', icon: 'PenTool', description: 'Client projects and advisory work', createdAt: now, updatedAt: now },
    { id: 'cat-dividends', name: 'Dividends & Interest', type: 'income', color: '#B2965C', icon: 'TrendingUp', description: 'Returns from savings and investments', createdAt: now, updatedAt: now },
    { id: 'cat-housing', name: 'Housing & Rent', type: 'expense', color: '#BE905A', icon: 'Home', description: 'Rent, mortgage, and utilities', defaultBudget: 1450, isSystem: true, createdAt: now, updatedAt: now },
    { id: 'cat-dining', name: 'Groceries & Dining', type: 'expense', color: '#D69B68', icon: 'Utensils', description: 'Market groceries, cafes, and meals', defaultBudget: 650, createdAt: now, updatedAt: now },
    { id: 'cat-transport', name: 'Transport & Travel', type: 'expense', color: '#D0B17A', icon: 'Compass', description: 'Transit passes, fuel, and rides', defaultBudget: 300, createdAt: now, updatedAt: now },
    { id: 'cat-wellness', name: 'Health & Wellness', type: 'expense', color: '#7A8261', icon: 'Heart', description: 'Fitness, pharmacy, and care', defaultBudget: 250, createdAt: now, updatedAt: now },
    { id: 'cat-learning', name: 'Books & Learning', type: 'expense', color: '#9D8362', icon: 'BookOpen', description: 'Courses, books, and tools', defaultBudget: 200, createdAt: now, updatedAt: now },
    { id: 'cat-lifestyle', name: 'Lifestyle & Leisure', type: 'expense', color: '#C48B5E', icon: 'Coffee', description: 'Subscriptions, outings, and hobbies', defaultBudget: 350, createdAt: now, updatedAt: now },
    { id: 'cat-utilities', name: 'Utilities & Bills', type: 'expense', color: '#817B70', icon: 'Zap', description: 'Internet, electricity, and mobile', defaultBudget: 240, createdAt: now, updatedAt: now },
  ];

  const tx = (
    id: string,
    title: string,
    type: 'income' | 'expense',
    amount: number,
    categoryId: string,
    date: string,
    paymentMethod: Transaction['paymentMethod'],
    notes?: string
  ): Transaction => ({
    id,
    title,
    type,
    amount,
    categoryId,
    date,
    paymentMethod,
    notes,
    createdAt: now,
    updatedAt: now,
  });

  const transactions: Transaction[] = [
    // Current month (recent days so Weekly Spending chart is rich!)
    tx('tx-101', 'Monthly Salary Deposit', 'income', 5400, 'cat-salary', `${thisMonth}-01`, 'Bank Transfer', 'December payroll'),
    tx('tx-102', 'Apartment Rent', 'expense', 1420, 'cat-housing', `${thisMonth}-02`, 'Bank Transfer', 'Monthly lease'),
    tx('tx-103', 'Fiber Internet & Power', 'expense', 168.5, 'cat-utilities', `${thisMonth}-04`, 'Card', 'Combined utility bills'),
    tx('tx-104', 'Design Review Advisory', 'income', 850, 'cat-freelance', `${thisMonth}-06`, 'Bank Transfer', 'Product workshop fee'),
    tx('tx-105', 'Farmers Market & Pantry', 'expense', 142.8, 'cat-dining', shiftDaysISO(today, -12), 'Card', 'Weekly groceries'),
    tx('tx-106', 'Quarterly Bond Interest', 'income', 145, 'cat-dividends', shiftDaysISO(today, -10), 'Bank Transfer'),
    tx('tx-107', 'Pilates Studio Pass', 'expense', 110, 'cat-wellness', shiftDaysISO(today, -9), 'Card'),
    tx('tx-108', 'Hardcover Architecture Books', 'expense', 64.25, 'cat-learning', shiftDaysISO(today, -7), 'Card'),
    tx('tx-109', 'City Metro Pass', 'expense', 85, 'cat-transport', shiftDaysISO(today, -5), 'UPI / Instant'),
    tx('tx-110', 'Artisan Coffee & Brunch', 'expense', 48.6, 'cat-dining', shiftDaysISO(today, -4), 'Card', 'Weekend catch-up'),
    tx('tx-111', 'Organic Supermarket Run', 'expense', 124.4, 'cat-dining', shiftDaysISO(today, -2), 'Card'),
    tx('tx-112', 'Museum & Vinyl Shop', 'expense', 72, 'cat-lifestyle', shiftDaysISO(today, -1), 'Wallet'),
    tx('tx-113', 'Evening Dinner Out', 'expense', 68.5, 'cat-dining', today, 'Card', 'Celebration dinner'),

    // Previous month
    tx('tx-201', 'Monthly Salary Deposit', 'income', 5400, 'cat-salary', `${prevMonth}-01`, 'Bank Transfer'),
    tx('tx-202', 'Apartment Rent', 'expense', 1420, 'cat-housing', `${prevMonth}-02`, 'Bank Transfer'),
    tx('tx-203', 'Grocery Runs', 'expense', 498.4, 'cat-dining', `${prevMonth}-14`, 'Card'),
    tx('tx-204', 'Utilities & Mobile', 'expense', 194, 'cat-utilities', `${prevMonth}-07`, 'Bank Transfer'),
    tx('tx-205', 'Side Project Retainer', 'income', 620, 'cat-freelance', `${prevMonth}-18`, 'Bank Transfer'),
    tx('tx-206', 'Autumn Train Trip', 'expense', 218, 'cat-transport', `${prevMonth}-20`, 'Card'),
    tx('tx-207', 'Pharmacy & Checkup', 'expense', 92, 'cat-wellness', `${prevMonth}-11`, 'Card'),
    tx('tx-208', 'Digital Subscriptions', 'expense', 135, 'cat-lifestyle', `${prevMonth}-23`, 'Card'),

    // Two months ago
    tx('tx-301', 'Monthly Salary Deposit', 'income', 5250, 'cat-salary', `${twoMonthsAgo}-01`, 'Bank Transfer'),
    tx('tx-302', 'Apartment Rent', 'expense', 1420, 'cat-housing', `${twoMonthsAgo}-02`, 'Bank Transfer'),
    tx('tx-303', 'Groceries & Cafes', 'expense', 545, 'cat-dining', `${twoMonthsAgo}-15`, 'Card'),
    tx('tx-304', 'Utilities & Internet', 'expense', 182, 'cat-utilities', `${twoMonthsAgo}-09`, 'Bank Transfer'),
    tx('tx-305', 'Online Typography Course', 'expense', 149, 'cat-learning', `${twoMonthsAgo}-19`, 'Card'),
    tx('tx-306', 'Fuel & Airport Cab', 'expense', 176, 'cat-transport', `${twoMonthsAgo}-22`, 'UPI / Instant'),
    tx('tx-307', 'Weekend Concert & Dining', 'expense', 210, 'cat-lifestyle', `${twoMonthsAgo}-26`, 'Card'),

    // Three months ago
    tx('tx-401', 'Monthly Salary Deposit', 'income', 5250, 'cat-salary', `${threeMonthsAgo}-01`, 'Bank Transfer'),
    tx('tx-402', 'Apartment Rent', 'expense', 1420, 'cat-housing', `${threeMonthsAgo}-02`, 'Bank Transfer'),
    tx('tx-403', 'Groceries & Dining', 'expense', 512, 'cat-dining', `${threeMonthsAgo}-12`, 'Card'),
    tx('tx-404', 'Freelance Audit', 'income', 480, 'cat-freelance', `${threeMonthsAgo}-17`, 'Bank Transfer'),
    tx('tx-405', 'Health & Gym', 'expense', 120, 'cat-wellness', `${threeMonthsAgo}-10`, 'Card'),
    tx('tx-406', 'Utilities', 'expense', 176, 'cat-utilities', `${threeMonthsAgo}-06`, 'Bank Transfer'),
    tx('tx-407', 'Autumn Wardrobe', 'expense', 290, 'cat-lifestyle', `${threeMonthsAgo}-24`, 'Card'),
  ];

  const monthlyBudgets: MonthlyBudget[] = [
    { id: `${thisMonth}_cat-housing`, month: thisMonth, categoryId: 'cat-housing', limit: 1450, notes: 'Fixed rent allocation', createdAt: now, updatedAt: now },
    { id: `${thisMonth}_cat-dining`, month: thisMonth, categoryId: 'cat-dining', limit: 600, notes: 'Includes cafes & markets', createdAt: now, updatedAt: now },
    { id: `${thisMonth}_cat-transport`, month: thisMonth, categoryId: 'cat-transport', limit: 250, createdAt: now, updatedAt: now },
    { id: `${thisMonth}_cat-wellness`, month: thisMonth, categoryId: 'cat-wellness', limit: 220, createdAt: now, updatedAt: now },
    { id: `${thisMonth}_cat-learning`, month: thisMonth, categoryId: 'cat-learning', limit: 180, createdAt: now, updatedAt: now },
    { id: `${thisMonth}_cat-lifestyle`, month: thisMonth, categoryId: 'cat-lifestyle', limit: 280, createdAt: now, updatedAt: now },
    { id: `${thisMonth}_cat-utilities`, month: thisMonth, categoryId: 'cat-utilities', limit: 220, createdAt: now, updatedAt: now },
  ];

  const goals: PersonalGoal[] = [
    {
      id: 'goal-reading',
      title: 'Read 12 Non-Fiction Books',
      description: 'Focus on personal finance, psychology, and classic design essays.',
      kind: 'personal',
      category: 'Growth',
      targetValue: 12,
      currentValue: 9,
      unit: 'books',
      startDate: `${today.slice(0, 4)}-01-01`,
      deadline: shiftDaysISO(today, 45),
      priority: 'medium',
      status: 'active',
      history: [
        { id: 'gh-1', timestamp: now, event: 'created', note: 'Goal created with target of 12 books.' },
        { id: 'gh-2', timestamp: now, event: 'progress', note: 'Logged 9th completed book.', value: 9 },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'goal-no-takeout',
      title: '20 Home-Cooked Dinners This Month',
      description: 'Cook balanced meals at home to save money and feel better.',
      kind: 'habit',
      category: 'Finance & Health',
      targetValue: 20,
      currentValue: 14,
      unit: 'dinners',
      startDate: `${thisMonth}-01`,
      deadline: shiftDaysISO(today, 11),
      priority: 'high',
      status: 'active',
      history: [
        { id: 'gh-3', timestamp: now, event: 'created', note: 'Started monthly cooking habit.' },
        { id: 'gh-4', timestamp: now, event: 'progress', note: 'Reached 14 home-cooked dinners.', value: 14 },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'goal-completed-budget',
      title: 'Track Every Expense for 30 Days',
      description: 'Build a daily awareness habit of logging every receipt.',
      kind: 'milestone',
      category: 'Finance',
      targetValue: 30,
      currentValue: 30,
      unit: 'days',
      startDate: shiftDaysISO(today, -62),
      deadline: shiftDaysISO(today, -32),
      priority: 'high',
      status: 'completed',
      completedAt: shiftDaysISO(today, -32) + 'T18:00:00.000Z',
      history: [
        { id: 'gh-5', timestamp: shiftDaysISO(today, -62) + 'T09:00:00.000Z', event: 'created', note: 'Committed to a 30-day ledger streak.' },
        { id: 'gh-6', timestamp: shiftDaysISO(today, -32) + 'T18:00:00.000Z', event: 'completed', note: 'Completed all 30 consecutive days.', value: 30 },
      ],
      createdAt: shiftDaysISO(today, -62) + 'T09:00:00.000Z',
      updatedAt: shiftDaysISO(today, -32) + 'T18:00:00.000Z',
    },
    {
      id: 'goal-failed-run',
      title: 'Log 100 km Morning Runs',
      description: 'Autumn outdoor running challenge — kept in history for reflection.',
      kind: 'personal',
      category: 'Wellness',
      targetValue: 100,
      currentValue: 62,
      unit: 'km',
      startDate: shiftDaysISO(today, -95),
      deadline: shiftDaysISO(today, -15),
      priority: 'low',
      status: 'failed',
      failedAt: shiftDaysISO(today, -14) + 'T00:00:00.000Z',
      history: [
        { id: 'gh-7', timestamp: shiftDaysISO(today, -95) + 'T08:00:00.000Z', event: 'created', note: 'Autumn running distance goal.' },
        { id: 'gh-8', timestamp: shiftDaysISO(today, -30) + 'T10:00:00.000Z', event: 'progress', note: 'Reached 62 km before rainy weeks.', value: 62 },
        { id: 'gh-9', timestamp: shiftDaysISO(today, -14) + 'T00:00:00.000Z', event: 'failed', note: 'Deadline passed at 62 / 100 km. Preserved in history.', value: 62 },
      ],
      createdAt: shiftDaysISO(today, -95) + 'T08:00:00.000Z',
      updatedAt: shiftDaysISO(today, -14) + 'T00:00:00.000Z',
    },
  ];

  const savingsGoals: SavingsGoal[] = [
    {
      id: 'sav-emergency',
      title: 'Emergency Reserve',
      description: 'Six months of core living expenses held in a liquid account.',
      targetAmount: 18000,
      currentAmount: 12400,
      deadline: shiftDaysISO(today, 220),
      category: 'Security',
      color: '#BE905A',
      status: 'active',
      contributions: [
        { id: 'sc-1', amount: 10000, date: shiftDaysISO(today, -120), note: 'Opening balance', createdAt: now },
        { id: 'sc-2', amount: 1200, date: `${prevMonth}-03`, note: 'Monthly transfer', createdAt: now },
        { id: 'sc-3', amount: 1200, date: `${thisMonth}-03`, note: 'Monthly transfer', createdAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sav-kyoto',
      title: 'Kyoto Autumn Retreat',
      description: 'Flights, ryokan stays, and rail pass for two serene weeks.',
      targetAmount: 4200,
      currentAmount: 2750,
      deadline: shiftDaysISO(today, 165),
      category: 'Travel',
      color: '#D69B68',
      status: 'active',
      contributions: [
        { id: 'sc-4', amount: 2250, date: `${twoMonthsAgo}-10`, note: 'Bonus allocation', createdAt: now },
        { id: 'sc-5', amount: 500, date: `${thisMonth}-07`, note: 'Freelance slice', createdAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sav-studio',
      title: 'Home Studio Upgrade',
      description: 'Solid walnut desk, task lamp, and acoustic linen panels.',
      targetAmount: 1800,
      currentAmount: 1800,
      deadline: shiftDaysISO(today, -10),
      category: 'Home',
      color: '#5F6F4E',
      status: 'completed',
      completedAt: shiftDaysISO(today, -18) + 'T15:00:00.000Z',
      contributions: [
        { id: 'sc-6', amount: 1200, date: `${twoMonthsAgo}-05`, note: 'Initial deposit', createdAt: now },
        { id: 'sc-7', amount: 600, date: `${prevMonth}-19`, note: 'Final milestone', createdAt: now },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'notif-welcome',
      title: 'Welcome to Impr0vo',
      message: 'Your personal ledger is saved locally in this browser with IndexedDB. Sample entries are loaded so you can explore—edit or delete them anytime.',
      type: 'info',
      read: false,
      relatedSection: 'settings',
      createdAt: now,
    },
    {
      id: 'notif-goal-done',
      title: 'Goal completed',
      message: '"Track Every Expense for 30 Days" reached 100% and is preserved in your Goal History.',
      type: 'goal_completed',
      read: false,
      relatedId: 'goal-completed-budget',
      relatedSection: 'goals',
      createdAt: shiftDaysISO(today, -1) + 'T10:00:00.000Z',
    },
    {
      id: 'notif-backup-tip',
      title: 'Protect your local data',
      message: 'Since Impr0vo stores data only on this device, export a JSON backup periodically from Settings & Backup.',
      type: 'backup',
      read: true,
      relatedSection: 'settings',
      createdAt: shiftDaysISO(today, -3) + 'T09:00:00.000Z',
    },
  ];

  const weeklySpending = computeWeeklySpendingRecords(transactions);
  const meta: AppMeta[] = [
    { key: 'initialized', value: true, updatedAt: now },
    { key: 'schemaVersion', value: 1, updatedAt: now },
    { key: 'installedAt', value: now, updatedAt: now },
    { key: 'sampleDataLoaded', value: true, updatedAt: now },
  ];

  return {
    transactions,
    categories,
    monthlyBudgets,
    weeklySpending,
    goals,
    savingsGoals,
    notifications,
    preferences: { ...DEFAULT_PREFERENCES, updatedAt: now },
    meta,
  };
}
