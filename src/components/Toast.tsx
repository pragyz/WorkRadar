import { useEffect } from 'react';
import { useStore } from '../state/store';

export function Toast() {
  const { state, undo, dismissToast } = useStore();
  const t = state.toast;
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(dismissToast, 6000);
    return () => clearTimeout(id);
  }, [t, dismissToast]);
  if (!t) return <div role="status" className="sr-only" />;
  return (
    <div className="fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 pointer-events-none">
      <div
        role="status"
        className={`pointer-events-auto flex items-center gap-4 rounded-xl px-4 py-3 text-sm shadow-[0_8px_24px_var(--shadow)] ${t.tone === 'ok' ? 'border border-[var(--ok-line)] bg-ok-bg text-ok' : 'bg-[var(--toast)] text-white'}`}
      >
        <span>{t.text}</span>
        {t.undo && (
          <button type="button" onClick={undo} className="min-h-11 rounded-lg bg-[var(--toast2)] px-3 font-semibold text-white hover:opacity-90 cursor-pointer">
            Undo
          </button>
        )}
      </div>
    </div>
  );
}
