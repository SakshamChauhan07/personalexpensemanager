import { WeeklySpendingRecord, Transaction } from '../types';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}

export function todayISO(): string {
  const d = new Date();
  return toISODate(d);
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short' });
}

export function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function relativeTime(iso: string): string {
  const d = new Date(iso);
  const diffMs = Date.now() - d.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d ago`;
  return formatShortDate(iso.slice(0, 10));
}

export function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatCurrency(
  amount: number,
  symbol: string = '$',
  showDecimals: boolean = true,
  signed: boolean = false
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  const sign = safe < 0 ? '-' : signed && safe > 0 ? '+' : '';
  return `${sign}${symbol}${formatted}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, i);
  return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function getWeekBounds(isoDate: string): { weekStart: string; weekEnd: string; label: string } {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const day = date.getDay(); // 0=Sun, 1=Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const weekStart = toISODate(monday);
  const weekEnd = toISODate(sunday);
  const label = `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`;
  return { weekStart, weekEnd, label };
}

export function computeWeeklySpendingRecords(transactions: Transaction[]): WeeklySpendingRecord[] {
  const map = new Map<string, WeeklySpendingRecord>();
  const now = new Date().toISOString();

  for (const tx of transactions) {
    if (!tx.date || tx.date.length < 10) continue;
    const { weekStart, weekEnd, label } = getWeekBounds(tx.date);
    let rec = map.get(weekStart);
    if (!rec) {
      rec = {
        id: weekStart,
        weekStart,
        weekEnd,
        label,
        totalSpent: 0,
        totalIncome: 0,
        transactionCount: 0,
        byCategory: {},
        updatedAt: now,
      };
      map.set(weekStart, rec);
    }
    rec.transactionCount += 1;
    if (tx.type === 'expense') {
      rec.totalSpent += tx.amount;
      rec.byCategory[tx.categoryId] = (rec.byCategory[tx.categoryId] ?? 0) + tx.amount;
    } else {
      rec.totalIncome += tx.amount;
    }
  }

  return Array.from(map.values()).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}

export function daysRemaining(deadlineISO: string): number {
  const today = new Date(todayISO() + 'T00:00:00');
  const target = new Date(deadlineISO.slice(0, 10) + 'T00:00:00');
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isValidISODate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

export function shiftDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return toISODate(dt);
}

export const CURRENCY_OPTIONS = [
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen (¥)' },
  { code: 'CAD', symbol: 'CA$', label: 'Canadian Dollar (CA$)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (A$)' },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar (S$)' },
];

export const PAYMENT_METHODS = [
  'Card',
  'Bank Transfer',
  'UPI / Instant',
  'Cash',
  'Wallet',
  'Other',
] as const;

export const CHART_PALETTE = [
  '#D0B17A', // Soft gold
  '#D69B68', // Muted orange
  '#BE905A', // Muted gold
  '#8F7E5F', // Warm bronze
  '#A89069', // Sandstone
  '#C48B5E', // Terracotta gold
  '#817B70', // Warm grey
  '#6F7B58', // Muted olive
];
