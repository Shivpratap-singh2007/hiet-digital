import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, RotateCcw, X } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  action?: ToastAction;
}

interface ToastContextValue {
  pushToast: (
    title: string,
    description?: string,
    variant?: ToastVariant,
    action?: ToastAction
  ) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastVariant = 'info', action?: ToastAction) => {
      const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, variant, action }]);
      const ttl = action ? 6500 : 3600;
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, ttl);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      {/* Top pill banner on phones/tablets; bottom-right on desktop */}
      <div className="fixed top-16 left-3 right-3 sm:left-auto sm:right-4 lg:top-auto lg:bottom-5 z-[80] flex flex-col gap-2 sm:max-w-sm pointer-events-none no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.variant === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto bg-[#090D16] text-white border border-white/15 rounded-2xl p-3.5 shadow-2xl flex items-start gap-3 animate-toast-in"
          >
            {t.variant === 'success' && <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />}
            {t.variant === 'error' && <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />}
            {t.variant === 'info' && <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold leading-snug">{t.title}</div>
              {t.description && (
                <div className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  {t.description}
                </div>
              )}
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    removeToast(t.id);
                  }}
                  className="keep-light mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#0A192F] text-[10px] font-extrabold hover:bg-slate-100 active:scale-95 transition-all"
                >
                  <RotateCcw className="w-3 h-3" />
                  {t.action.label}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="text-slate-400 hover:text-white p-1 -mr-1 -mt-1"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
