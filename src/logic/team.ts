import type { DerivedItem, Person } from '../types';
import { formatDuration } from '../data/clock';
import { PEOPLE } from '../data/people';

/**
 * One card per reportee. The status says what the manager can do for the person, never how productive they are:
 * there are no scores, and people are ordered by who needs attention, then by name (a non-goal in the spec).
 */
export type TeamStatus = 'blocked' | 'needs_you' | 'working' | 'clear';

export interface TeamMember {
  person: Person;
  status: TeamStatus;
  summary: string;
  /** Active items they own, in feed order. */
  open: DerivedItem[];
  /** Items they finished in the last 24 hours. */
  finished: DerivedItem[];
}

export const STATUS_LABEL: Record<TeamStatus, string> = {
  blocked: 'Blocked',
  needs_you: 'Needs you',
  working: 'Working',
  clear: 'Nothing open',
};

const ORDER: Record<TeamStatus, number> = { blocked: 0, needs_you: 1, working: 2, clear: 3 };
const DAY = 86_400_000;
const isBlocked = (i: DerivedItem) => !!i.signals.blocked || i.status === 'blocked';

/** 'Neha: can we ...' -> 'can we ...' (the card already names the person). */
const stripSpeaker = (title: string) => title.replace(/^[A-Z][a-z]+:\s+/, '');

export const reportees = (): Person[] => PEOPLE.filter((p) => p.isReport);

export function buildTeam(items: DerivedItem[], now: Date): TeamMember[] {
  const members = reportees().map((person): TeamMember => {
    const mine = items.filter((i) => i.ownerId === person.id);
    const open = mine.filter((i) => i.isActive);
    const finished = mine.filter((i) => i.status === 'done' && now.getTime() - new Date(i.actedAt ?? i.updatedAt).getTime() <= DAY);

    const blocked = open
      .filter(isBlocked)
      .sort((a, b) => new Date(a.signals.blockedSince ?? a.updatedAt).getTime() - new Date(b.signals.blockedSince ?? b.updatedAt).getTime())[0];
    const waiting = open.find((i) => i.signals.waitingOnManager);

    let status: TeamStatus = 'clear';
    let summary = finished[0] ? `Nothing open. Finished: ${finished[0].title}.` : 'Nothing open right now.';
    if (blocked) {
      status = 'blocked';
      const since = blocked.signals.blockedSince ?? blocked.updatedAt;
      summary = `${blocked.signals.blockedReason ?? 'Blocked'} · ${blocked.ref} · ${formatDuration(since, now)}`;
    } else if (waiting) {
      status = 'needs_you';
      summary = `Waiting on you: ${stripSpeaker(waiting.title)}`;
    } else if (open.length > 0) {
      status = 'working';
      summary = `Working on: ${stripSpeaker(open[0].title)}`;
    }
    return { person, status, summary, open, finished };
  });
  return members.sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.person.name.localeCompare(b.person.name));
}
