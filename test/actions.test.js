import { describe, expect, it, vi } from 'vitest';
import { buildReport } from '../src/engine/report.js';
import { demoContext } from './fixtures.js';

vi.mock('../src/engine/runShipCheck.js', () => ({ runShipCheck: vi.fn() }));
vi.mock('../src/engine/gather/jira.js', () => ({
  assertProjectKey: (p) => p.toUpperCase(),
  listVersions: vi.fn(async () => [
    { name: '2.5', released: false, archived: false, releaseDate: null },
    { name: '2.4', released: false, archived: false, releaseDate: '2026-12-20' },
    { name: '2.3', released: true, archived: false, releaseDate: '2026-11-01' },
  ]),
}));

const { runShipCheck } = await import('../src/engine/runShipCheck.js');
const { listReleases } = await import('../src/actions/listReleases.js');
const { getReleaseReadiness } = await import('../src/actions/getReleaseReadiness.js');
const { explainFinding } = await import('../src/actions/explainFinding.js');

const context = { accountId: 'u1', installContext: 'ari:cloud:jira::site/cloud-1' };
const input = { project: 'PAY', release: '2.4' };

describe('actions', () => {
  it('lists unreleased versions, nearest first', async () => {
    const result = await listReleases({ project: 'pay' });
    expect(result.releases.map((r) => r.name)).toEqual(['2.4', '2.5']);
  });

  it('trims the report to ten findings and stays under 100 KB', async () => {
    const big = demoContext();
    big.issues.forEach((i) => { i.statusCategory = 'new'; });
    runShipCheck.mockResolvedValue(buildReport(big));
    const result = await getReleaseReadiness(input, context);
    expect(result.findings).toHaveLength(10);
    expect(result.totalFindings).toBeGreaterThan(10);
    expect(JSON.stringify(result).length).toBeLessThan(100_000);
    expect(runShipCheck).toHaveBeenLastCalledWith('PAY', '2.4', { refresh: false, cloudId: 'cloud-1', accountId: 'u1' });
  });

  it('explains one finding', async () => {
    runShipCheck.mockResolvedValue(buildReport(demoContext()));
    const result = await explainFinding({ ...input, findingId: 'open-blocker:PAY-311' }, context);
    expect(result.rule.pointsPerFailure).toBe(15);
  });

  it('rejects missing inputs', async () => {
    await expect(getReleaseReadiness({ project: 'PAY' }, context)).rejects.toThrow('release');
  });
});
