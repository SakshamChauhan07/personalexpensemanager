import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { downloadTransactionsCSV } from '../storage/backup';
import { formatDateDisplay, formatMonthLabel, PAYMENT_METHODS } from '../utils/format';

export const TransactionsPage: React.FC = () => {
  const {
    transactions,
    categories,
    categoryMap,
    formatMoney,
    preferences,
    openAddTransactionModal,
    openEditTransactionModal,
    deleteTransaction,
    requestConfirm,
  } = useApp();

  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (tx.date.length >= 7) set.add(tx.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (catFilter !== 'all' && tx.categoryId !== catFilter) return false;
        if (monthFilter !== 'all' && !tx.date.startsWith(monthFilter)) return false;
        if (methodFilter !== 'all' && tx.paymentMethod !== methodFilter) return false;
        if (q) {
          const catName = (categoryMap.get(tx.categoryId)?.name ?? '').toLowerCase();
          const hit =
            tx.title.toLowerCase().includes(q) ||
            (tx.notes ?? '').toLowerCase().includes(q) ||
            catName.includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'date_asc':
            return a.date.localeCompare(b.date);
          case 'amount_desc':
            return b.amount - a.amount;
          case 'amount_asc':
            return a.amount - b.amount;
          default:
            return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
        }
      });
  }, [transactions, typeFilter, catFilter, monthFilter, methodFilter, search, sortBy, categoryMap]);

  const totals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const t of filtered) {
      if (t.type === 'income') inc += t.amount;
      else exp += t.amount;
    }
    return { inc, exp, net: inc - exp };
  }, [filtered]);

  const handleDelete = async (id: string, title: string, amount: number) => {
    const ok = await requestConfirm({
      title: 'Delete transaction?',
      message: `Remove "${title}" (${formatMoney(amount)}) from your permanent ledger?`,
      detail: 'All balances, monthly budgets, and weekly spending charts update immediately. Undo is available briefly.',
      confirmLabel: 'Delete Entry',
    });
    if (ok) await deleteTransaction(id);
  };

  return (
    <>
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          <button
            type="button"
            className={`tab-btn ${typeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setTypeFilter('all')}
          >
            All <span className="tab-count">{transactions.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${typeFilter === 'income' ? 'active' : ''}`}
            onClick={() => setTypeFilter('income')}
          >
            <ArrowDownLeft size={14} color="#5F6F4E" />
            Income
            <span className="tab-count">{transactions.filter((t) => t.type === 'income').length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${typeFilter === 'expense' ? 'active' : ''}`}
            onClick={() => setTypeFilter('expense')}
          >
            <ArrowUpRight size={14} color="#A45E41" />
            Expenses
            <span className="tab-count">{transactions.filter((t) => t.type === 'expense').length}</span>
          </button>
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadTransactionsCSV(filtered, categories)}
            disabled={filtered.length === 0}
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => openAddTransactionModal(typeFilter === 'income' ? 'income' : 'expense')}
          >
            <Plus size={14} /> Record {typeFilter === 'income' ? 'Income' : typeFilter === 'expense' ? 'Expense' : 'Entry'}
          </button>
        </div>
      </div>

      {/* Filtered Summary Ribbon */}
      <div className="summary-ribbon">
        <div className="summary-pill">
          <span style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>Filtered Income</span>
          <strong className="amount-income">{formatMoney(totals.inc)}</strong>
        </div>
        <div className="summary-pill">
          <span style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>Filtered Expenses</span>
          <strong style={{ color: 'var(--tone-expense)', fontVariantNumeric: 'tabular-nums' }}>
            {formatMoney(totals.exp)}
          </strong>
        </div>
        <div className="summary-pill">
          <span style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>Net Cashflow</span>
          <strong className="font-display tabular-nums" style={{ fontSize: 16 }}>
            {formatMoney(totals.net, true)}
          </strong>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="card" style={{ padding: 14 }}>
        <div className="filter-bar">
          <div className="input-icon-wrap search-field">
            <Search size={15} />
            <input
              className="input"
              placeholder="Search title, category, or notes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            style={{ width: 170 }}
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
          >
            <option value="all">All months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
          <select
            className="select"
            style={{ width: 180 }}
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type})
              </option>
            ))}
          </select>
          <select
            className="select"
            style={{ width: 150 }}
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="all">All methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            className="select"
            style={{ width: 155 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          >
            <option value="date_desc">Newest first</option>
            <option value="date_asc">Oldest first</option>
            <option value="amount_desc">Highest amount</option>
            <option value="amount_asc">Lowest amount</option>
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-title">No matching records</div>
            <p className="empty-desc">
              Adjust your search filters or record a new transaction in your local ledger.
            </p>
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
                  <th>Date</th>
                  <th>Description</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th>Method</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right', width: 92 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => {
                  const cat = categoryMap.get(tx.categoryId);
                  return (
                    <tr key={tx.id}>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                        {formatDateDisplay(tx.date)}
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{tx.title}</div>
                        {tx.notes && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{tx.notes}</div>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${tx.type === 'income' ? 'badge-income' : 'badge-expense'}`}>
                          {tx.type === 'income' ? 'Income' : 'Expense'}
                        </span>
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
                          title="Edit transaction"
                          onClick={() => openEditTransactionModal(tx)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn-sm danger"
                          title="Delete transaction"
                          onClick={() => void handleDelete(tx.id, tx.title, tx.amount)}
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
      </div>
    </>
  );
};
