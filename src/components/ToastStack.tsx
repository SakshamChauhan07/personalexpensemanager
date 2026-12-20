import React from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast, triggerUndo } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span>{t.message}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {t.undoId && (
              <button
                type="button"
                className="toast-undo"
                onClick={() => void triggerUndo(t.undoId!)}
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              style={{
                background: 'transparent',
                border: 0,
                color: '#CFC6B2',
                padding: 2,
                display: 'flex',
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
