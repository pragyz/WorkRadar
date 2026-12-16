import { GitPullRequest, Mail, MessageSquare, SquareKanban } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Source, WorkItem } from '../types';
import { pill } from './ui';

export const SOURCE_NAME: Record<Source, string> = { slack: 'Slack', jira: 'Jira', github: 'GitHub', email: 'Email' };
const ICON = { slack: MessageSquare, jira: SquareKanban, github: GitPullRequest, email: Mail } as const;

/** Label a citation chip: Slack, Email, PAY-482, PR #1287 */
export const citeLabel = (i: Pick<WorkItem, 'source' | 'ref'>) =>
  i.source === 'slack' || i.source === 'email' ? SOURCE_NAME[i.source] : i.ref;

export function SourceChip({ source, text, to }: { source: Source; text?: ReactNode; to?: string }) {
  const Icon = ICON[source];
  const inner = (
    <>
      <Icon size={13} aria-hidden />
      <span>{text ?? SOURCE_NAME[source]}</span>
    </>
  );
  if (to) {
    return (
      <Link to={to} className={`${pill} relative hover:bg-line2 hover:text-text no-underline after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-['']`}>
        {inner}
      </Link>
    );
  }
  return <span className={pill}>{inner}</span>;
}

/** "Jira · PAY-482" */
export const sourceRefText = (i: Pick<WorkItem, 'source' | 'ref'>) => `${SOURCE_NAME[i.source]} · ${i.ref}`;
