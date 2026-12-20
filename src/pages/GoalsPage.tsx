import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GoalKind, PersonalGoal, SavingsGoal } from '../types';
import {
  CHART_PALETTE,
  daysRemaining,
  formatDateDisplay,
  formatDateTime,
  shiftDaysISO,
  todayISO,
} from '../utils/format';
import { Modal } from '../components/Modal';

export const GoalsPage: React.FC = () => {
  const {
    goals,
    savingsGoals,
    preferences,
    formatMoney,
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
    requestConfirm,
  } = useApp();

  const [tab, setTab] = useState<'personal' | 'savings' | 'history'>('personal');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'completed' | 'failed'>('all');

  // Personal Goal modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<PersonalGoal | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gKind, setGKind] = useState<GoalKind>('personal');
  const [gCat, setGCat] = useState('Growth');
  const [gTarget, setGTarget] = useState('10');
  const [gCurrent, setGCurrent] = useState('0');
  const [gUnit, setGUnit] = useState('units');
  const [gDeadline, setGDeadline] = useState(shiftDaysISO(todayISO(), 30));
  const [gPriority, setGPriority] = useState<PersonalGoal['priority']>('medium');

  // Log progress modal
  const [progressGoal, setProgressGoal] = useState<PersonalGoal | null>(null);
  const [pAmount, setPAmount] = useState('1');
  const [pMode, setPMode] = useState<'add' | 'set'>('add');
  const [pNote, setPNote] = useState('');

  // History timeline modal
  const [timelineGoal, setTimelineGoal] = useState<PersonalGoal | null>(null);

  // Savings Goal modal
  const [savModalOpen, setSavModalOpen] = useState(false);
  const [editingSav, setEditingSav] = useState<SavingsGoal | null>(null);
  const [sTitle, setSTitle] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sTarget, setSTarget] = useState('1000');
  const [sCurrent, setSCurrent] = useState('0');
  const [sDeadline, setSDeadline] = useState(shiftDaysISO(todayISO(), 180));
  const [sCat, setSCat] = useState('Security');
  const [sColor, setSColor] = useState('#BE905A');

  // Savings contribution modal
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [cAmount, setCAmount] = useState('');
  const [cDate, setCDate] = useState(todayISO());
  const [cNote, setCNote] = useState('');

  const activeGoals = useMemo(() => goals.filter((g) => g.status === 'active'), [goals]);
  const completedGoals = useMemo(() => goals.filter((g) => g.status === 'completed'), [goals]);
  const failedGoals = useMemo(() => goals.filter((g) => g.status === 'failed'), [goals]);

  const activeSavings = useMemo(() => savingsGoals.filter((s) => s.status === 'active'), [savingsGoals]);
  const archivedSavings = useMemo(() => savingsGoals.filter((s) => s.status !== 'active'), [savingsGoals]);

  const historyItems = useMemo(() => {
    const pItems = [...completedGoals, ...failedGoals].filter(
      (g) => historyFilter === 'all' || g.status === historyFilter
    );
    const sItems = archivedSavings.filter(
      (s) => historyFilter === 'all' || s.status === historyFilter
    );
    return { pItems, sItems };
  }, [completedGoals, failedGoals, archivedSavings, historyFilter]);

  const totalSavedAll = useMemo(
    () => savingsGoals.reduce((sum, s) => sum + s.currentAmount, 0),
    [savingsGoals]
  );

  // Open Personal Goal modal
  const openAddGoal = () => {
    setEditingGoal(null);
    setGTitle('');
    setGDesc('');
    setGKind('personal');
    setGCat('Growth');
    setGTarget('10');
    setGCurrent('0');
    setGUnit('sessions');
    setGDeadline(shiftDaysISO(todayISO(), 30));
    setGPriority('medium');
    setGoalModalOpen(true);
  };

  const openEditGoal = (g: PersonalGoal) => {
    setEditingGoal(g);
    setGTitle(g.title);
    setGDesc(g.description ?? '');
    setGKind(g.kind);
    setGCat(g.category);
    setGTarget(String(g.targetValue));
    setGCurrent(String(g.currentValue));
    setGUnit(g.unit);
    setGDeadline(g.deadline.slice(0, 10));
    setGPriority(g.priority);
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(gTarget);
    const current = Number(gCurrent);
    if (!gTitle.trim() || !Number.isFinite(target) || target <= 0) return;

    if (editingGoal) {
      await updateGoal(
        {
          ...editingGoal,
          title: gTitle.trim(),
          description: gDesc.trim() || undefined,
          kind: gKind,
          category: gCat.trim() || 'Personal',
          targetValue: target,
          currentValue: Math.max(0, Number.isFinite(current) ? current : 0),
          unit: gUnit.trim() || 'units',
          deadline: gDeadline,
          priority: gPriority,
        },
        'Updated goal details.'
      );
    } else {
      await addGoal({
        title: gTitle.trim(),
        description: gDesc.trim() || undefined,
        kind: gKind,
        category: gCat.trim() || 'Personal',
        targetValue: target,
        currentValue: Math.max(0, Number.isFinite(current) ? current : 0),
        unit: gUnit.trim() || 'units',
        startDate: todayISO(),
        deadline: gDeadline,
        priority: gPriority,
      });
    }
    setGoalModalOpen(false);
  };

  const handleLogProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!progressGoal) return;
    const val = Number(pAmount);
    if (!Number.isFinite(val) || val < 0) return;
    await logGoalProgress(progressGoal.id, val, pMode, pNote);
    setProgressGoal(null);
  };

  // Savings handlers
  const openAddSavings = () => {
    setEditingSav(null);
    setSTitle('');
    setSDesc('');
    setSTarget('2000');
    setSCurrent('0');
    setSDeadline(shiftDaysISO(todayISO(), 180));
    setSCat('Security');
    setSColor('#BE905A');
    setSavModalOpen(true);
  };

  const openEditSavings = (s: SavingsGoal) => {
    setEditingSav(s);
    setSTitle(s.title);
    setSDesc(s.description ?? '');
    setSTarget(String(s.targetAmount));
    setSCurrent(String(s.currentAmount));
    setSDeadline(s.deadline.slice(0, 10));
    setSCat(s.category);
    setSColor(s.color);
    setSavModalOpen(true);
  };

  const handleSaveSavings = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(sTarget);
    const current = Number(sCurrent);
    if (!sTitle.trim() || !Number.isFinite(target) || target <= 0) return;

    if (editingSav) {
      await updateSavingsGoal({
        ...editingSav,
        title: sTitle.trim(),
        description: sDesc.trim() || undefined,
        targetAmount: target,
        deadline: sDeadline,
        category: sCat.trim() || 'Savings',
        color: sColor,
      });
    } else {
      await addSavingsGoal({
        title: sTitle.trim(),
        description: sDesc.trim() || undefined,
        targetAmount: target,
        currentAmount: Math.max(0, Number.isFinite(current) ? current : 0),
        deadline: sDeadline,
        category: sCat.trim() || 'Savings',
        color: sColor,
      });
    }
    setSavModalOpen(false);
  };

  const handleAddContrib = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const val = Number(cAmount);
    if (!Number.isFinite(val) || val <= 0) return;
    await addSavingsContribution(contribGoal.id, Math.round(val * 100) / 100, cDate, cNote.trim() || undefined);
    setContribGoal(null);
  };

  const confirmDeleteGoal = async (g: PersonalGoal) => {
    const ok = await requestConfirm({
      title: 'Delete goal record?',
      message: `Delete "${g.title}" and its history timeline?`,
      detail: 'Usually it is better to mark expired goals as Failed so they stay in your reflection history. Undo is available right after deleting.',
      confirmLabel: 'Delete Goal',
    });
    if (ok) await deleteGoal(g.id);
  };

  const confirmDeleteSavings = async (s: SavingsGoal) => {
    const ok = await requestConfirm({
      title: 'Delete savings goal?',
      message: `Delete "${s.title}" (${formatMoney(s.currentAmount)} recorded)?`,
      detail: 'This does not delete any ledger transactions. Undo is available right after deleting.',
      confirmLabel: 'Delete Savings Goal',
    });
    if (ok) await deleteSavingsGoal(s.id);
  };

  return (
    <>
      <div className="section-toolbar">
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'personal' ? 'active' : ''}`}
            onClick={() => setTab('personal')}
          >
            <Target size={14} />
            Personal Goals <span className="tab-count">{activeGoals.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'savings' ? 'active' : ''}`}
            onClick={() => setTab('savings')}
          >
            <PiggyBank size={14} />
            Savings Goals <span className="tab-count">{activeSavings.length}</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            <History size={14} />
            Completed &amp; Failed
            <span className="tab-count">
              {completedGoals.length + failedGoals.length + archivedSavings.length}
            </span>
          </button>
        </div>

        <div className="toolbar-actions">
          {tab === 'savings' ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={openAddSavings}>
              <Plus size={14} /> New Savings Goal
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={openAddGoal}>
              <Plus size={14} /> New Personal Goal
            </button>
          )}
        </div>
      </div>

      {/* Summary ribbon */}
      <div className="summary-ribbon">
        <div className="summary-pill">
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Active Personal Goals</span>
          <strong className="font-display" style={{ fontSize: 18 }}>{activeGoals.length}</strong>
        </div>
        <div className="summary-pill">
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Total Savings Reserves</span>
          <strong className="font-display tabular-nums" style={{ fontSize: 18, color: 'var(--accent-primary-hover)' }}>
            {formatMoney(totalSavedAll)}
          </strong>
        </div>
        <div className="summary-pill">
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Saved History (Done / Failed)</span>
          <strong className="font-display tabular-nums" style={{ fontSize: 18 }}>
            {completedGoals.length} / {failedGoals.length}
          </strong>
        </div>
      </div>

      {/* TAB 1: Active Personal Goals */}
      {tab === 'personal' && (
        activeGoals.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <div className="empty-icon"><Target size={22} /></div>
              <div className="empty-title">No active personal goals</div>
              <p className="empty-desc">
                Create a goal, habit, or milestone. Completed and expired goals remain permanently saved in your History archive.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={openAddGoal}>
                <Plus size={14} /> Create First Goal
              </button>
            </div>
          </div>
        ) : (
          <div className="grid-1-1">
            {activeGoals.map((g) => {
              const pct = g.targetValue > 0 ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100)) : 0;
              const left = daysRemaining(g.deadline);
              return (
                <div key={g.id} className="card card-interactive" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <span className="badge badge-gold">{g.category}</span>
                        <span className="badge" style={{ textTransform: 'capitalize' }}>{g.priority} priority</span>
                      </div>
                      <h3 className="card-title" style={{ marginTop: 8 }}>{g.title}</h3>
                      {g.description && (
                        <p className="card-subtitle" style={{ marginTop: 4 }}>{g.description}</p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button
                        type="button"
                        className="icon-btn-sm"
                        title="History timeline"
                        onClick={() => setTimelineGoal(g)}
                      >
                        <History size={14} />
                      </button>
                      <button type="button" className="icon-btn-sm" title="Edit" onClick={() => openEditGoal(g)}>
                        <Pencil size={14} />
                      </button>
                      <button type="button" className="icon-btn-sm danger" title="Delete" onClick={() => void confirmDeleteGoal(g)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                      <span className="tabular-nums">
                        <strong>{g.currentValue}</strong> / {g.targetValue} {g.unit}
                      </span>
                      <strong style={{ color: 'var(--accent-primary-hover)' }}>{pct}%</strong>
                    </div>
                    <div className="progress-track tall">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)', flexWrap: 'wrap', gap: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={13} />
                      Due {formatDateDisplay(g.deadline)} ({left >= 0 ? `${left}d left` : 'overdue'})
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setProgressGoal(g);
                          setPAmount('1');
                          setPMode('add');
                          setPNote('');
                        }}
                      >
                        Log Progress
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        title="Mark completed"
                        onClick={() => void markGoalStatus(g.id, 'completed')}
                      >
                        <CheckCircle2 size={14} color="#5F6F4E" /> Done
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 2: Savings Goals */}
      {tab === 'savings' && (
        activeSavings.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <div className="empty-icon"><PiggyBank size={22} /></div>
              <div className="empty-title">No active savings goals</div>
              <p className="empty-desc">Set up an emergency fund, travel reserve, or milestone purchase goal.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={openAddSavings}>
                <Plus size={14} /> Add Savings Goal
              </button>
            </div>
          </div>
        ) : (
          <div className="grid-1-1">
            {activeSavings.map((s) => {
              const pct = s.targetAmount > 0 ? Math.min(100, Math.round((s.currentAmount / s.targetAmount) * 100)) : 0;
              const remaining = Math.max(0, s.targetAmount - s.currentAmount);
              return (
                <div key={s.id} className="card card-interactive" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <span className="badge badge-gold">{s.category}</span>
                      <h3 className="card-title" style={{ marginTop: 8 }}>{s.title}</h3>
                      {s.description && (
                        <p className="card-subtitle" style={{ marginTop: 3 }}>{s.description}</p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button type="button" className="icon-btn-sm" onClick={() => openEditSavings(s)}>
                        <Pencil size={14} />
                      </button>
                      <button type="button" className="icon-btn-sm danger" onClick={() => void confirmDeleteSavings(s)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                      <span className="font-display tabular-nums" style={{ fontSize: 22, fontWeight: 600 }}>
                        {formatMoney(s.currentAmount)}
                      </span>
                      <span className="tabular-nums" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        of {formatMoney(s.targetAmount)} ({pct}%)
                      </span>
                    </div>
                    <div className="progress-track tall">
                      <div className="progress-fill" style={{ width: `${pct}%`, background: s.color }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                      <span>{formatMoney(remaining)} remaining</span>
                      <span>Target: {formatDateDisplay(s.deadline)}</span>
                    </div>
                  </div>

                  {s.contributions.length > 0 && (
                    <div
                      style={{
                        borderTop: '1px solid var(--border)',
                        paddingTop: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                      }}
                    >
                      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)' }}>
                        Recent Contributions
                      </div>
                      {s.contributions.slice(0, 3).map((c) => (
                        <div
                          key={c.id}
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}
                        >
                          <span style={{ color: 'var(--text-secondary)' }}>
                            {formatDateDisplay(c.date)} {c.note ? `· ${c.note}` : ''}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <strong className="amount-income">+{formatMoney(c.amount)}</strong>
                            <button
                              type="button"
                              className="icon-btn-sm danger"
                              style={{ width: 24, height: 24 }}
                              title="Remove contribution"
                              onClick={async () => {
                                const ok = await requestConfirm({
                                  title: 'Remove contribution?',
                                  message: `Remove ${formatMoney(c.amount)} recorded on ${formatDateDisplay(c.date)}?`,
                                  detail: 'Undo is available immediately.',
                                  confirmLabel: 'Remove',
                                });
                                if (ok) await deleteSavingsContribution(s.id, c.id);
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setContribGoal(s);
                        setCAmount('');
                        setCDate(todayISO());
                        setCNote('');
                      }}
                    >
                      <Plus size={14} /> Add Funds
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => void markSavingsGoalStatus(s.id, 'completed')}
                    >
                      <CheckCircle2 size={14} color="#5F6F4E" /> Complete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 3: History Archive (Completed & Failed Goals permanently preserved) */}
      {tab === 'history' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div className="tabs">
              {(['all', 'completed', 'failed'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`tab-btn ${historyFilter === f ? 'active' : ''}`}
                  onClick={() => setHistoryFilter(f)}
                  style={{ textTransform: 'capitalize' }}
                >
                  {f}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Completed and expired goals remain permanently saved in IndexedDB.
            </span>
          </div>

          {historyItems.pItems.length === 0 && historyItems.sItems.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <div className="empty-icon"><History size={22} /></div>
                <div className="empty-title">No archived goals match this filter</div>
                <p className="empty-desc">
                  As you complete goals or pass deadlines, every record stays safely preserved here.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid-1-1">
              {historyItems.pItems.map((g) => (
                <div key={g.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <span className={`badge ${g.status === 'completed' ? 'badge-income' : 'badge-expense'}`}>
                      {g.status === 'completed' ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                      {g.status === 'completed' ? 'Completed Goal' : 'Failed / Expired Goal'}
                    </span>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button type="button" className="icon-btn-sm" title="View timeline" onClick={() => setTimelineGoal(g)}>
                        <History size={14} />
                      </button>
                      <button type="button" className="icon-btn-sm" title="Reopen goal" onClick={() => void markGoalStatus(g.id, 'active', 'Reopened from history archive.')}>
                        <RotateCcw size={14} />
                      </button>
                      <button type="button" className="icon-btn-sm danger" title="Delete permanently" onClick={() => void confirmDeleteGoal(g)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <h3 className="card-title" style={{ marginTop: 10 }}>{g.title}</h3>
                  {g.description && <p className="card-subtitle" style={{ marginTop: 4 }}>{g.description}</p>}
                  <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Final: <strong>{g.currentValue} / {g.targetValue} {g.unit}</strong></span>
                    <span>
                      {g.status === 'completed' && g.completedAt
                        ? `Completed ${formatDateDisplay(g.completedAt.slice(0, 10))}`
                        : `Expired ${formatDateDisplay(g.deadline)}`}
                    </span>
                  </div>
                </div>
              ))}

              {historyItems.sItems.map((s) => (
                <div key={s.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <span className={`badge ${s.status === 'completed' ? 'badge-income' : 'badge-expense'}`}>
                      {s.status === 'completed' ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                      {s.status === 'completed' ? 'Completed Savings' : 'Expired Savings'}
                    </span>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button type="button" className="icon-btn-sm" title="Reopen" onClick={() => void markSavingsGoalStatus(s.id, 'active')}>
                        <RotateCcw size={14} />
                      </button>
                      <button type="button" className="icon-btn-sm danger" onClick={() => void confirmDeleteSavings(s)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <h3 className="card-title" style={{ marginTop: 10 }}>{s.title}</h3>
                  <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                    <span className="tabular-nums">
                      Saved: <strong>{formatMoney(s.currentAmount)}</strong> / {formatMoney(s.targetAmount)}
                    </span>
                    <span>Deadline: {formatDateDisplay(s.deadline)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Personal Goal Create/Edit Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Personal Goal' : 'New Personal Goal'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setGoalModalOpen(false)}>Cancel</button>
            <button type="submit" form="goal-form" className="btn btn-primary">
              {editingGoal ? 'Save Changes' : 'Create Goal'}
            </button>
          </>
        }
      >
        <form id="goal-form" onSubmit={handleSaveGoal} className="form-stack">
          <div className="field">
            <label className="field-label">Goal Title</label>
            <input className="input" value={gTitle} onChange={(e) => setGTitle(e.target.value)} placeholder="e.g., Read 12 Finance Books" required />
          </div>
          <div className="field">
            <label className="field-label">Description (optional)</label>
            <textarea className="textarea" value={gDesc} onChange={(e) => setGDesc(e.target.value)} placeholder="Why this goal matters to you…" />
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">Type</label>
              <select className="select" value={gKind} onChange={(e) => setGKind(e.target.value as GoalKind)}>
                <option value="personal">Personal</option>
                <option value="habit">Habit</option>
                <option value="milestone">Milestone</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label">Category</label>
              <input className="input" value={gCat} onChange={(e) => setGCat(e.target.value)} />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">Target Value</label>
              <input className="input tabular-nums" type="number" min="1" step="any" value={gTarget} onChange={(e) => setGTarget(e.target.value)} required />
            </div>
            <div className="field">
              <label className="field-label">Current Progress</label>
              <input className="input tabular-nums" type="number" min="0" step="any" value={gCurrent} onChange={(e) => setGCurrent(e.target.value)} />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">Unit</label>
              <input className="input" value={gUnit} onChange={(e) => setGUnit(e.target.value)} placeholder="books, days, km…" />
            </div>
            <div className="field">
              <label className="field-label">Deadline</label>
              <input className="input" type="date" value={gDeadline} onChange={(e) => setGDeadline(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label className="field-label">Priority</label>
            <select className="select" value={gPriority} onChange={(e) => setGPriority(e.target.value as PersonalGoal['priority'])}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Log Progress Modal */}
      <Modal
        open={Boolean(progressGoal)}
        onClose={() => setProgressGoal(null)}
        title={`Log Progress — ${progressGoal?.title ?? ''}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setProgressGoal(null)}>Cancel</button>
            <button type="submit" form="progress-form" className="btn btn-primary">Save Progress</button>
          </>
        }
      >
        <form id="progress-form" onSubmit={handleLogProgress} className="form-stack">
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">Update Mode</label>
              <select className="select" value={pMode} onChange={(e) => setPMode(e.target.value as 'add' | 'set')}>
                <option value="add">Add to current ({progressGoal?.currentValue})</option>
                <option value="set">Set exact value</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label">Value ({progressGoal?.unit})</label>
              <input className="input tabular-nums" type="number" min="0" step="any" value={pAmount} onChange={(e) => setPAmount(e.target.value)} required autoFocus />
            </div>
          </div>
          <div className="field">
            <label className="field-label">Journal Note (optional)</label>
            <input className="input" value={pNote} onChange={(e) => setPNote(e.target.value)} placeholder="What did you accomplish?" />
          </div>
        </form>
      </Modal>

      {/* Goal Timeline Modal */}
      <Modal
        open={Boolean(timelineGoal)}
        onClose={() => setTimelineGoal(null)}
        title={timelineGoal?.title ?? 'Goal History'}
        subtitle="Permanent event log stored inside IndexedDB."
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setTimelineGoal(null)}>
            Close
          </button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(timelineGoal?.history ?? []).slice().reverse().map((ev) => (
            <div
              key={ev.id}
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <strong style={{ textTransform: 'capitalize', color: 'var(--accent-primary-hover)' }}>{ev.event}</strong>
                <span style={{ color: 'var(--text-secondary)' }}>{formatDateTime(ev.timestamp)}</span>
              </div>
              <p style={{ fontSize: 13, marginTop: 4 }}>{ev.note}</p>
            </div>
          ))}
        </div>
      </Modal>

      {/* Savings Goal Modal */}
      <Modal
        open={savModalOpen}
        onClose={() => setSavModalOpen(false)}
        title={editingSav ? 'Edit Savings Goal' : 'New Savings Goal'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setSavModalOpen(false)}>Cancel</button>
            <button type="submit" form="sav-form" className="btn btn-primary">
              {editingSav ? 'Save Changes' : 'Create Savings Goal'}
            </button>
          </>
        }
      >
        <form id="sav-form" onSubmit={handleSaveSavings} className="form-stack">
          <div className="field">
            <label className="field-label">Goal Title</label>
            <input className="input" value={sTitle} onChange={(e) => setSTitle(e.target.value)} placeholder="e.g., Emergency Reserve" required />
          </div>
          <div className="field">
            <label className="field-label">Description (optional)</label>
            <input className="input" value={sDesc} onChange={(e) => setSDesc(e.target.value)} placeholder="Purpose or account details" />
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">Target Amount ({preferences.currencySymbol})</label>
              <input className="input tabular-nums" type="number" min="1" step="0.01" value={sTarget} onChange={(e) => setSTarget(e.target.value)} required />
            </div>
            {!editingSav && (
              <div className="field">
                <label className="field-label">Opening Amount ({preferences.currencySymbol})</label>
                <input className="input tabular-nums" type="number" min="0" step="0.01" value={sCurrent} onChange={(e) => setSCurrent(e.target.value)} />
              </div>
            )}
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">Category</label>
              <input className="input" value={sCat} onChange={(e) => setSCat(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label">Target Date</label>
              <input className="input" type="date" value={sDeadline} onChange={(e) => setSDeadline(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label className="field-label">Accent Color</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {CHART_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setSColor(hex)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: hex,
                    border: sColor === hex ? '3px solid #292720' : '2px solid var(--bg-card)',
                    boxShadow: '0 0 0 1px var(--border-strong)',
                  }}
                />
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* Savings Contribution Modal */}
      <Modal
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`Add Funds — ${contribGoal?.title ?? ''}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setContribGoal(null)}>Cancel</button>
            <button type="submit" form="contrib-form" className="btn btn-primary">Record Deposit</button>
          </>
        }
      >
        <form id="contrib-form" onSubmit={handleAddContrib} className="form-stack">
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label">Amount ({preferences.currencySymbol})</label>
              <input className="input tabular-nums" type="number" min="0.01" step="0.01" value={cAmount} onChange={(e) => setCAmount(e.target.value)} required autoFocus />
            </div>
            <div className="field">
              <label className="field-label">Date</label>
              <input className="input" type="date" value={cDate} onChange={(e) => setCDate(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label className="field-label">Note (optional)</label>
            <input className="input" value={cNote} onChange={(e) => setCNote(e.target.value)} placeholder="e.g., Monthly automatic transfer" />
          </div>
        </form>
      </Modal>
    </>
  );
};
