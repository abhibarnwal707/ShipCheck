import api from '@forge/api';

const PR_FIELDS = `... on ExternalPullRequest {
  displayId title url status createdAt lastUpdatedAt
  author { name }
  reviewers { approvalStatus user { name } }
}`;
const TEAM_FIELDS = '... on AtlassianTeam { displayName }';

const document = (operation, fields) => `
query ${operation}($queryKey: String!, $queryParams: CypherRequestParams, $after: String) {
  customQuery(queryKey: $queryKey, queryParams: $queryParams, first: 25, after: $after) {
    edges { node { columns { key value { __typename ... on CypherQueryResultNode { id data { __typename ${fields} } } } } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

const PR_DOCUMENT = document('shipcheck_issuePullRequests', PR_FIELDS);
const TEAM_DOCUMENT = document('shipcheck_userTeams', TEAM_FIELDS);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isRateLimit = (errors) => errors?.some((e) => `${e.message} ${e.extensions?.code}`.includes('RATE_LIMIT_EXCEEDED'));

async function execute(query, variables) {
  for (let attempt = 0; ; attempt += 1) {
    const response = await api.asUser().requestTeamworkGraph(query, variables);
    const body = await response.json();
    // GraphQL errors can arrive with HTTP 200, so check both.
    if (body.data?.customQuery && !body.errors?.length) return body.data.customQuery;
    if (isRateLimit(body.errors) && attempt < 3) {
      await sleep(500 * 2 ** attempt);
      continue;
    }
    throw new Error(body.errors?.map((e) => e.message).join('; ') || `Teamwork Graph returned ${response.status}`);
  }
}

/** All result nodes of a persisted query, across pages. */
export async function queryNodes(query, queryKey, queryParams) {
  const nodes = [];
  let after = null;
  do {
    const { edges, pageInfo } = await execute(query, { queryKey, queryParams, after });
    for (const edge of edges ?? []) {
      for (const column of edge.node?.columns ?? []) {
        if (column.value?.id) nodes.push({ id: column.value.id, ...(column.value.data ?? { missingData: true }) });
      }
    }
    after = pageInfo?.hasNextPage ? pageInfo.endCursor : null;
  } while (after);
  return nodes;
}

// The graph's User type has no accountId, so pull request people are known by name.
const user = (u) => (u?.name ? { accountId: null, displayName: u.name } : null);

export function toPullRequest(node) {
  return {
    id: node.id ?? node.url,
    displayId: node.displayId ?? null,
    title: node.title ?? 'Pull request',
    url: node.url,
    status: node.status,
    author: user(node.author),
    reviewers: (node.reviewers ?? []).map((r) => ({ approvalStatus: r.approvalStatus, user: user(r.user) })),
    createdAt: node.createdAt,
    lastUpdatedAt: node.lastUpdatedAt,
    issueKeys: [],
  };
}

async function inBatches(items, size, worker) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(worker));
}

export async function getPullRequests(issues, cloudId) {
  const queryKey = process.env.TWG_PR_QUERY_KEY;
  if (!queryKey) throw new Error('TWG_PR_QUERY_KEY is not set');
  const byId = new Map();
  await inBatches(issues, 6, async (issue) => {
    const nodes = await queryNodes(PR_DOCUMENT, queryKey, { issueAri: `ari:cloud:jira:${cloudId}:issue/${issue.id}` });
    const blank = nodes.filter((node) => node.missingData);
    if (blank.length > 0) {
      console.error('Teamwork Graph returned pull requests without details', JSON.stringify(blank.slice(0, 3)));
      throw new Error('Teamwork Graph returned pull requests without their details');
    }
    for (const node of nodes) {
      const pr = byId.get(node.id ?? node.url) ?? toPullRequest(node);
      pr.issueKeys.push(issue.key);
      byId.set(pr.id, pr);
    }
  });
  return [...byId.values()];
}

/** Team name per accountId. Returns an empty map when the team query is not configured. */
export async function getTeams(accountIds) {
  const queryKey = process.env.TWG_TEAM_QUERY_KEY;
  const teams = new Map();
  if (!queryKey) return teams;
  await inBatches(accountIds, 6, async (accountId) => {
    const nodes = await queryNodes(TEAM_DOCUMENT, queryKey, { userAri: `ari:cloud:identity::user/${accountId}` });
    if (nodes[0]?.displayName) teams.set(accountId, nodes[0].displayName);
  });
  return teams;
}
