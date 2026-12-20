import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  LayoutDashboard,
  ListOrdered,
  LucideIcon,
  Menu,
  PieChart,
  Plus,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavSection } from '../types';
import { NotificationsPanel } from './NotificationsPanel';

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  eyebrow: string;
  title: string;
  icon: LucideIcon;
}[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    eyebrow: 'Personal Finance Folio',
    title: 'Overview',
    icon: LayoutDashboard,
  },
  {
    id: 'transactions',
    label: 'Transactions',
    eyebrow: 'Income & Expense Ledger',
    title: 'Transactions',
    icon: ListOrdered,
  },
  {
    id: 'budgets',
    label: 'Budgets & Categories',
    eyebrow: 'Monthly Limits & Weekly Flow',
    title: 'Budgets & Categories',
    icon: PieChart,
  },
  {
    id: 'goals',
    label: 'Goals & Savings',
    eyebrow: 'Targets, Reserves & History',
    title: 'Goals & History',
    icon: Target,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    eyebrow: 'Insights from Stored Data',
    title: 'Analytics',
    icon: BarChart3,
  },
  {
    id: 'settings',
    label: 'Settings & Backup',
    eyebrow: 'Local Storage & Export',
    title: 'Settings & Backup',
    icon: Settings,
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeSection,
    setActiveSection,
    uiPrefs,
    toggleSidebar,
    unreadCount,
    storageHealth,
    storageError,
    dismissStorageError,
    openAddTransactionModal,
    goals,
    transactions,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];
  const activeGoalCount = goals.filter((g) => g.status === 'active').length;

  const handleSelectNav = (id: NavSection) => {
    setActiveSection(id);
    setMobileOpen(false);
  };

  return (
    <div className="app-frame">
      <div className="app-shell">
        <div
          className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
          onClick={() => setMobileOpen(false)}
        />

        <aside
          className={`sidebar ${uiPrefs.sidebarCollapsed ? 'collapsed' : ''} ${
            mobileOpen ? 'mobile-open' : ''
          }`}
          aria-label="Primary navigation"
        >
          <div className="brand-row">
            <button
              type="button"
              className="brand-mark"
              onClick={() => handleSelectNav('dashboard')}
            >
              <span className="brand-emblem">I</span>
              <span className="brand-text">
                <span className="brand-name">Impr0vo</span>
                <span className="brand-tagline">Personal Ledger</span>
              </span>
            </button>
          </div>

          <div className="nav-section-title">Workspace</div>
          <nav className="nav-list">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${active ? 'active' : ''}`}
                  onClick={() => handleSelectNav(item.id)}
                  title={uiPrefs.sidebarCollapsed ? item.label : undefined}
                >
                  <Icon size={18} strokeWidth={1.7} />
                  <span className="nav-label">{item.label}</span>
                  {item.id === 'goals' && activeGoalCount > 0 && (
                    <span className="nav-badge">{activeGoalCount}</span>
                  )}
                  {item.id === 'transactions' && transactions.length > 0 && (
                    <span className="nav-badge">{transactions.length}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-bottom">
            <div className="sidebar-footer-card">
              <strong>
                <HardDrive size={13} color="#BE905A" />
                Browser-Only Storage
              </strong>
              <div>
                Saved locally in IndexedDB on this device. No cloud sync or external database.
              </div>
            </div>

            <button
              type="button"
              className="collapse-btn"
              onClick={toggleSidebar}
              aria-label={uiPrefs.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {uiPrefs.sidebarCollapsed ? (
                <ChevronRight size={16} />
              ) : (
                <>
                  <ChevronLeft size={15} />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </div>
        </aside>

        <div className="main-column">
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="mobile-menu-btn"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <Menu size={18} />
              </button>
              <div className="topbar-title-group">
                <span className="topbar-eyebrow">{currentNav.eyebrow}</span>
                <h1 className="topbar-title">{currentNav.title}</h1>
              </div>
            </div>

            <div className="topbar-right">
              <span
                className="local-chip"
                title="All records are persisted inside this browser's IndexedDB database."
              >
                <span className={`local-dot ${storageHealth.available ? '' : 'warn'}`} />
                {storageHealth.available ? 'Local IndexedDB Ready' : 'Storage Unavailable'}
              </span>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openAddTransactionModal('expense')}
              >
                <Plus size={15} />
                <span>Add Entry</span>
              </button>

              <button
                type="button"
                className="icon-btn"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Toggle notifications"
              >
                <Bell size={18} strokeWidth={1.7} />
                {unreadCount > 0 && <span className="notif-count">{unreadCount}</span>}
              </button>
            </div>
          </header>

          <main className="main-scroll">
            <div className="page-stack">
              {storageError && (
                <div className="banner danger" role="alert">
                  <div className="banner-content">
                    <AlertTriangle size={18} color="#A45E41" style={{ flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <strong>Storage Warning: </strong>
                      <span>{storageError}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn-sm"
                    onClick={dismissStorageError}
                    aria-label="Dismiss warning"
                  >
                    <X size={16} />
                  </button>
                </div>
              )}

              {children}
            </div>
          </main>
        </div>

        <NotificationsPanel open={notifOpen} onClose={() => setNotifOpen(false)} />
      </div>
    </div>
  );
};
