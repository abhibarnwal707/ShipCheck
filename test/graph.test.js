import { beforeEach, expect, it, vi } from 'vitest';

const requestTeamworkGraph = vi.fn();
vi.mock('@forge/api', () => ({ default: { asUser: () => ({ requestTeamworkGraph }) } }));
const { getPullRequests } = await import('../src/engine/gather/graph.js');

const page = (values, pageInfo = { hasNextPage: false }) => ({
  json: async () => ({ data: { customQuery: { edges: values.map((value) => ({ node: { columns: [{ key: 'pr', value }] } })), pageInfo } } }),
});
const issue = { id: '10019', key: 'PAY-20' };

beforeEach(() => { process.env.TWG_PR_QUERY_KEY = 'key'; requestTeamworkGraph.mockReset(); });

it('maps pull requests and follows pages', async () => {
  requestTeamworkGraph
    .mockResolvedValueOnce(page([{ id: 'a', data: { title: 'A', status: 'MERGED', reviewers: [] } }], { hasNextPage: true, endCursor: 'c1' }))
    .mockResolvedValueOnce(page([{ id: 'b', data: { title: 'B', status: 'OPEN', reviewers: [{ approvalStatus: 'APPROVED' }] } }]));
  const prs = await getPullRequests([issue], 'cloud');
  expect(prs.map((p) => [p.title, p.status, p.issueKeys])).toEqual([['A', 'MERGED', ['PAY-20']], ['B', 'OPEN', ['PAY-20']]]);
  expect(requestTeamworkGraph.mock.calls[0][1].queryParams).toEqual({ issueAri: 'ari:cloud:jira:cloud:issue/10019' });
  expect(requestTeamworkGraph.mock.calls[1][1].after).toBe('c1');
});

it('fails loudly when pull requests come back without details', async () => {
  requestTeamworkGraph.mockResolvedValueOnce(page([{ id: 'a', data: null }]));
  await expect(getPullRequests([issue], 'cloud')).rejects.toThrow('without their details');
});

it('treats GraphQL errors in a 200 response as failures', async () => {
  requestTeamworkGraph.mockResolvedValueOnce({ status: 200, json: async () => ({ data: { customQuery: null }, errors: [{ message: 'QUERY_NOT_FOUND' }] }) });
  await expect(getPullRequests([issue], 'cloud')).rejects.toThrow('QUERY_NOT_FOUND');
});
