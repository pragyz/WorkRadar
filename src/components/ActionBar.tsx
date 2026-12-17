import { Check } from 'lucide-react';
import type { DerivedItem } from '../types';
import { useStore } from '../state/store';
import { AssignMenu } from './AssignMenu';
import { SnoozeMenu } from './SnoozeMenu';
import { btnOutline, btnPrimary } from './ui';

/** Assign, Snooze and Mark done. `leave` lets a list row fade out before the action runs. */
export function ActionBar({ item, leave = (fn) => fn(), disabled = false }: { item: DerivedItem; leave?: (fn: () => void) => void; disabled?: boolean }) {
  const { assign, snooze, markDone } = useStore();
  const urgent = item.priority === 'urgent';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <AssignMenu currentId={item.ownerId} onAssign={(p) => assign(item.id, p)} />
      <SnoozeMenu onSnooze={(u) => leave(() => snooze(item.id, u))} />
      <button type="button" disabled={disabled} className={`${urgent ? btnPrimary : btnOutline} disabled:opacity-60`} onClick={() => leave(() => markDone(item.id))}>
        <Check size={16} aria-hidden /> Mark done
      </button>
    </div>
  );
}
