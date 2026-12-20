import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PaymentMethod, TransactionType } from '../types';
import { PAYMENT_METHODS, todayISO } from '../utils/format';
import { Modal } from './Modal';

export const TransactionModal: React.FC = () => {
  const {
    quickTxOpen,
    quickTxDefaultType,
    editingTransaction,
    closeTransactionModal,
    categories,
    addTransaction,
    updateTransaction,
    preferences,
  } = useApp();

  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const matchingCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  useEffect(() => {
    if (!quickTxOpen) return;
    setError(null);
    if (editingTransaction) {
      setType(editingTransaction.type);
      setTitle(editingTransaction.title);
      setAmount(String(editingTransaction.amount));
      setCategoryId(editingTransaction.categoryId);
      setDate(editingTransaction.date);
      setPaymentMethod(editingTransaction.paymentMethod);
      setNotes(editingTransaction.notes ?? '');
    } else {
      setType(quickTxDefaultType);
      setTitle('');
      setAmount('');
      const firstMatch = categories.find((c) => c.type === quickTxDefaultType);
      setCategoryId(firstMatch?.id ?? '');
      setDate(todayISO());
      setPaymentMethod('Card');
      setNotes('');
    }
  }, [quickTxOpen, editingTransaction, quickTxDefaultType, categories]);

  // Keep category aligned when switching income/expense
  useEffect(() => {
    if (!quickTxOpen) return;
    if (!matchingCategories.some((c) => c.id === categoryId)) {
      setCategoryId(matchingCategories[0]?.id ?? '');
    }
  }, [type, matchingCategories, categoryId, quickTxOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amount);
    if (!title.trim()) {
      setError('Please enter a description or title.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    if (!date) {
      setError('Please choose a transaction date.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (editingTransaction) {
        await updateTransaction({
          ...editingTransaction,
          title: title.trim(),
          type,
          amount: Math.round(parsedAmount * 100) / 100,
          categoryId,
          date,
          paymentMethod,
          notes: notes.trim() || undefined,
        });
      } else {
        await addTransaction({
          title: title.trim(),
          type,
          amount: Math.round(parsedAmount * 100) / 100,
          categoryId,
          date,
          paymentMethod,
          notes: notes.trim() || undefined,
        });
      }
      closeTransactionModal();
    } catch {
      setError('Failed to save to browser storage. Please check storage warnings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={quickTxOpen}
      onClose={closeTransactionModal}
      title={editingTransaction ? 'Edit Transaction' : 'Record Transaction'}
      subtitle={
        editingTransaction
          ? 'Updates this existing record in IndexedDB without creating duplicates.'
          : 'Saved permanently in your browser ledger.'
      }
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={closeTransactionModal}>
            Cancel
          </button>
          <button
            type="submit"
            form="tx-form"
            className="btn btn-primary"
            disabled={saving}
          >
            {saving ? 'Saving…' : editingTransaction ? 'Save Changes' : 'Add Entry'}
          </button>
        </>
      }
    >
      <form id="tx-form" onSubmit={handleSubmit} className="form-stack">
        <div className="type-toggle">
          <button
            type="button"
            className={type === 'expense' ? 'active expense' : ''}
            onClick={() => setType('expense')}
          >
            <ArrowUpRight size={16} /> Expense
          </button>
          <button
            type="button"
            className={type === 'income' ? 'active income' : ''}
            onClick={() => setType('income')}
          >
            <ArrowDownLeft size={16} /> Income
          </button>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="tx-title">Title</label>
          <input
            id="tx-title"
            className="input"
            placeholder={type === 'income' ? 'e.g., Monthly Salary' : 'e.g., Morning Groceries'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="tx-amount">
              Amount ({preferences.currencySymbol})
            </label>
            <input
              id="tx-amount"
              className="input tabular-nums"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="tx-date">Date</label>
            <input
              id="tx-date"
              className="input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="tx-cat">Category</label>
            <select
              id="tx-cat"
              className="select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {matchingCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="tx-method">Payment Method</label>
            <select
              id="tx-method"
              className="select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="tx-notes">Notes (optional)</label>
          <textarea
            id="tx-notes"
            className="textarea"
            placeholder="Receipt details, context, or memo…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {error && <div className="field-error">{error}</div>}
      </form>
    </Modal>
  );
};
