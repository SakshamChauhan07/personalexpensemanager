import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  CHART_PALETTE,
  currentMonthKey,
  formatShortDate,
  formatShortMonth,
  shiftMonthKey,
} from '../utils/format';

export const AnalyticsPage: React.FC = () => {
  const {
    transactions,
    categories,
    categoryMap,
    weeklySpending,
    goals,
    savingsGoals,
    preferences,
    formatMoney,
  } = useApp();

  const analytics = useMemo(() => {
    const thisMonth = currentMonthKey();
    const monthlySeries = Array.from({ length: 6 }, (_, i) => {
      const m = shiftMonthKey(thisMonth, i - 5);
      let income = 0;
      let expense = 0;
      for (const tx of transactions) {
        if (tx.date.startsWith(m)) {
          if (tx.type === 'income') income += tx.amount;
          else expense += tx.amount;
        }
      }
      return {
        month: formatShortMonth(m),
        income: Math.round(income * 100) / 100,
        expense: Math.round(expense * 100) / 100,
        net: Math.round((income - expense) * 100) / 100,
      };
    });

    const totalInc = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExp = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const netRate = totalInc > 0 ? Math.round(((totalInc - totalExp) / totalInc) * 100) : 0;

    // Category totals all-time (expenses)
    const expCatMap = new Map<string, { total: number; count: number }>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const cur = expCatMap.get(tx.categoryId) ?? { total: 0, count: 0 };
      cur.total += tx.amount;
      cur.count += 1;
      expCatMap.set(tx.categoryId, cur);
    }

    const categoryRows = Array.from(expCatMap.entries())
      .map(([catId, info], idx) => ({
        id: catId,
        name: categoryMap.get(catId)?.name ?? 'Other',
        color: categoryMap.get(catId)?.color ?? CHART_PALETTE[idx % CHART_PALETTE.length],
        total: info.total,
        count: info.count,
        share: totalExp > 0 ? (info.total / totalExp) * 100 : 0,
        avg: info.count > 0 ? info.total / info.count : 0,
      }))
      .sort((a, b) => b.total - a.total);

    // Payment method totals
    const methodMap = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      methodMap.set(tx.paymentMethod, (methodMap.get(tx.paymentMethod) ?? 0) + tx.amount);
    }
    const methodRows = Array.from(methodMap.entries())
      .map(([method, amount]) => ({ method, amount: Math.round(amount * 100) / 100 }))
      .sort((a, b) => b.amount - a.amount);

    const avgWeeklySpend =
      weeklySpending.length > 0
        ? weeklySpending.reduce((s, w) => s + w.totalSpent, 0) / weeklySpending.length
        : 0;

    const totalGoals = goals.length;
    const completedGoals = goals.filter((g) => g.status === 'completed').length;
    const failedGoals = goals.filter((g) => g.status === 'failed').length;
    const totalSavings = savingsGoals.reduce((s, g) => s + g.currentAmount, 0);

    return {
      monthlySeries,
      totalInc,
      totalExp,
      netRate,
      categoryRows,
      methodRows,
      avgWeeklySpend,
      totalGoals,
      completedGoals,
      failedGoals,
      totalSavings,
    };
  }, [transactions, categoryMap, weeklySpending, goals, savingsGoals]);

  const weeklySeries = useMemo(
    () =>
      weeklySpending.slice(-10).map((w) => ({
        name: formatShortDate(w.weekStart),
        range: w.label,
        spent: Math.round(w.totalSpent * 100) / 100,
      })),
    [weeklySpending]
  );

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card income">
          <div className="kpi-label">All-Time Income</div>
          <div className="kpi-value">{formatMoney(analytics.totalInc)}</div>
          <div className="kpi-meta">From {transactions.filter((t) => t.type === 'income').length} entries</div>
        </div>
        <div className="kpi-card expense">
          <div className="kpi-label">All-Time Expenses</div>
          <div className="kpi-value">{formatMoney(analytics.totalExp)}</div>
          <div className="kpi-meta">Across {categories.filter((c) => c.type === 'expense').length} categories</div>
        </div>
        <div className="kpi-card accent">
          <div className="kpi-label">Overall Savings Rate</div>
          <div className="kpi-value">{analytics.netRate}%</div>
          <div className="kpi-meta">Net reserve: {formatMoney(analytics.totalSavings)}</div>
        </div>
        <div className="kpi-card accent">
          <div className="kpi-label">Avg Weekly Spending</div>
          <div className="kpi-value">{formatMoney(analytics.avgWeeklySpend)}</div>
          <div className="kpi-meta">Target: {formatMoney(preferences.weeklySpendingTarget)}/wk</div>
        </div>
      </div>

      {/* 6-month Cashflow Area Chart */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Six-Month Cashflow Trajectory</h3>
            <p className="card-subtitle">All figures calculated dynamically from your IndexedDB transactions</p>
          </div>
        </div>
        <div style={{ width: '100%', height: 270 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.monthlySeries}>
              <defs>
                <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D0B17A" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="#D0B17A" stopOpacity={0.04} />
                </linearGradient>
                <linearGradient id="orangeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D69B68" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#D69B68" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5DDCC" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#817B70', fontSize: 12 }} axisLine={{ stroke: '#E5DDCC' }} tickLine={false} />
              <YAxis tick={{ fill: '#817B70', fontSize: 11.5 }} axisLine={false} tickLine={false} />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  return (
                    <div className="chart-tooltip">
                      <div className="chart-tooltip-label">{label}</div>
                      {payload.map((entry) => (
                        <div key={String(entry.dataKey)} style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                          <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                            {entry.name}:
                          </span>
                          <strong className="tabular-nums">{formatMoney(Number(entry.value ?? 0))}</strong>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
              <Area type="monotone" dataKey="income" name="Income" stroke="#BE905A" strokeWidth={2.2} fill="url(#goldFill)" />
              <Area type="monotone" dataKey="expense" name="Expenses" stroke="#D69B68" strokeWidth={2.2} fill="url(#orangeFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid-1-1">
        {/* Weekly trend */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Weekly Spending Distribution</h3>
              <p className="card-subtitle">Up to 10 most recent recorded weeks</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DDCC" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#817B70', fontSize: 11.5 }} axisLine={{ stroke: '#E5DDCC' }} tickLine={false} />
                <YAxis tick={{ fill: '#817B70', fontSize: 11.5 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(208, 177, 122, 0.16)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as typeof weeklySeries[number];
                    return (
                      <div className="chart-tooltip">
                        <div className="chart-tooltip-label">{row.range}</div>
                        <strong className="tabular-nums">{formatMoney(row.spent)}</strong>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="spent" fill="#D0B17A" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Spending by Payment Method</h3>
              <p className="card-subtitle">Cumulative expense volume</p>
            </div>
          </div>
          {analytics.methodRows.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              <p className="empty-desc">No expense data yet.</p>
            </div>
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.methodRows} layout="vertical" margin={{ left: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5DDCC" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#817B70', fontSize: 11.5 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="method" width={100} tick={{ fill: '#292720', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as typeof analytics.methodRows[number];
                      return (
                        <div className="chart-tooltip">
                          <div className="chart-tooltip-label">{row.method}</div>
                          <strong className="tabular-nums">{formatMoney(row.amount)}</strong>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="amount" radius={[0, 6, 6, 0]} maxBarSize={24}>
                    {analytics.methodRows.map((row, idx) => (
                      <Cell key={row.method} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Category Table + Goal Performance */}
      <div className="grid-2-1">
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border)' }}>
            <h3 className="card-title">Category Breakdown</h3>
            <p className="card-subtitle">Share of total expenses and average transaction size</p>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th style={{ textAlign: 'right' }}>Entries</th>
                  <th style={{ textAlign: 'right' }}>Average</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th style={{ width: 130 }}>Share</th>
                </tr>
              </thead>
              <tbody>
                {analytics.categoryRows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                        <span className="cat-dot" style={{ background: r.color }} />
                        {r.name}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>{r.count}</td>
                    <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }} className="tabular-nums">
                      {formatMoney(r.avg)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }} className="tabular-nums">
                      {formatMoney(r.total)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="progress-track" style={{ flex: 1 }}>
                          <div className="progress-fill" style={{ width: `${r.share}%`, background: r.color }} />
                        </div>
                        <span className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-secondary)', minWidth: 32, textAlign: 'right' }}>
                          {Math.round(r.share)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Goal Record</h3>
              <p className="card-subtitle">Active, completed &amp; failed history</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
              <span>Total Recorded Goals</span>
              <strong className="font-display">{analytics.totalGoals}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--tone-income-bg)', border: '1px solid var(--tone-income-border)' }}>
              <span style={{ color: 'var(--tone-income)' }}>Completed Goals</span>
              <strong className="font-display" style={{ color: 'var(--tone-income)' }}>{analytics.completedGoals}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--tone-expense-bg)', border: '1px solid var(--tone-expense-border)' }}>
              <span style={{ color: 'var(--tone-expense)' }}>Failed / Expired Goals</span>
              <strong className="font-display" style={{ color: 'var(--tone-expense)' }}>{analytics.failedGoals}</strong>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Every goal outcome stays saved locally so you can review patterns across months without losing past milestones.
            </p>
          </div>
        </div>
      </div>
    </>
  );
};
