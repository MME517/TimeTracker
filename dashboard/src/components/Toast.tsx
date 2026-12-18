import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

interface ToastItem { id: number; type: 'success' | 'error'; text: string }
interface ToastApi { success: (t: string) => void; error: (t: string) => void }
const Ctx = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  // memoised so consumers can safely list it in effect dependencies
  const api = useMemo<ToastApi>(() => {
    const push = (type: ToastItem['type'], text: string) => {
      const id = Date.now() + Math.random();
      setItems((l) => [...l, { id, type, text }]);
      setTimeout(() => setItems((l) => l.filter((i) => i.id !== id)), 4000);
    };
    return { success: (t) => push('success', t), error: (t) => push('error', t) };
  }, []);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} role="status"
            className={`rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'}`}>
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast must be used inside ToastProvider');
  return c;
}