import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Category, TransactionType } from '../types';
import {
  CHART_PALETTE,
  currentMonthKey,
  formatMonthLabel,
  shiftMonthKey,
} from '../utils/format';
import { AVAILABLE_ICON_NAMES, CategoryIcon } from '../components/CategoryIcon';
import { Modal } from '../components/Modal';

export const BudgetsPage: React.FC = () => {
  const {
    categories,
    categoryMap,
    monthlyBudgets,
    transactions,
    weeklySpending,
    preferences,
    formatMoney,
    upsertBudget,
    deleteBudget,
    copyBudgetsFromMonth,
    addCategory,
    updateCategory,
    deleteCategory,
    requestConfirm,
  } = useApp();

  const [tab, setTab] = useState<'budgets' | 'weekly' | 'categories'>('budgets');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey());

  // Budget Modal
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [bCatId, setBCatId] = useState('');
  const [bLimit, setBLimit] = useState('');
  const [bNotes, setBNotes] = useState('');

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<TransactionType>('expense');
  const [cColor, setCColor] = useState(CHART_PALETTE[0]);
  const [cIcon, setCIcon] = useState('Tag');
  const [cDesc, setCDesc] = useState('');
  const [cError, setCError] = useState<string | null>(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const monthBudgets = useMemo(() => {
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
        const cat = categoryMap.get(b.categoryId);
        return {
          ...b,
          catName: cat?.name ?? 'Removed Category',
          catColor: cat?.color ?? '#BE905A',
          catIcon: cat?.icon,
          spent,
          remaining: b.limit - spent,
          pct,
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [monthlyBudgets, selectedMonth, transactions, categoryMap]);

  const budgetSummary = useMemo(() => {
    const totalLimit = monthBudgets.reduce((s, b) => s + b.limit, 0);
    const totalSpent = monthBudgets.reduce((s, b) => s + b.spent, 0);
    return { totalLimit, totalSpent, remaining: totalLimit - totalSpent };
  }, [monthBudgets]);

  const openBudgetModal = (categoryId?: string, limit?: number, notes?: string) => {
    const defaultCat = categoryId ?? expenseCategories[0]?.id ?? '';
    setBCatId(defaultCat);
    setBLimit(limit ? String(limit) : '');
    setBNotes(notes ?? '');
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(bLimit);
    if (!bCatId || !Number.isFinite(val) || val <= 0) return;
    await upsertBudget(selectedMonth, bCatId, Math.round(val * 100) / 100, bNotes.trim() || undefined);
    setBudgetModalOpen(false);
  };

  const handleCopyPrev = async () => {
    const prev = shiftMonthKey(selectedMonth, -1);
    await copyBudgetsFromMonth(prev, selectedMonth);
  };

  const openAddCategory = () => {
    setEditingCat(null);
    setCName('');
    setCType('expense');
    setCColor(CHART_PALETTE[categories.length % CHART_PALETTE.length]);
    setCIcon('Tag');
    setCDesc('');
    setCError(null);
    setCatModalOpen(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCat(cat);
    setCName(cat.name);
    setCType(cat.type);
    setCColor(cat.color);
    setCIcon(cat.icon);
    setCDesc(cat.description ?? '');
    setCError(null);
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) {
      setCError('Category name is required.');
      return;
    }
    if (editingCat) {
      await updateCategory({
        ...editingCat,
        name: cName.trim(),
        type: cType,
        color: cColor,
        icon: cIcon,
        description: cDesc.trim() || undefined,
      });
    } else {
      await addCategory({
        name: cName.trim(),
        type: cType,
        color: cColor,
        icon: cIcon,
        description: cDesc.trim() || undefined,
      });
    }
    setCatModalOpen(false);
  };

  const handleDeleteCategory = async (cat: Category) => {
    const linked = transactions.filter((t) => t.categoryId === cat.id).length;
    const ok = await requestConfirm({
      title: `Delete category "${cat.name}"?`,
      message:
        linked > 0
          ? `${linked} transaction(s) reference this category. They will stay safe and appear as Uncategorized.`
          : 'This category will be removed from your local database.',
      detail: 'You can undo right after deleting.',
      confirmLabel: 'Delete Category',
    });
    if (ok) await deleteCategory(cat.id);
  };

  return (
    <>
      <div className="section-toolbar">
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'budgets' ? 'active' : ''}`}
            onClick={() => setTab('budgets')}
          >
            Monthly Budgets <span className="tab-count">{monthBudgets.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'weekly' ? 'active' : ''}`}
            onClick={() => setTab('weekly')}
          >
            Weekly Spending <span className="tab-count">{weeklySpending.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'categories' ? 'active' : ''}`}
            onClick={() => setTab('categories')}
          >
            Categories <span className="tab-count">{categories.length}</span>
          </button>
        </div>

        <div className="toolbar-actions">
          {tab === 'budgets' && (
            <>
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
                  onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="font-display" style={{ fontSize: 14, fontWeight: 600, minWidth: 128, textAlign: 'center' }}>
                  {formatMonthLabel(selectedMonth)}
                </span>
                <button
                  type="button"
                  className="icon-btn-sm"
                  onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleCopyPrev()}>
                <Copy size={14} /> Copy Prev Month
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openBudgetModal()}>
                <Plus size={14} /> Set Budget
              </button>
            </>
          )}
          {tab === 'categories' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={openAddCategory}>
              <Plus size={14} /> New Category
            </button>
          )}
        </div>
      </div>

      {tab === 'budgets' && (
        <>
          <div className="summary-ribbon">
            <div className="summary-pill">
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Total Allocated</span>
              <strong className="font-display tabular-nums" style={{ fontSize: 16 }}>
                {formatMoney(budgetSummary.totalLimit)}
              </strong>
            </div>
            <div className="summary-pill">
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Total Spent</span>
              <strong className="tabular-nums" style={{ color: 'var(--chart-secondary)' }}>
                {formatMoney(budgetSummary.totalSpent)}
              </strong>
            </div>
            <div className="summary-pill">
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Remaining Buffer</span>
              <strong
                className="tabular-nums"
                style={{ color: budgetSummary.remaining >= 0 ? 'var(--tone-income)' : 'var(--tone-expense)' }}
              >
                {formatMoney(budgetSummary.remaining, true)}
              </strong>
            </div>
          </div>

          {monthBudgets.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <div className="empty-title">No budgets for {formatMonthLabel(selectedMonth)}</div>
                <p className="empty-desc">
                  Set category limits for this month or copy allocations directly from the previous month.
                </p>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleCopyPrev()}>
                    <Copy size={14} /> Copy Previous Month
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => openBudgetModal()}>
                    <Plus size={14} /> Add Budget
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid-1-1">
              {monthBudgets.map((b) => {
                const over = b.pct > 100;
                const warn = b.pct >= 85 && b.pct <= 100;
                return (
                  <div key={b.id} className="card card-interactive">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                        <span
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 11,
                            background: 'var(--bg-subtle)',
                            border: '1px solid var(--border)',
                            color: b.catColor,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <CategoryIcon name={b.catIcon} size={18} />
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 15 }}>{b.catName}</div>
                          {b.notes && (
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{b.notes}</div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          className="icon-btn-sm"
                          title="Edit budget"
                          onClick={() => openBudgetModal(b.categoryId, b.limit, b.notes)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn-sm danger"
                          title="Delete budget"
                          onClick={async () => {
                            const ok = await requestConfirm({
                              title: 'Remove monthly budget?',
                              message: `Delete the ${formatMonthLabel(selectedMonth)} budget for "${b.catName}"?`,
                              detail: 'Transactions are unaffected. Undo is available.',
                              confirmLabel: 'Remove',
                            });
                            if (ok) await deleteBudget(b.id);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div style={{ margin: '16px 0 8px' }}>
                      <div className="progress-track tall">
                        <div
                          className={`progress-fill ${over ? 'danger' : warn ? 'secondary' : ''}`}
                          style={{ width: `${Math.min(b.pct, 100)}%` }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                      <span className="tabular-nums">
                        <strong>{formatMoney(b.spent)}</strong>{' '}
                        <span style={{ color: 'var(--text-secondary)' }}>of {formatMoney(b.limit)}</span>
                      </span>
                      <span className={`badge ${over ? 'badge-expense' : warn ? 'badge-warn' : 'badge-gold'}`}>
                        {Math.round(b.pct)}% {over ? 'exceeded' : 'used'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'weekly' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border)' }}>
            <h3 className="card-title">Weekly Spending Log</h3>
            <p className="card-subtitle">
              Persisted automatically in IndexedDB <code>weeklySpending</code> store whenever transactions change.
              Target: {formatMoney(preferences.weeklySpendingTarget)} / week.
            </p>
          </div>
          {weeklySpending.length === 0 ? (
            <div className="empty-state">
              <p className="empty-desc">Record transactions to populate weekly spending snapshots.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Week Range</th>
                    <th style={{ textAlign: 'right' }}>Entries</th>
                    <th style={{ textAlign: 'right' }}>Income</th>
                    <th style={{ textAlign: 'right' }}>Spent</th>
                    <th style={{ width: 200 }}>vs. Weekly Target</th>
                  </tr>
                </thead>
                <tbody>
                  {[...weeklySpending].reverse().map((w) => {
                    const pct =
                      preferences.weeklySpendingTarget > 0
                        ? (w.totalSpent / preferences.weeklySpendingTarget) * 100
                        : 0;
                    const over = pct > 100;
                    return (
                      <tr key={w.id}>
                        <td style={{ fontWeight: 500 }}>{w.label}</td>
                        <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>{w.transactionCount}</td>
                        <td style={{ textAlign: 'right' }} className="amount-income">
                          {formatMoney(w.totalIncome)}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }} className="tabular-nums">
                          {formatMoney(w.totalSpent)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div className="progress-track" style={{ flex: 1 }}>
                              <div
                                className={`progress-fill ${over ? 'danger' : ''}`}
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                            <span className="tabular-nums" style={{ fontSize: 12, color: over ? 'var(--tone-expense)' : 'var(--text-secondary)', minWidth: 38, textAlign: 'right' }}>
                              {Math.round(pct)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid-3">
          {categories.map((cat) => {
            const count = transactions.filter((t) => t.categoryId === cat.id).length;
            return (
              <div key={cat.id} className="card card-interactive" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                    <span
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 11,
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border)',
                        color: cat.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <CategoryIcon name={cat.icon} size={18} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {cat.name}
                      </div>
                      <span className={`badge ${cat.type === 'income' ? 'badge-income' : 'badge-expense'}`} style={{ marginTop: 3 }}>
                        {cat.type}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 2 }}>
                    <button type="button" className="icon-btn-sm" onClick={() => openEditCategory(cat)}>
                      <Pencil size={14} />
                    </button>
                    <button type="button" className="icon-btn-sm danger" onClick={() => void handleDeleteCategory(cat)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {cat.description && (
                  <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 10 }}>
                    {cat.description}
                  </p>
                )}
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{count} record(s)</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span className="cat-dot" style={{ background: cat.color }} />
                    {cat.color}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Budget Modal */}
      <Modal
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        title={`Set Budget — ${formatMonthLabel(selectedMonth)}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setBudgetModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="budget-form" className="btn btn-primary">
              Save Budget
            </button>
          </>
        }
      >
        <form id="budget-form" onSubmit={handleSaveBudget} className="form-stack">
          <div className="field">
            <label className="field-label">Expense Category</label>
            <select className="select" value={bCatId} onChange={(e) => setBCatId(e.target.value)}>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label">Monthly Limit ({preferences.currencySymbol})</label>
            <input
              className="input tabular-nums"
              type="number"
              min="1"
              step="0.01"
              placeholder="500.00"
              value={bLimit}
              onChange={(e) => setBLimit(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="field-label">Notes (optional)</label>
            <input
              className="input"
              placeholder="e.g., Adjusted for holiday dinners"
              value={bNotes}
              onChange={(e) => setBNotes(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'New Category'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCatModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="cat-form" className="btn btn-primary">
              {editingCat ? 'Save Changes' : 'Add Category'}
            </button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSaveCategory} className="form-stack">
          <div className="field">
            <label className="field-label">Category Name</label>
            <input
              className="input"
              placeholder="e.g., Books & Stationery"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">Type</label>
              <select
                className="select"
                value={cType}
                onChange={(e) => setCType(e.target.value as TransactionType)}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label">Icon</label>
              <select className="select" value={cIcon} onChange={(e) => setCIcon(e.target.value)}>
                {AVAILABLE_ICON_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="field-label">Palette Accent</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {CHART_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCColor(hex)}
                  aria-label={hex}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: hex,
                    border: cColor === hex ? '3px solid #292720' : '2px solid var(--bg-card)',
                    boxShadow: '0 0 0 1px var(--border-strong)',
                  }}
                />
              ))}
            </div>
          </div>
          <div className="field">
            <label className="field-label">Description (optional)</label>
            <input
              className="input"
              placeholder="Short note for what belongs here"
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
            />
          </div>
          {cError && <div className="field-error">{cError}</div>}
        </form>
      </Modal>
    </>
  );
};
