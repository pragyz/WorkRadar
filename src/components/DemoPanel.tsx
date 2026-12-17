import { useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useStore } from '../state/store';
import { MenuButton, menuItem } from './MenuButton';

const WIDE = '(min-width: 900px)';

/** True when the sidebar layout is used (900 px and wider). */
function useWide() {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(WIDE).matches);
  useEffect(() => {
    const m = window.matchMedia(WIDE);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

export function DemoPanel() {
  const wide = useWide();
  const { failGithub, setTileFailed, triggerSummaryDemo, markAllDone, resetDemo } = useStore();
  const nav = useNavigate();
  const go = (fn: () => void, to?: string) => (close: () => void) => () => { close(); fn(); if (to) nav(to); };
  const entries: [string, (close: () => void) => () => void][] = [
    ['Simulate GitHub failure', go(failGithub, '/')],
    ["Simulate 'Who is blocked' tile failure", go(() => setTileFailed(true), '/')],
    ['Show AI summary loading', go(triggerSummaryDemo, '/')],
    ['Clear the feed (mark all done)', go(markAllDone, '/feed')],
    ['Reset demo data', go(resetDemo)],
  ];
  return (
    <MenuButton
      // In the sidebar the button sits at the bottom, so the menu opens upward. On narrow screens
      // the button is in the top bar, so it opens downward and right-aligned to stay on screen.
      up={wide}
      align={wide ? 'left' : 'right'}
      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm text-[var(--side-text)] hover:bg-side-act cursor-pointer"
      label={<><FlaskConical size={16} aria-hidden /> Demo</>}
    >
      {(close) => entries.map(([label, make]) => (
        <button key={label} type="button" role="menuitem" className={menuItem} onClick={make(close)}>{label}</button>
      ))}
    </MenuButton>
  );
}
