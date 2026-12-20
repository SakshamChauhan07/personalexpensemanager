import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/AppShell';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ToastStack } from './components/ToastStack';
import { TransactionModal } from './components/TransactionModal';
import { OverviewPage } from './pages/OverviewPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { GoalsPage } from './pages/GoalsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppContent: React.FC = () => {
  const { ready, activeSection } = useApp();

  if (!ready) {
    return (
      <div
        className="app-frame"
        style={{ alignItems: 'center', justifyContent: 'center' }}
      >
        <div
          className="card"
          style={{
            padding: '28px 36px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span className="brand-emblem" style={{ width: 44, height: 44, fontSize: 22 }}>
            I
          </span>
          <div className="font-display" style={{ fontSize: 22, fontWeight: 600 }}>
            Impr0vo
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Opening your local IndexedDB ledger…
          </div>
        </div>
      </div>
    );
  }

  let page: React.ReactNode;
  switch (activeSection) {
    case 'transactions':
      page = <TransactionsPage />;
      break;
    case 'budgets':
      page = <BudgetsPage />;
      break;
    case 'goals':
      page = <GoalsPage />;
      break;
    case 'analytics':
      page = <AnalyticsPage />;
      break;
    case 'settings':
      page = <SettingsPage />;
      break;
    default:
      page = <OverviewPage />;
  }

  return (
    <AppShell>
      {page}
      <TransactionModal />
      <ConfirmDialog />
      <ToastStack />
    </AppShell>
  );
};

export const App: React.FC = () => (
  <AppProvider>
    <AppContent />
  </AppProvider>
);

export default App;
