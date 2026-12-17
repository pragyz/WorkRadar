import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

interface Props {
  label: ReactNode;
  className: string;
  ariaLabel?: string;
  align?: 'left' | 'right';
  up?: boolean;
  children: (close: () => void) => ReactNode;
}

/** Button that opens a keyboard-navigable menu (Esc closes, arrows move). */
export function MenuButton({ label, className, ariaLabel, align = 'left', up, children }: Props) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const close = () => { setOpen(false); trigger.current?.focus(); };
  const [shift, setShift] = useState(0);

  // Nudge the panel sideways if it would stick out past either edge of a narrow screen.
  useLayoutEffect(() => {
    if (!open || !panel.current) { setShift(0); return; }
    const r = panel.current.getBoundingClientRect();
    const gap = 8;
    const x = r.left - shift;
    const w = r.width;
    setShift(x < gap ? gap - x : x + w > window.innerWidth - gap ? window.innerWidth - gap - (x + w) : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const els = [...(panel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % els.length : (i - 1 + els.length) % els.length;
    els[next]?.focus();
  };

  return (
    <div ref={wrap} className="relative inline-block" onKeyDown={onKey}>
      <button
        ref={trigger} type="button" className={className} aria-haspopup="menu" aria-expanded={open} aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }}
      >
        {label}
      </button>
      {open && (
        <div
          ref={panel} role="menu" style={shift ? { transform: `translateX(${shift}px)` } : undefined}
          className={`absolute z-30 min-w-60 max-h-80 overflow-auto rounded-xl border border-line2 bg-card p-1.5 shadow-[0_8px_24px_var(--shadow)] ${align === 'right' ? 'right-0' : 'left-0'} ${up ? 'bottom-full mb-2' : 'top-full mt-2'}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export const menuItem = 'flex w-full min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-text hover:bg-hover focus:bg-hover cursor-pointer';
