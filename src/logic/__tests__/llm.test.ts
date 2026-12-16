import { describe, expect, it } from 'vitest';
import { validateQuery, validateSummary } from '../llmValidate';
import { buildSummary } from '../summary';
import { deriveItems } from '../derive';
import { summarize, parseQuestion, LLM_ENABLED } from '../llm';
import { parseQuery } from '../searchParser';

const ids = new Set(['it-01', 'it-02', 'it-03']);
const line = (itemIds: unknown, text = 'A valid sentence about the work.') => ({ text, itemIds });

describe('validateSummary', () => {
  it('accepts 3-5 lines that cite known ids', () => {
    const ok = validateSummary({ lines: [line(['it-01']), line(['it-02']), line(['it-03', 'it-01'])] }, ids);
    expect(ok).toHaveLength(3);
  });
  it('rejects a line with no source, an unknown id, wrong count, or wrong shape', () => {
    expect(validateSummary({ lines: [line([]), line(['it-02']), line(['it-03'])] }, ids)).toBeNull();
    expect(validateSummary({ lines: [line(['it-99']), line(['it-02']), line(['it-03'])] }, ids)).toBeNull();
    expect(validateSummary({ lines: [line(['it-01']), line(['it-02'])] }, ids)).toBeNull();
    expect(validateSummary({ lines: 'nope' }, ids)).toBeNull();
    expect(validateSummary(null, ids)).toBeNull();
    expect(validateSummary({ lines: [line(['it-01'], 'x'), line(['it-02']), line(['it-03'])] }, ids)).toBeNull();
  });
});

describe('validateQuery', () => {
  it('accepts allowed filters and builds labels', () => {
    const q = validateQuery({ intent: 'who', filters: [{ key: 'status', value: 'blocked' }, { key: 'topic', value: 'Payments' }] });
    expect(q?.filters.map((f) => f.label)).toEqual(['Status: Blocked', 'Topic: Payments']);
  });
  it('rejects unknown keys, values, intents and empty results', () => {
    expect(validateQuery({ intent: 'who', filters: [{ key: 'colour', value: 'red' }] })).toBeNull();
    expect(validateQuery({ intent: 'who', filters: [{ key: 'status', value: 'exploded' }] })).toBeNull();
    expect(validateQuery({ intent: 'dance', filters: [] })).toBeNull();
    expect(validateQuery({ intent: 'list', filters: [] })).toBeNull();
    expect(validateQuery('{}')).toBeNull();
  });
  it('keeps a keyword only when there are no filters', () => {
    expect(validateQuery({ intent: 'list', filters: [], keyword: ' acme ' })).toMatchObject({ keyword: 'acme' });
  });
});

describe('with no endpoint configured', () => {
  it('is off and returns exactly the rule-based results', async () => {
    expect(LLM_ENABLED).toBe(false);
    const now = new Date();
    const items = deriveItems({}, now);
    expect(await summarize(items, now)).toEqual(buildSummary(items, now));
    expect(await parseQuestion('Who is blocked on payments?')).toEqual(parseQuery('Who is blocked on payments?'));
  });
});
