import React from 'react';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Database,
  Info,
  PiggyBank,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppNotification } from '../types';
import { relativeTime } from '../utils/format';

interface NotificationsPanelProps {
  open: boolean;
  onClose: () => void;
}

function notifIcon(type: AppNotification['type']) {
  switch (type) {
    case 'goal_completed':
      return <CheckCircle2 size={16} color="#5F6F4E" />;
    case 'goal_failed':
      return <AlertCircle size={16} color="#A45E41" />;
    case 'budget':
      return <AlertCircle size={16} color="#9C6F38" />;
    case 'savings':
      return <PiggyBank size={16} color="#BE905A" />;
    case 'backup':
    case 'storage':
      return <Database size={16} color="#817B70" />;
    default:
      return <Info size={16} color="#BE905A" />;
  }
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({ open, onClose }) => {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    requestConfirm,
    setActiveSection,
  } = useApp();

  if (!open) return null;

  const handleDelete = async (n: AppNotification) => {
    const ok = await requestConfirm({
      title: 'Delete notification?',
      message: `Remove "${n.title}" from your notification log?`,
      detail: 'You can undo right after deleting.',
      confirmLabel: 'Delete',
    });
    if (ok) await deleteNotification(n.id);
  };

  return (
    <>
      <div className="notif-overlay" onClick={onClose} />
      <div className="notif-panel" role="region" aria-label="Notifications">
        <div
          style={{
            padding: '14px 16px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-card-elevated)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div className="font-display" style={{ fontSize: 16, fontWeight: 600 }}>
              Notifications
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void markAllNotificationsRead()}
              >
                <CheckCheck size={14} /> Mark all
              </button>
            )}
            <button type="button" className="icon-btn-sm" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        <div style={{ overflowY: 'auto', flex: 1 }}>
          {notifications.length === 0 ? (
            <div className="empty-state" style={{ padding: 28 }}>
              <div className="empty-icon">
                <Bell size={20} />
              </div>
              <div className="empty-title" style={{ fontSize: 15 }}>No notifications</div>
              <div className="empty-desc">
                Budget milestones, goal completions, and backup reminders appear here.
              </div>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`notif-item ${!n.read ? 'unread' : ''}`}
                onClick={() => {
                  void markNotificationRead(n.id);
                  if (n.relatedSection) {
                    setActiveSection(n.relatedSection);
                    onClose();
                  }
                }}
                style={{ cursor: n.relatedSection ? 'pointer' : 'default' }}
              >
                <div style={{ marginTop: 2, flexShrink: 0 }}>{notifIcon(n.type)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: n.read ? 500 : 600, fontSize: 13 }}>
                      {n.title}
                    </span>
                    {!n.read && (
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: 'var(--accent-primary)',
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </div>
                  <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {n.message}
                  </p>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                    {relativeTime(n.createdAt)}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn-sm danger"
                  aria-label="Delete notification"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleDelete(n);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
};
