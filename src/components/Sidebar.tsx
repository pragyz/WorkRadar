import { Inbox, LayoutDashboard, Search, AlarmClock, CheckCircle2, Radar, Users } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useStore } from '../state/store';
import { buildTeam } from '../logic/team';
import { Avatar } from './Avatar';
import { DemoPanel } from './DemoPanel';
import { ThemeToggle } from './ThemeToggle';

const SOURCES = [
  { key: 'slack', name: 'Slack', age: '2m' },
  { key: 'jira', name: 'Jira', age: '2m' },
  { key: 'github', name: 'GitHub', age: '3m' },
  { key: 'email', name: 'Email', age: '5m' },
];

const navCls = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium no-underline whitespace-nowrap ${isActive ? 'bg-side-act text-white' : 'text-[var(--side-text)] hover:bg-side-act'}`;

export function Sidebar() {
  const { items, state } = useStore();
  const urgent = items.filter((i) => i.isActive && i.priority === 'urgent').length;
  const doneCount = items.filter((i) => i.status === 'done').length;
  const attention = buildTeam(items, state.now).filter((m) => m.status === 'blocked' || m.status === 'needs_you').length;
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // On narrow screens the nav scrolls sideways; keep the current page's link in view.
  useEffect(() => {
    const el = nav.current;
    const active = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !active || el.scrollWidth <= el.clientWidth) return;
    const left = active.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft || left + active.offsetWidth > el.scrollLeft + el.clientWidth) {
      el.scrollTo({ left: Math.max(0, left - (el.clientWidth - active.offsetWidth) / 2) });
    }
  }, [pathname]);
  return (
    <aside className="bg-side text-[var(--side-text)] flex flex-wrap items-center gap-x-2 gap-y-1 p-3 min-[900px]:fixed min-[900px]:inset-y-0 min-[900px]:left-0 min-[900px]:w-60 min-[900px]:flex-col min-[900px]:flex-nowrap min-[900px]:items-stretch min-[900px]:p-4">
      <div className="flex items-center gap-2 px-2 font-display text-xl font-bold text-white min-[900px]:mb-4">
        <Radar size={22} aria-hidden /> WorkRadar
      </div>
      <nav ref={nav} aria-label="Main" className="flex gap-1 overflow-x-auto min-[900px]:flex-col">
        <NavLink to="/" end className={navCls}><LayoutDashboard size={18} aria-hidden /> Dashboard</NavLink>
        <NavLink to="/feed" className={navCls}>
          <Inbox size={18} aria-hidden /> Priority feed
          {urgent > 0 && <span className="ml-auto rounded-full bg-urgent-bg px-2 text-[13px] font-semibold text-urgent" aria-label={`${urgent} urgent`}>{urgent}</span>}
        </NavLink>
        <NavLink to="/team" className={navCls}>
          <Users size={18} aria-hidden /> Team
          {attention > 0 && <span className="ml-auto rounded-full bg-blocked-bg px-2 text-[13px] font-semibold text-blocked" aria-label={`${attention} need attention`}>{attention}</span>}
        </NavLink>
        <NavLink to="/done" className={navCls}>
          <CheckCircle2 size={18} aria-hidden /> Done
          {doneCount > 0 && <span className="ml-auto rounded-full bg-chip px-2 text-[13px] font-semibold text-text2" aria-label={`${doneCount} done`}>{doneCount}</span>}
        </NavLink>
        <NavLink to="/search" className={navCls}><Search size={18} aria-hidden /> Search</NavLink>
        <NavLink to="/snoozed" className={navCls}><AlarmClock size={18} aria-hidden /> Snoozed</NavLink>
      </nav>
      <div className="hidden min-[900px]:block mt-6 px-3">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--side-text)] font-sans">Sources</h2>
        <ul className="space-y-2">
          {SOURCES.map((s) => {
            const failed = s.key === 'github' && state.githubFailed;
            return (
              <li key={s.key} className="flex items-center gap-2 text-sm">
                <span className={`h-2 w-2 rounded-full ${failed ? 'bg-[#F04438]' : 'bg-[#12B76A]'}`} aria-hidden />
                {s.name}
                <span className="ml-auto text-[13px] text-[var(--side-text)]">{failed ? 'Failed' : s.age}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="ml-auto flex items-center gap-1 min-[900px]:ml-0 min-[900px]:mt-auto min-[900px]:flex-col min-[900px]:items-stretch">
        <DemoPanel />
        <ThemeToggle />
        <div className="hidden min-[900px]:flex items-center gap-3 border-t border-side-act px-2 pt-4 mt-2">
          <Avatar id="pragya" size={36} />
          <div className="text-sm leading-tight">
            <div className="font-semibold text-white">Pragya Bharti</div>
            <div className="text-[13px] leading-snug text-[var(--side-text)]">Senior Manager | Platform | 9 reportees</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
