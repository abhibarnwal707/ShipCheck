import { describe, expect, it } from 'vitest';
import { CHECKS } from '../src/engine/checks/index.js';
import { evaluate, verdictFor } from '../src/engine/score.js';
import { demoContext, fixedContext } from './fixtures.js';

const run = (id, context) => CHECKS.find((c) => c.id === id).run(context);

const breakers = {
  unfinished: (c) => { c.issues[0].statusCategory = 'indeterminate'; },
  'open-blocker': (c) => { c.issues[0].blockedBy = [{ key: 'PAY-900', statusCategory: 'new' }]; },
  'unreviewed-merge': (c) => { c.pullRequests[0].reviewers = [{ approvalStatus: 'NEEDSWORK' }]; },
  'open-pr': (c) => { c.pullRequests[0].status = 'DRAFT'; },
  'stale-docs': (c) => { c.pages[0].lastModified = '2026-12-01T00:00:00Z'; },
  'bus-factor': (c) => { c.issues.forEach((i) => { i.reporter = { accountId: 'x', displayName: 'X' }; }); c.pullRequests = []; },
};

describe.each(CHECKS.map((c) => c.id))('%s', (id) => {
  const clean = () => {
    const context = fixedContext();
    if (id === 'bus-factor') {
      context.issues.forEach((issue, i) => { issue.reporter = { accountId: `p${i}`, displayName: `P${i}` }; });
      context.pullRequests = [];
    }
    return context;
  };

  it('passes on clean data', () => expect(run(id, clean())).toEqual([]));
  it('fails on broken data', () => {
    const context = clean();
    breakers[id](context);
    expect(run(id, context).length).toBeGreaterThan(0);
  });
});

describe('score', () => {
  it('gives the demo release 58 / CAUTION with four findings', () => {
    const result = evaluate(demoContext());
    expect(result).toMatchObject({ score: 58, verdict: 'CAUTION' });
    expect(result.findings.map((f) => f.check).sort()).toEqual(['bus-factor', 'open-blocker', 'stale-docs', 'unreviewed-merge']);
  });

  it('gives the fixed release 95 / SHIP', () => {
    expect(evaluate(fixedContext())).toMatchObject({ score: 95, verdict: 'SHIP' });
  });

  it('caps the points a check can cost', () => {
    const context = fixedContext();
    context.issues.slice(0, 5).forEach((i) => { i.statusCategory = 'new'; });
    const unfinished = evaluate(context).findings.filter((f) => f.check === 'unfinished');
    expect(unfinished.map((f) => f.penalty)).toEqual([10, 10, 10, 0, 0]);
  });

  it('forces HOLD on a critical finding', () => {
    expect(verdictFor(99, [{ severity: 'critical' }])).toBe('HOLD');
    expect(verdictFor(54, [])).toBe('HOLD');
  });

  it('skips, rather than passes, checks without data', () => {
    const result = evaluate({ ...demoContext(), pullRequests: null });
    expect(result.skipped).toEqual(['unreviewed-merge', 'open-pr', 'stale-docs']);
    expect(result.passed).not.toContain('open-pr');
  });
});
