import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { btnOutline, card } from './ui';

export function EmptyState({ title, text, actionLabel, to, onAction }: { title: string; text: ReactNode; actionLabel?: string; to?: string; onAction?: () => void }) {
  return (
    <div className={`${card} p-10 text-center`}>
      <h2 className="text-xl font-semibold text-text">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{text}</p>
      {actionLabel && (to ? (
        <Link to={to} className={`${btnOutline} mt-5 no-underline`}>{actionLabel}</Link>
      ) : (
        <button type="button" onClick={onAction} className={`${btnOutline} mt-5`}>{actionLabel}</button>
      ))}
    </div>
  );
}
