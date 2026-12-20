import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDrive,
  RefreshCw,
  Shield,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { requestPersistentStorage } from '../storage/db';
import { BackupValidationResult, validateBackupJSON } from '../storage/backup';
import { CURRENCY_OPTIONS, formatBytes, formatDateTime } from '../utils/format';
import { Modal } from '../components/Modal';

export const SettingsPage: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    uiPrefs,
    setThemeVariant,
    toggleSidebar,
    transactions,
    categories,
    monthlyBudgets,
    weeklySpending,
    goals,
    savingsGoals,
    notifications,
    storageHealth,
    refreshStorageHealth,
    exportBackup,
    importBackup,
    notify,
  } = useApp();

  const [displayName, setDisplayName] = useState(preferences.displayName);
  const [currencyCode, setCurrencyCode] = useState(preferences.currencyCode);
  const [monthlyTarget, setMonthlyTarget] = useState(String(preferences.monthlyBudgetTarget));
  const [weeklyTarget, setWeeklyTarget] = useState(String(preferences.weeklySpendingTarget));
  const [fiscalDay, setFiscalDay] = useState(String(preferences.fiscalMonthStartDay));
  const [saving, setSaving] = useState(false);

  // Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [validation, setValidation] = useState<BackupValidationResult | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    setDisplayName(preferences.displayName);
    setCurrencyCode(preferences.currencyCode);
    setMonthlyTarget(String(preferences.monthlyBudgetTarget));
    setWeeklyTarget(String(preferences.weeklySpendingTarget));
    setFiscalDay(String(preferences.fiscalMonthStartDay));
  }, [preferences]);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    const cur = CURRENCY_OPTIONS.find((c) => c.code === currencyCode) ?? CURRENCY_OPTIONS[0];
    setSaving(true);
    try {
      await updatePreferences({
        displayName: displayName.trim() || 'Friend',
        currencyCode: cur.code,
        currencySymbol: cur.symbol,
        monthlyBudgetTarget: Math.max(0, Number(monthlyTarget) || 0),
        weeklySpendingTarget: Math.max(0, Number(weeklyTarget) || 0),
        fiscalMonthStartDay: Math.min(28, Math.max(1, Math.round(Number(fiscalDay) || 1))),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = validateBackupJSON(text);
      setValidation(result);
      setImportMode('merge');
      setConfirmReplace(false);
      setImportModalOpen(true);
    } catch {
      setValidation({
        ok: false,
        errors: ['Could not read the selected file. Please try again.'],
        warnings: [],
      });
      setImportModalOpen(true);
    }
  };

  const handleExecuteImport = async () => {
    if (!validation?.ok || !validation.backup) return;
    if (importMode === 'replace' && !confirmReplace) return;
    setImporting(true);
    try {
      await importBackup(validation.backup, importMode);
      setImportModalOpen(false);
      setValidation(null);
    } finally {
      setImporting(false);
    }
  };

  const handleRequestPersist = async () => {
    const granted = await requestPersistentStorage();
    await refreshStorageHealth();
    notify(
      granted
        ? 'Persistent browser storage granted.'
        : 'Browser kept standard storage mode (you can still export JSON backups anytime).',
      granted ? 'success' : 'neutral'
    );
  };

  const usagePct =
    storageHealth.usageBytes && storageHealth.quotaBytes
      ? Math.min(100, (storageHealth.usageBytes / storageHealth.quotaBytes) * 100)
      : 0;

  return (
    <>
      {/* Local-Only Transparency Notice */}
      <div className="banner" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}>
        <div className="banner-content">
          <Shield size={19} color="#BE905A" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong className="font-display" style={{ fontSize: 15 }}>
              Browser-Only Persistence Notice
            </strong>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
              Impr0vo runs 100% in your browser without servers, cloud accounts, or external databases.
              All records live inside this browser and device’s IndexedDB storage and do{' '}
              <strong style={{ color: 'var(--text-main)' }}>not</strong> automatically synchronize across other devices or browsers.
              Export a JSON backup periodically to keep a portable copy.
            </p>
          </div>
        </div>
      </div>

      <div className="grid-1-1">
        {/* User Preferences (IndexedDB) */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Profile &amp; Ledger Preferences</h3>
              <p className="card-subtitle">Saved permanently in IndexedDB</p>
            </div>
          </div>
          <form onSubmit={handleSavePrefs} className="form-stack">
            <div className="field">
              <label className="field-label">Display Name</label>
              <input
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label">Currency</label>
                <select
                  className="select"
                  value={currencyCode}
                  onChange={(e) => setCurrencyCode(e.target.value)}
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Fiscal Month Start Day</label>
                <input
                  className="input tabular-nums"
                  type="number"
                  min="1"
                  max="28"
                  value={fiscalDay}
                  onChange={(e) => setFiscalDay(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label">Monthly Spending Target ({preferences.currencySymbol})</label>
                <input
                  className="input tabular-nums"
                  type="number"
                  min="0"
                  step="10"
                  value={monthlyTarget}
                  onChange={(e) => setMonthlyTarget(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label">Weekly Spending Target ({preferences.currencySymbol})</label>
                <input
                  className="input tabular-nums"
                  type="number"
                  min="0"
                  step="10"
                  value={weeklyTarget}
                  onChange={(e) => setWeeklyTarget(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
              <div>
                <div style={{ fontWeight: 500, fontSize: 13.5 }}>Show Decimal Cents</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Display values like $120.50 vs $121</div>
              </div>
              <button
                type="button"
                className={`switch ${preferences.showDecimals ? 'on' : ''}`}
                aria-label="Toggle decimals"
                onClick={() => void updatePreferences({ showDecimals: !preferences.showDecimals })}
              >
                <span className="switch-knob" />
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 500, fontSize: 13.5 }}>Compact Ledger Tables</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Tighter row padding for long lists</div>
              </div>
              <button
                type="button"
                className={`switch ${preferences.compactTables ? 'on' : ''}`}
                aria-label="Toggle compact tables"
                onClick={() => void updatePreferences({ compactTables: !preferences.compactTables })}
              >
                <span className="switch-knob" />
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 6 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save Preferences'}
              </button>
            </div>
          </form>
        </div>

        {/* Backup & Restore */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h3 className="card-title">Backup &amp; Restore</h3>
              <p className="card-subtitle">Portable JSON export with full validation on import</p>
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              fontSize: 13,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Last Backup Exported</span>
              <strong>
                {preferences.lastBackupAt ? formatDateTime(preferences.lastBackupAt) : 'Not exported yet'}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Total Records in Backup</span>
              <strong className="tabular-nums">
                {transactions.length +
                  categories.length +
                  monthlyBudgets.length +
                  weeklySpending.length +
                  goals.length +
                  savingsGoals.length +
                  notifications.length}
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={() => void exportBackup()}>
              <Download size={16} /> Export Full Backup (JSON)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} /> Import Backup (JSON)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => void handleFileChange(e)}
            />
          </div>

          <div className="divider" />

          {/* UI Preferences stored in LocalStorage */}
          <div>
            <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 8 }}>
              Interface Preferences <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>(LocalStorage)</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13 }}>Surface Warmth</span>
                <div className="tabs">
                  <button
                    type="button"
                    className={`tab-btn ${uiPrefs.themeVariant === 'classic' ? 'active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: 12 }}
                    onClick={() => setThemeVariant('classic')}
                  >
                    Soft Cream
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${uiPrefs.themeVariant === 'linen' ? 'active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: 12 }}
                    onClick={() => setThemeVariant('linen')}
                  >
                    Warm Linen
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13 }}>Collapsed Sidebar</span>
                <button
                  type="button"
                  className={`switch ${uiPrefs.sidebarCollapsed ? 'on' : ''}`}
                  aria-label="Toggle collapsed sidebar"
                  onClick={toggleSidebar}
                >
                  <span className="switch-knob" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Storage Health & Record Counts */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <HardDrive size={18} color="#BE905A" /> IndexedDB Storage Health
            </h3>
            <p className="card-subtitle">
              Database <code>impr0vo_db</code> (schema v1) — never automatically cleared on init or updates
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void refreshStorageHealth()}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleRequestPersist()}>
              <Shield size={14} /> Request Persistent Mode
            </button>
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
            <span>
              Status:{' '}
              <strong style={{ color: storageHealth.available ? 'var(--tone-income)' : 'var(--tone-expense)' }}>
                {storageHealth.available ? 'Available & Healthy' : 'Unavailable'}
              </strong>
              {storageHealth.persisted ? ' · Persistent storage granted' : ''}
            </span>
            <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {storageHealth.usageBytes !== undefined && storageHealth.quotaBytes !== undefined
                ? `${formatBytes(storageHealth.usageBytes)} used of ${formatBytes(storageHealth.quotaBytes)}`
                : 'Quota estimate unavailable in this browser'}
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${Math.max(usagePct, storageHealth.available ? 2 : 0)}%` }} />
          </div>
        </div>

        <div className="grid-3">
          {[
            { label: 'Transactions', count: transactions.length },
            { label: 'Categories', count: categories.length },
            { label: 'Monthly Budgets', count: monthlyBudgets.length },
            { label: 'Weekly Snapshots', count: weeklySpending.length },
            { label: 'Personal Goals (+ History)', count: goals.length },
            { label: 'Savings Goals', count: savingsGoals.length },
            { label: 'Notifications', count: notifications.length },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{item.label}</span>
              <strong className="font-display tabular-nums" style={{ fontSize: 18 }}>
                {item.count}
              </strong>
            </div>
          ))}
        </div>
      </div>

      {/* Import Validation & Restore Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        wide
        title={validation?.ok ? 'Review & Restore Backup' : 'Invalid Backup File'}
        subtitle={
          validation?.ok
            ? `Exported on ${formatDateTime(validation.backup!.exportedAt)} · Schema v${validation.backup!.schemaVersion}`
            : 'No existing data was modified.'
        }
        footer={
          validation?.ok ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setImportModalOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className={importMode === 'replace' ? 'btn btn-danger' : 'btn btn-primary'}
                disabled={importing || (importMode === 'replace' && !confirmReplace)}
                onClick={() => void handleExecuteImport()}
              >
                {importing
                  ? 'Restoring…'
                  : importMode === 'merge'
                    ? 'Merge Into Existing Data'
                    : 'Replace & Restore Backup'}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={() => setImportModalOpen(false)}>
              Close
            </button>
          )
        }
      >
        {!validation?.ok ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="banner danger">
              <div className="banner-content">
                <AlertTriangle size={18} color="#A45E41" />
                <div>
                  <strong>Validation Failed</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13 }}>
                    {validation?.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Your current IndexedDB records remain completely untouched. Please select an unmodified Impr0vo JSON backup file.
            </p>
          </div>
        ) : (
          <div className="form-stack">
            <div className="banner" style={{ background: 'var(--tone-income-bg)', borderColor: 'var(--tone-income-border)' }}>
              <div className="banner-content">
                <CheckCircle2 size={18} color="#5F6F4E" />
                <span style={{ fontSize: 13 }}>
                  Backup structure validated successfully. Choose how you would like to restore it below.
                </span>
              </div>
            </div>

            {validation.warnings.length > 0 && (
              <div className="banner">
                <div className="banner-content">
                  <AlertTriangle size={16} color="#9C6F38" />
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5 }}>
                    {validation.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <div className="grid-3">
              {[
                ['Transactions', validation.backup!.recordCounts.transactions],
                ['Categories', validation.backup!.recordCounts.categories],
                ['Monthly Budgets', validation.backup!.recordCounts.monthlyBudgets],
                ['Personal Goals', validation.backup!.recordCounts.goals],
                ['Savings Goals', validation.backup!.recordCounts.savingsGoals],
                ['Notifications', validation.backup!.recordCounts.notifications],
              ].map(([label, count]) => (
                <div
                  key={String(label)}
                  style={{
                    padding: '10px 12px',
                    background: 'var(--bg-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 13,
                  }}
                >
                  <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>

            <div className="form-grid-2">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                style={{
                  textAlign: 'left',
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: importMode === 'merge' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                  border: `1.5px solid ${importMode === 'merge' ? 'var(--accent-primary)' : 'var(--border)'}`,
                }}
              >
                <div style={{ fontWeight: 600 }}>Merge (Recommended)</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                  Keeps all existing records untouched and only adds missing IDs from the backup.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setImportMode('replace')}
                style={{
                  textAlign: 'left',
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: importMode === 'replace' ? 'var(--tone-expense-bg)' : 'var(--bg-subtle)',
                  border: `1.5px solid ${importMode === 'replace' ? 'var(--tone-expense)' : 'var(--border)'}`,
                }}
              >
                <div style={{ fontWeight: 600 }}>Replace Current Data</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                  Restores the exact backup snapshot, replacing what is currently in this browser.
                </div>
              </button>
            </div>

            {importMode === 'replace' && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--tone-expense-bg)',
                  border: '1px solid var(--tone-expense-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 12.5 }}>Save a copy of your current data before replacing:</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void exportBackup()}>
                    <Download size={13} /> Export Current First
                  </button>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={confirmReplace}
                    onChange={(e) => setConfirmReplace(e.target.checked)}
                  />
                  I understand this will replace my current browser data with the backup file.
                </label>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
};
