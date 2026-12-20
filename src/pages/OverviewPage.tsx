import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PiggyBank,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  CHART_PALETTE,
  currentMonthKey,
  daysRemaining,
  formatDateDisplay,
  formatMonthLabel,
  formatShortDate,
  formatShortMonth,
  getGreeting,
  shiftMonthKey,
} from '../utils/format';
import { CategoryIcon } from '../components/CategoryIcon';

export const OverviewPage: React.FC = () => {
  const {
    preferences,
    transactions,
    monthlyBudgets,
    weeklySpending,
    goals,
    savingsGoals,
    categoryMap,
    formatMoney,
    setActiveSection,
    openAddTransactionModal,
    openEditTransactionModal,
    deleteTransaction,
    requestConfirm,
    uiPrefs,
    dismissLocalNotice,
  } = useApp();

  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey());

  const stats = useMemo(() => {
    let totalIncomeAll = 0;
    let totalExpenseAll = 0;
    let monthIncome = 0;
    let monthExpense = 0;
    const catTotals = new Map<string, number>();

    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIncomeAll += tx.amount;
        if (tx.date.startsWith(selectedMonth)) monthIncome += tx.amount;
      } else {
        totalExpenseAll += tx.amount;
        if (tx.date.startsWith(selectedMonth)) {
          monthExpense += tx.amount;
          catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) ?? 0) + tx.amount);
        }
      }
    }

    const netBalance = totalIncomeAll - totalExpenseAll;
    const monthNet = monthIncome - monthExpense;
    const savingsRate = monthIncome > 0 ? Math.max(0, Math.round((monthNet / monthIncome) * 100)) : 0;

    const categoryBreakdown = Array.from(catTotals.entries())
      .map(([catId, value], idx) => ({
        id: catId,
        name: categoryMap.get(catId)?.name ?? 'Other',
        value: Math.round(value * 100) / 100,
        color: categoryMap.get(catId)?.color ?? CHART_PALETTE[idx % CHART_PALETTE.length],
      }))
      .sort((a, b) => b.value - a.value);

    // 6-month trend ending at selectedMonth
    const trendData = Array.from({ length: 6 }, (_, i) => {
      const m = shiftMonthKey(selectedMonth, i - 5);
      let inc = 0;
      let exp = 0;
      for (const tx of transactions) {
        if (tx.date.startsWith(m)) {
          if (tx.type === 'income') inc += tx.amount;
          else exp += tx.amount;
        }
      }
      return {
        month: formatShortMonth(m),
        income: Math.round(inc * 100) / 100,
        expenses: Math.round(exp * 100) / 100,
      };
    });

    const totalSaved = savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0);
    const totalSavedTarget = savingsGoals
      .filter((g) => g.status === 'active')
      .reduce((sum, g) => sum + g.targetAmount, 0);

    return {
      netBalance,
      monthIncome,
      monthExpense,
      monthNet,
      savingsRate,
      categoryBreakdown,
      trendData,
      totalSaved,
      totalSavedTarget,
    };
  }, [transactions, selectedMonth, categoryMap, savingsGoals]);

  const weeklyChartData = useMemo(() => {
    return weeklySpending.slice(-8).map((w) => ({
      name: formatShortDate(w.weekStart),
      range: w.label,
      spent: Math.round(w.totalSpent * 100) / 100,
      income: Math.round(w.totalIncome * 100) / 100,
    }));
  }, [weeklySpending]);

  const budgetRows = useMemo(() => {
    return monthlyBudgets
      .filter((b) => b.month === selectedMonth)
      .map((b) => {
        const spent = transactions
          .filter(
            (t) =>
              t.type === 'expense' &&
              t.categoryId === b.categoryId &&
              t.date.startsWith(selectedMonth)
          )
          .reduce((s, t) => s + t.amount, 0);
        const pct = b.limit > 0 ? (spent / b.limit) * 100 : 0;
        return {
          ...b,
          catName: categoryMap.get(b.categoryId)?.name ?? 'Category',
          catIcon: categoryMap.get(b.categoryId)?.icon,
          spent,
          pct,
        };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 5);
  }, [monthlyBudgets, selectedMonth, transactions, categoryMap]);

  const recentTx = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6),
    [transactions]
  );

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === 'active').slice(0, 3),
    [goals]
  );

  const activeSavings = useMemo(
    () => savingsGoals.filter((s) => s.status === 'active').slice(0, 3),
    [savingsGoals]
  );

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const handleDeleteTx = async (tx: typeof transactions[number]) => {
    const ok = await requestConfirm({
      title: 'Delete transaction?',
      message: `Are you sure you want to delete "${tx.title}" (${formatMoney(tx.amount)})?`,
      detail: 'Your charts and weekly spending rollup will recalculate automatically. You can undo immediately after.',
      confirmLabel: 'Delete Entry',
    });
    if (ok) await deleteTransaction(tx.id);
  };

  return (
    <>
      <div className="section-toolbar">
        <div>
          <h2 className="greeting-title">
            {getGreeting()}, {preferences.displayName}
          </h2>
          <p className="greeting-sub">{todayFormatted}</p>
        </div>

        <div className="toolbar-actions">
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: '4px 6px',
            }}
          >
            <button
              type="button"
              className="icon-btn-sm"
              aria-label="Previous month"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
            >
              <ChevronLeft size={16} />
            </button>
            <span
              className="font-display"
              style={{ fontSize: 14, fontWeight: 600, minWidth: 130, textAlign: 'center' }}
            >
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              className="icon-btn-sm"
              aria-label="Next month"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => openAddTransactionModal('income')}
          >
            <ArrowDownLeft size={15} /> Log Income
          </button>
        </div>
      </div>

      {!uiPrefs.dismissedLocalNotice && (
        <div
          className="banner"
          style={{
            background: 'var(--bg-subtle)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="banner-content">
            <ShieldCheck size={18} color="#BE905A" style={{ flexShrink: 0, marginTop: 1 }} />
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-main)' }}>Private &amp; Local: </strong>
              Every record is stored in this browser’s IndexedDB and stays across refreshes and restarts.
              Data does not auto-sync between devices—export a JSON backup regularly from{' '}
              <button
                type="button"
                onClick={() => setActiveSection('settings')}
                style={{
                  background: 'none',
                  border: 0,
                  padding: 0,
                  color: 'var(--accent-primary-hover)',
                  fontWeight: 600,
                  textDecoration: 'underline',
                }}
              >
                Settings &amp; Backup
              </button>
              .
            </span>
          </div>
          <button
            type="button"
            className="icon-btn-sm"
            onClick={dismissLocalNotice}
            aria-label="Dismiss notice"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* KPI Row */}
      <section className="kpi-grid" aria-label="Financial summary">
        <div className="kpi-card accent">
          <div className="kpi-top">
            <span className="kpi-label">Net Ledger Balance</span>
            <span className="kpi-icon">
              <Wallet size={17} strokeWidth={1.7} />
            </span>
          </div>
          <div className="kpi-value">{formatMoney(stats.netBalance)}</div>
          <div className="kpi-meta">
            <span>Across {transactions.length} recorded entries</span>
          </div>
        </div>

        <div className="kpi-card income">
          <div className="kpi-top">
            <span className="kpi-label">Monthly Income</span>
            <span className="kpi-icon" style={{ color: 'var(--tone-income)' }}>
              <ArrowDownLeft size={17} strokeWidth={1.7} />
            </span>
          </div>
          <div className="kpi-value">{formatMoney(stats.monthIncome)}</div>
          <div className="kpi-meta">
            <span>{formatMonthLabel(selectedMonth)}</span>
          </div>
        </div>

        <div className="kpi-card expense">
          <div className="kpi-top">
            <span className="kpi-label">Monthly Expenses</span>
            <span className="kpi-icon" style={{ color: 'var(--chart-secondary)' }}>
              <ArrowUpRight size={17} strokeWidth={1.7} />
            </span>
          </div>
          <div className="kpi-value">{formatMoney(stats.monthExpense)}</div>
          <div className="kpi-meta">
            <span>
              {preferences.monthlyBudgetTarget > 0
                ? `${Math.round((stats.monthExpense / preferences.monthlyBudgetTarget) * 100)}% of monthly target`
                : 'No overall target set'}
            </span>
          </div>
        </div>

        <div className="kpi-card accent">
          <div className="kpi-top">
            <span className="kpi-label">Savings Reserve</span>
            <span className="kpi-icon">
              <PiggyBank size={17} strokeWidth={1.7} />
            </span>
          </div>
          <div className="kpi-value">{formatMoney(stats.totalSaved)}</div>
          <div className="kpi-meta">
            <TrendingUp size={13} color="#5F6F4E" />
            <span>{stats.savingsRate}% monthly savings rate</span>
          </div>
        </div>
      </section>

      {/* Primary Charts */}
      <section className="grid-2-1">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Cashflow Overview</h3>
              <p className="card-subtitle">Income vs. expenses over the past 6 months</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveSection('analytics')}
            >
              Details <ArrowRight size={14} />
            </button>
          </div>
          <div style={{ width: '100%', height: 255 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.trendData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DDCC" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#817B70', fontSize: 12 }}
                  axisLine={{ stroke: '#E5DDCC' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#817B70', fontSize: 11.5 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${preferences.currencySymbol}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(208, 177, 122, 0.14)' }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="chart-tooltip">
                        <div className="chart-tooltip-label">{label}</div>
                        {payload.map((entry) => (
                          <div
                            key={String(entry.dataKey)}
                            style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}
                          >
                            <span
                              className="cat-dot"
                              style={{ background: String(entry.color) }}
                            />
                            <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                              {entry.name}:
                            </span>
                            <strong className="tabular-nums">
                              {formatMoney(Number(entry.value ?? 0))}
                            </strong>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                <Bar dataKey="income" name="Income" fill="#D0B17A" radius={[6, 6, 0, 0]} maxBarSize={30} />
                <Bar dataKey="expenses" name="Expenses" fill="#D69B68" radius={[6, 6, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: 'flex', gap: 18, justifyContent: 'center', marginTop: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="cat-dot" style={{ background: '#D0B17A' }} /> Income
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="cat-dot" style={{ background: '#D69B68' }} /> Expenses
            </span>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Spending by Category</h3>
              <p className="card-subtitle">{formatMonthLabel(selectedMonth)}</p>
            </div>
          </div>
          {stats.categoryBreakdown.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <p className="empty-desc">No expenses recorded in {formatMonthLabel(selectedMonth)} yet.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ width: '100%', height: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={stats.categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="#FCF7E7"
                      strokeWidth={2}
                    >
                      {stats.categoryBreakdown.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as typeof stats.categoryBreakdown[number];
                        return (
                          <div className="chart-tooltip">
                            <div className="chart-tooltip-label">{item.name}</div>
                            <strong className="tabular-nums">{formatMoney(item.value)}</strong>
                          </div>
                        );
                      }}
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {stats.categoryBreakdown.slice(0, 5).map((item) => {
                  const pct = stats.monthExpense > 0 ? Math.round((item.value / stats.monthExpense) * 100) : 0;
                  return (
                    <div
                      key={item.id}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <span className="cat-dot" style={{ background: item.color }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.name}
                        </span>
                      </span>
                      <span className="tabular-nums" style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                        {formatMoney(item.value)} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Weekly Spending + Monthly Budgets */}
      <section className="grid-1-1">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Weekly Spending</h3>
              <p className="card-subtitle">Calculated &amp; saved per week from your ledger</p>
            </div>
            <span className="badge badge-gold">
              Target {formatMoney(preferences.weeklySpendingTarget)}/wk
            </span>
          </div>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DDCC" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#817B70', fontSize: 11.5 }}
                  axisLine={{ stroke: '#E5DDCC' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#817B70', fontSize: 11.5 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(214, 155, 104, 0.14)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as typeof weeklyChartData[number];
                    return (
                      <div className="chart-tooltip">
                        <div className="chart-tooltip-label">{row.range}</div>
                        <div style={{ color: 'var(--text-secondary)' }}>
                          Spent: <strong style={{ color: 'var(--text-main)' }}>{formatMoney(row.spent)}</strong>
                        </div>
                        <div style={{ color: 'var(--text-secondary)' }}>
                          Income: <strong style={{ color: 'var(--tone-income)' }}>{formatMoney(row.income)}</strong>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="spent" fill="#D69B68" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Monthly Budgets</h3>
              <p className="card-subtitle">Top tracked limits for {formatMonthLabel(selectedMonth)}</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveSection('budgets')}
            >
              Manage <ArrowRight size={14} />
            </button>
          </div>
          {budgetRows.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <p className="empty-desc">No budgets configured for {formatMonthLabel(selectedMonth)}.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActiveSection('budgets')}
              >
                <Plus size={14} /> Set Budgets
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {budgetRows.map((b) => {
                const over = b.pct > 100;
                const warn = b.pct >= 85 && b.pct <= 100;
                return (
                  <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                        <CategoryIcon name={b.catIcon} size={14} />
                        {b.catName}
                      </span>
                      <span className="tabular-nums" style={{ fontSize: 12.5, color: over ? 'var(--tone-expense)' : 'var(--text-secondary)' }}>
                        <strong style={{ color: over ? 'var(--tone-expense)' : 'var(--text-main)' }}>
                          {formatMoney(b.spent)}
                        </strong>{' '}
                        / {formatMoney(b.limit)}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${over ? 'danger' : warn ? 'secondary' : ''}`}
                        style={{ width: `${Math.min(b.pct, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Goals & Savings Snapshot */}
      <section className="grid-1-1">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Active Personal Goals</h3>
              <p className="card-subtitle">Deadlines and progress tracked locally</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveSection('goals')}
            >
              View All <ArrowRight size={14} />
            </button>
          </div>
          {activeGoals.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 10px' }}>
              <Target size={22} color="#BE905A" />
              <p className="empty-desc">No active personal goals right now.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {activeGoals.map((g) => {
                const pct = g.targetValue > 0 ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100)) : 0;
                const left = daysRemaining(g.deadline);
                return (
                  <div
                    key={g.id}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: 13.5 }}>{g.title}</span>
                      <span className="badge badge-gold">{pct}%</span>
                    </div>
                    <div className="progress-track" style={{ margin: '8px 0 6px' }}>
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span>{g.currentValue} / {g.targetValue} {g.unit}</span>
                      <span>{left >= 0 ? `${left}d left` : 'Due'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Savings Goals</h3>
              <p className="card-subtitle">Dedicated reserves and contribution progress</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveSection('goals')}
            >
              View All <ArrowRight size={14} />
            </button>
          </div>
          {activeSavings.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 10px' }}>
              <PiggyBank size={22} color="#BE905A" />
              <p className="empty-desc">Create a savings reserve to track dedicated funds.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {activeSavings.map((s) => {
                const pct = s.targetAmount > 0 ? Math.min(100, Math.round((s.currentAmount / s.targetAmount) * 100)) : 0;
                return (
                  <div
                    key={s.id}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: 13.5 }}>{s.title}</span>
                      <span className="tabular-nums" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent-primary-hover)' }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="progress-track" style={{ margin: '8px 0 6px' }}>
                      <div className="progress-fill secondary" style={{ width: `${pct}%`, background: s.color }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span className="tabular-nums">{formatMoney(s.currentAmount)} / {formatMoney(s.targetAmount)}</span>
                      <span>By {formatShortDate(s.deadline)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recent Transactions</h3>
            <p className="card-subtitle">Latest activity recorded in your ledger</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setActiveSection('transactions')}
          >
            All Transactions <ArrowRight size={14} />
          </button>
        </div>

        {recentTx.length === 0 ? (
          <div className="empty-state">
            <div className="empty-title">No transactions yet</div>
            <p className="empty-desc">Record your first income or expense to bring your dashboard to life.</p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openAddTransactionModal('expense')}
            >
              <Plus size={14} /> Add Transaction
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className={`data-table ${preferences.compactTables ? 'compact' : ''}`}>
              <thead>
                <tr>
                  <th>Entry</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th>Method</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right', width: 92 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentTx.map((tx) => {
                  const cat = categoryMap.get(tx.categoryId);
                  return (
                    <tr key={tx.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{tx.title}</div>
                        {tx.notes && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{tx.notes}</div>
                        )}
                      </td>
                      <td>
                        <span className="badge">
                          <span
                            className="cat-dot"
                            style={{ background: cat?.color ?? '#BE905A' }}
                          />
                          {cat?.name ?? 'Uncategorized'}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {formatDateDisplay(tx.date)}
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{tx.paymentMethod}</td>
                      <td
                        style={{ textAlign: 'right', whiteSpace: 'nowrap' }}
                        className={tx.type === 'income' ? 'amount-income' : 'amount-expense'}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amount)}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className="icon-btn-sm"
                          title="Edit"
                          onClick={() => openEditTransactionModal(tx)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn-sm danger"
                          title="Delete"
                          onClick={() => void handleDeleteTx(tx)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
};
