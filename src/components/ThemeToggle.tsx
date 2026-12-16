import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('wr-theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
    setDark(next);
  };
  return (
    <button type="button" onClick={toggle} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm text-[var(--side-text)] hover:bg-side-act cursor-pointer">
      {dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  );
}
