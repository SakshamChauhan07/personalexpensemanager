import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from './Modal';

export const ConfirmDialog: React.FC = () => {
  const { confirmState, closeConfirm } = useApp();

  if (!confirmState) return null;

  return (
    <Modal
      open={true}
      onClose={() => closeConfirm(false)}
      title={confirmState.title}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => closeConfirm(false)}
          >
            {confirmState.cancelLabel ?? 'Cancel'}
          </button>
          <button
            type="button"
            className={`btn ${confirmState.danger !== false ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => closeConfirm(true)}
          >
            {confirmState.danger !== false && <Trash2 size={15} />}
            {confirmState.confirmLabel ?? 'Confirm Delete'}
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: confirmState.danger !== false ? 'var(--tone-expense-bg)' : 'var(--accent-soft)',
            border: `1px solid ${confirmState.danger !== false ? 'var(--tone-expense-border)' : '#DEC89F'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: confirmState.danger !== false ? 'var(--tone-expense)' : 'var(--accent-primary-hover)',
            flexShrink: 0,
          }}
        >
          <AlertTriangle size={20} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <p style={{ color: 'var(--text-main)', fontSize: 14 }}>{confirmState.message}</p>
          {confirmState.detail && (
            <p style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>
              {confirmState.detail}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
};
