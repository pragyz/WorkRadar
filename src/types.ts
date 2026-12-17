export type Source = 'slack' | 'jira' | 'github' | 'email';
export type Priority = 'urgent' | 'today' | 'fyi';
export type Status = 'open' | 'in_progress' | 'blocked' | 'done';
export type Team = 'Engineering' | 'Support' | 'External';
export type Topic = 'Payments' | 'Release 4.12' | 'Support queue' | 'Checkout app' | 'Team admin';

export interface Person {
  id: string;
  name: string;
  initials: string;
  role: string;
  team: Team;
  isManager?: boolean;
  isReport?: boolean;
}

export interface TimelineEvent {
  at: string;
  source: Source;
  actorId: string;
  text: string;
}

export interface Signals {
  sourcePriority?: 'P1' | 'P2' | 'P3';
  blocked?: boolean;
  blockedReason?: string;
  blockedSince?: string;
  waitingOnManager?: boolean;
  mentionsManager?: boolean;
  asksQuestion?: boolean;
  customerEscalation?: boolean;
  slaAt?: string;
  dueAt?: string;
  replies?: number;
  noReplySince?: string;
  subtasks?: { done: number; total: number };
}

export interface WorkItem {
  id: string;
  source: Source;
  ref: string;
  title: string;
  body: string;
  url: string;
  ownerId: string;
  reporterId?: string;
  team: Team;
  topic: Topic;
  status: Status;
  sourceStatus: string;
  createdAt: string;
  updatedAt: string;
  signals: Signals;
  linkedIds: string[];
  timeline: TimelineEvent[];
  aiContext?: string;
  suggestedNext?: string;
  /** Extra detail appended to the "why ranked" line, e.g. 'queue is at 46, double the usual'. */
  whyHint?: string;
  /** Short noun phrase used by the summary templates, e.g. 'the webhook retry PR'. */
  gist?: string;
  /** Who a pending request is waiting on, e.g. 'Infra'. */
  waitingOn?: string;
}

// User actions live in the store, layered over the mock data (never mutate items.ts)
export interface ItemOverride {
  status?: Status;
  ownerId?: string;
  snoozedUntil?: string;
  actedAt?: string;
}

export interface RankedItem extends WorkItem {
  priority: Priority;
  score: number;
  why: string;
}

/** A ranked item with the store overrides applied. */
export interface DerivedItem extends RankedItem {
  isSnoozed: boolean;
  /** Not done, not snoozed and its source is reachable. */
  isActive: boolean;
  /** The source tool failed to load (demo), so the item is hidden. */
  sourceDown: boolean;
  /** Marked done by the user in WorkRadar (can be reopened), as opposed to done in the source tool. */
  markedDone: boolean;
  snoozedUntil?: string;
  actedAt?: string;
}

export interface SummaryLine {
  text: string;
  itemIds: string[];
}
