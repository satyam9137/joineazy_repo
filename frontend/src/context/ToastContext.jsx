import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const dismiss = useCallback((id) => setItems((s) => s.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (message, tone = 'ok') => {
      const id = crypto.randomUUID();
      setItems((s) => [...s, { id, message, tone }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );
  const value = useMemo(() => ({ success: (m) => push(m, 'ok'), error: (m) => push(m, 'bad') }), [push]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-lg bg-ink px-3.5 py-3 text-sm text-white shadow-pop"
          >
            {t.tone === 'ok' ? (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-300" />
            ) : (
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-300" />
            )}
            <span className="flex-1">{t.message}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-white/60 hover:text-white">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
