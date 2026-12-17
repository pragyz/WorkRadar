import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import type { DerivedItem, ItemOverride, Status } from '../types';
import { ITEMS_BY_ID, PRE_SNOOZED_IDS } from '../data/items';
import { PEOPLE, person } from '../data/people';
import { formatTime, formatWhen, tomorrowAt } from '../data/clock';
import { deriveItems } from '../logic/derive';

const KEY = 'wr-state-v1';

type Overrides = Record<string, ItemOverride>;
interface Change { id: string; prev?: ItemOverride }
interface Toast { id: number; text: string; undo: boolean; tone: 'default' | 'ok' }
interface LastAction { id: string; text: string }

export interface State {
  overrides: Overrides;
  history: Change[][];
  toast: Toast | null;
  lastAction: LastAction | null;
  now: Date;
  githubFailed: boolean;
  githubRetrying: boolean;
  githubLastSync: string;
  tileFailed: boolean;
  summaryTick: number;
}

function initialOverrides(): Overrides {
  const until = tomorrowAt(9);
  return Object.fromEntries(PRE_SNOOZED_IDS.map((id) => [id, { snoozedUntil: until }]));
}

function load(): Overrides {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.overrides && typeof parsed.overrides === 'object' && !Array.isArray(parsed.overrides)) return parsed.overrides;
    }
  } catch { /* ignore */ }
  return initialOverrides();
}

const short = (s: string) => (s.length > 44 ? s.slice(0, 44) : s);
let toastSeq = 0;
const mkToast = (text: string, undo = true, tone: Toast['tone'] = 'default'): Toast => ({ id: ++toastSeq, text, undo, tone });

export type Action =
  | { type: 'APPLY'; changes: { id: string; patch: Partial<ItemOverride> }[]; toast: string; last?: LastAction }
  | { type: 'UNDO' }
  | { type: 'RESET' }
  | { type: 'TICK'; now: Date }
  | { type: 'DISMISS_TOAST' }
  | { type: 'TOAST'; text: string; tone?: Toast['tone'] }
  | { type: 'GITHUB_FAIL'; sync: string }
  | { type: 'GITHUB_RETRY' }
  | { type: 'GITHUB_BACK'; n: number }
  | { type: 'TILE_FAIL'; failed: boolean }
  | { type: 'SUMMARY_DEMO' };

export function reducer(state: State, a: Action): State {
  switch (a.type) {
    case 'APPLY': {
      // A repeat of the same change (e.g. a double click) must not add another undo step.
      const noop = a.changes.every((c) =>
        (Object.keys(c.patch) as (keyof ItemOverride)[]).every((k) => state.overrides[c.id]?.[k] === c.patch[k]),
      );
      if (noop) return state;
      const overrides = { ...state.overrides };
      const changes: Change[] = [];
      const acted = new Date().toISOString();
      for (const c of a.changes) {
        changes.push({ id: c.id, prev: state.overrides[c.id] });
        overrides[c.id] = { ...overrides[c.id], ...c.patch, actedAt: acted };
      }
      return {
        ...state, overrides, history: [...state.history, changes].slice(-30),
        toast: mkToast(a.toast), lastAction: a.last ?? null,
      };
    }
    case 'UNDO': {
      const last = state.history[state.history.length - 1];
      if (!last) return { ...state, toast: null };
      const overrides = { ...state.overrides };
      for (const c of last) {
        if (c.prev) overrides[c.id] = c.prev;
        else delete overrides[c.id];
      }
      return { ...state, overrides, history: state.history.slice(0, -1), toast: mkToast('Undone.', false), lastAction: null };
    }
    case 'RESET':
      return { ...state, overrides: initialOverrides(), history: [], lastAction: null, githubFailed: false, githubRetrying: false, tileFailed: false, toast: mkToast('Demo data reset.', false) };
    case 'TICK':
      return { ...state, now: a.now };
    case 'DISMISS_TOAST':
      return { ...state, toast: null };
    case 'TOAST':
      return { ...state, toast: mkToast(a.text, false, a.tone ?? 'default') };
    case 'GITHUB_FAIL':
      return { ...state, githubFailed: true, githubRetrying: false, githubLastSync: a.sync };
    case 'GITHUB_RETRY':
      return { ...state, githubRetrying: true };
    case 'GITHUB_BACK':
      // A retry that finishes after Reset (or any other recovery) must not toast.
      if (!state.githubFailed || !state.githubRetrying) return state;
      return {
        ...state, githubFailed: false, githubRetrying: false,
        toast: mkToast(`GitHub is back. ${a.n} item${a.n === 1 ? '' : 's'} ${a.n === 1 ? 'was' : 'were'} added to your feed.`, false, 'ok'),
      };
    case 'TILE_FAIL':
      return { ...state, tileFailed: a.failed };
    case 'SUMMARY_DEMO':
      return { ...state, summaryTick: state.summaryTick + 1 };
  }
}

interface Ctx {
  state: State;
  /** Every item, ranked, with overrides applied (includes items from a failed source, flagged sourceDown). */
  allItems: DerivedItem[];
  /** Items from sources that loaded. */
  items: DerivedItem[];
  assign: (id: string, personId: string) => void;
  markDone: (id: string) => void;
  snooze: (id: string, until: string) => void;
  unsnooze: (id: string) => void;
  reopen: (id: string) => void;
  markAllDone: () => void;
  undo: () => void;
  resetDemo: () => void;
  dismissToast: () => void;
  failGithub: () => void;
  retryGithub: () => void;
  setTileFailed: (failed: boolean) => void;
  triggerSummaryDemo: () => void;
}

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, (): State => ({
    overrides: load(), history: [], toast: null, lastAction: null, now: new Date(),
    githubFailed: false, githubRetrying: false, githubLastSync: '07:10', tileFailed: false, summaryTick: 0,
  }));

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ overrides: state.overrides })); } catch { /* ignore */ }
  }, [state.overrides]);

  // Re-check snoozes every 60s.
  useEffect(() => {
    const t = setInterval(() => dispatch({ type: 'TICK', now: new Date() }), 60_000);
    return () => clearInterval(t);
  }, []);

  const failed = useMemo(() => (state.githubFailed ? (['github'] as const) : ([] as const)), [state.githubFailed]);
  const allItems = useMemo(() => deriveItems(state.overrides, state.now, { failedSources: [...failed] }), [state.overrides, state.now, failed]);
  const items = useMemo(() => allItems.filter((i) => !i.sourceDown), [allItems]);
  const ref = useRef({ allItems, overrides: state.overrides, now: state.now });
  ref.current = { allItems, overrides: state.overrides, now: state.now };

  const assign = useCallback((id: string, personId: string) => {
    const p = person(personId);
    const name = personId === 'pragya' ? 'you' : p.name;
    dispatch({
      type: 'APPLY', changes: [{ id, patch: { ownerId: personId } }],
      toast: `Assigned to ${personId === 'pragya' ? 'you' : p.name}.`,
      last: { id, text: personId === 'pragya' ? 'Assigned to you. It is at the top of your feed.' : `Assigned to ${name}. They will see it at the top of their feed.` },
    });
  }, []);

  const markDone = useCallback((id: string) => {
    const status: Status = 'done';
    dispatch({
      type: 'APPLY', changes: [{ id, patch: { status } }],
      toast: `Marked done: ${short(ITEMS_BY_ID[id].title)}… The source tool is unchanged.`,
      last: { id, text: `Marked done. Moved out of your feed; the ${ITEMS_BY_ID[id].source === 'jira' ? 'Jira ticket' : 'source item'} is unchanged.` },
    });
  }, []);

  const snooze = useCallback((id: string, until: string) => {
    const when = formatWhen(until, ref.current.now);
    dispatch({
      type: 'APPLY', changes: [{ id, patch: { snoozedUntil: until } }],
      toast: `Snoozed until ${when}.`,
      last: { id, text: `Snoozed until ${when.startsWith('tomorrow') ? `tomorrow (${formatTime(until)})` : when}. It returns to your feed then.` },
    });
  }, []);

  const unsnooze = useCallback((id: string) => {
    dispatch({ type: 'APPLY', changes: [{ id, patch: { snoozedUntil: undefined } }], toast: 'Back in your feed.', last: { id, text: 'Unsnoozed. It is back in your feed.' } });
  }, []);

  const reopen = useCallback((id: string) => {
    dispatch({
      type: 'APPLY', changes: [{ id, patch: { status: undefined } }],
      toast: `Reopened: ${short(ITEMS_BY_ID[id].title)}…`,
      last: { id, text: 'Reopened. It is back in your feed.' },
    });
  }, []);

  const markAllDone = useCallback(() => {
    const ids = ref.current.allItems.filter((i) => i.isActive).map((i) => i.id);
    if (ids.length === 0) return;
    dispatch({ type: 'APPLY', changes: ids.map((id) => ({ id, patch: { status: 'done' as Status } })), toast: `Cleared ${ids.length} items. The source tools are unchanged.` });
  }, []);

  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const resetDemo = useCallback(() => { clearTimeout(retryTimer.current); dispatch({ type: 'RESET' }); }, []);
  const dismissToast = useCallback(() => dispatch({ type: 'DISMISS_TOAST' }), []);
  const failGithub = useCallback(() => {
    const d = new Date(Date.now() - 3 * 60_000);
    dispatch({ type: 'GITHUB_FAIL', sync: formatTime(d) });
  }, []);
  const retryGithub = useCallback(() => {
    dispatch({ type: 'GITHUB_RETRY' });
    clearTimeout(retryTimer.current);
    retryTimer.current = setTimeout(() => {
      const n = deriveItems(ref.current.overrides, ref.current.now).filter((i) => i.source === 'github' && i.isActive).length;
      dispatch({ type: 'GITHUB_BACK', n });
    }, 1200);
  }, []);
  const setTileFailed = useCallback((f: boolean) => dispatch({ type: 'TILE_FAIL', failed: f }), []);
  const triggerSummaryDemo = useCallback(() => dispatch({ type: 'SUMMARY_DEMO' }), []);

  const value: Ctx = {
    state, allItems, items, assign, markDone, snooze, unsnooze, reopen, markAllDone, undo, resetDemo,
    dismissToast, failGithub, retryGithub, setTileFailed, triggerSummaryDemo,
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore must be used inside StoreProvider');
  return c;
}

/** Ranked items with overrides applied, plus the common slices pages need. */
export function useItems() {
  const { items, allItems } = useStore();
  return useMemo(
    () => ({
      /** Every visible item, ranked (done and snoozed included). */
      items,
      /** Not done, not snoozed, source reachable. */
      active: items.filter((i) => i.isActive),
      snoozed: items.filter((i) => i.isSnoozed),
      /** Look up an item by id, including items from a failed source. */
      byId: (id: string) => allItems.find((i) => i.id === id),
      people: PEOPLE,
      person,
    }),
    [items, allItems],
  );
}
