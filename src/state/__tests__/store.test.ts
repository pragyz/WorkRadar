import { describe, expect, it } from 'vitest';
import { reducer, type State } from '../store';

const base = (): State => ({
  overrides: {}, history: [], toast: null, lastAction: null, now: new Date(),
  githubFailed: false, githubRetrying: false, githubLastSync: '07:10', tileFailed: false, summaryTick: 0,
});
const done = { type: 'APPLY' as const, changes: [{ id: 'it-01', patch: { status: 'done' as const } }], toast: 'Marked done' };

describe('store reducer', () => {
  it('a repeated Mark done is ignored, so Undo brings the item back', () => {
    let s = reducer(base(), done);
    s = reducer(s, done);
    expect(s.history).toHaveLength(1);
    s = reducer(s, { type: 'UNDO' });
    expect(s.overrides['it-01']).toBeUndefined();
  });

  it('a repeated Unsnooze is ignored', () => {
    const un = { type: 'APPLY' as const, changes: [{ id: 'it-05', patch: { snoozedUntil: undefined } }], toast: 'Back' };
    let s: State = { ...base(), overrides: { 'it-05': { snoozedUntil: '2099-01-01T09:00:00Z' } } };
    s = reducer(s, un);
    s = reducer(s, un);
    expect(s.history).toHaveLength(1);
    s = reducer(s, { type: 'UNDO' });
    expect(s.overrides['it-05']?.snoozedUntil).toBe('2099-01-01T09:00:00Z');
  });
  it('ignores a GitHub retry that finishes after Reset', () => {
    let s = reducer(base(), { type: 'GITHUB_FAIL', sync: '07:10' });
    s = reducer(s, { type: 'GITHUB_RETRY' });
    s = reducer(s, { type: 'RESET' });
    const after = reducer(s, { type: 'GITHUB_BACK', n: 3 });
    expect(after).toBe(s);
    expect(after.toast?.text).toBe('Demo data reset.');
  });
});
