import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Info } from 'lucide-react';

type ToastAction = { label: string; onClick: () => void };
type ToastInput = { message: string; action?: ToastAction; tone?: 'default' | 'success' };
type ToastItem = ToastInput & { id: number };

const ToastContext = createContext<(input: ToastInput | string) => void>(() => undefined);

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<number | null>(null);

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const show = useCallback((input: ToastInput | string) => {
    const next = typeof input === 'string' ? { message: input } : input;
    if (timer.current !== null) window.clearTimeout(timer.current);
    setToast({ ...next, id: Date.now() + Math.random() });
    timer.current = window.setTimeout(() => setToast(null), next.action ? 5200 : 3000);
  }, []);

  useEffect(() => clearTimer, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
        {toast && (
          <div key={toast.id} className={`toast toast--${toast.tone ?? 'default'}`}>
            <span className="toast-icon" aria-hidden="true">
              {toast.tone === 'success' ? <Check size={15} strokeWidth={3} /> : <Info size={15} strokeWidth={2.5} />}
            </span>
            <span className="toast-message">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  toast.action?.onClick();
                  clearTimer();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
