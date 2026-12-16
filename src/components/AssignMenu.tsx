import { UserPlus } from 'lucide-react';
import { ASSIGNEES } from '../data/people';
import { Avatar } from './Avatar';
import { MenuButton, menuItem } from './MenuButton';
import { btnOutline } from './ui';

export function AssignMenu({ onAssign, currentId }: { onAssign: (personId: string) => void; currentId?: string }) {
  return (
    <MenuButton className={btnOutline} label={<><UserPlus size={16} aria-hidden /> Assign</>}>
      {(close) => ASSIGNEES.map((p) => (
        <button
          key={p.id} type="button" role="menuitem" className={menuItem}
          onClick={() => { close(); if (p.id !== currentId) onAssign(p.id); }}
        >
          <Avatar id={p.id} size={28} />
          <span className="flex flex-col">
            <span className="font-medium">{p.isManager ? 'Me' : p.name}{p.id === currentId ? ' (current)' : ''}</span>
            <span className="text-[13px] text-muted">{p.role}</span>
          </span>
        </button>
      ))}
    </MenuButton>
  );
}
