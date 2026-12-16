import { AlarmClock } from 'lucide-react';
import { formatTime, nextMondayAt, tomorrowAt } from '../data/clock';
import { MenuButton, menuItem } from './MenuButton';
import { btnOutline } from './ui';

export function SnoozeMenu({ onSnooze }: { onSnooze: (until: string) => void }) {
  const opts = () => {
    const hour = new Date(Date.now() + 3_600_000);
    return [
      { label: `1 hour (${formatTime(hour)})`, until: hour.toISOString() },
      { label: 'Tomorrow (09:00)', until: tomorrowAt(9, new Date()) },
      { label: 'Next week (Mon 09:00)', until: nextMondayAt(9, new Date()) },
    ];
  };
  return (
    <MenuButton className={btnOutline} label={<><AlarmClock size={16} aria-hidden /> Snooze</>}>
      {(close) => opts().map((o) => (
        <button key={o.label} type="button" role="menuitem" className={menuItem} onClick={() => { close(); onSnooze(o.until); }}>
          {o.label}
        </button>
      ))}
    </MenuButton>
  );
}
