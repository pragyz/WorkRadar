import { AlertTriangle, Clock, Info } from 'lucide-react';
import type { Priority } from '../types';

const MAP = {
  urgent: { label: 'Urgent', cls: 'bg-urgent-bg text-urgent', Icon: AlertTriangle },
  today: { label: 'Today', cls: 'bg-today-bg text-today', Icon: Clock },
  fyi: { label: 'FYI', cls: 'bg-chip text-text2', Icon: Info },
} as const;

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { label, cls, Icon } = MAP[priority];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${cls}`}>
      <Icon size={13} aria-hidden /> {label}
    </span>
  );
}

export function BlockedBadge({ text = 'Blocked' }: { text?: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-blocked-bg text-blocked px-2.5 py-0.5 text-[13px] font-semibold">
      {text}
    </span>
  );
}
