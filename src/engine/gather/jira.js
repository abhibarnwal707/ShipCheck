import api, { route } from '@forge/api';
import { json } from '../http.js';
import { UserError } from '../errors.js';

const PROJECT_KEY = /^[A-Za-z][A-Za-z0-9_]{0,19}$/;
const FIELDS = ['summary', 'status', 'issuetype', 'assignee', 'reporter', 'issuelinks', 'updated'];

export function assertProjectKey(project) {
  if (!PROJECT_KEY.test(project ?? '')) throw new UserError(`"${project}" is not a valid project key`);
  return project.toUpperCase();
}

const jira = () => api.asUser();

export async function getSiteUrl() {
  const info = await json(await jira().requestJira(route`/rest/api/3/serverInfo`), 'Reading site info');
  return info.baseUrl;
}

export async function listVersions(project) {
  const response = await jira().requestJira(route`/rest/api/3/project/${assertProjectKey(project)}/versions`);
  if (response.status === 404) throw new UserError(`Project ${project} was not found, or you cannot see it`);
  const versions = await json(response, 'Listing versions');
  return versions.map((v) => ({
    id: v.id, name: v.name, released: Boolean(v.released), archived: Boolean(v.archived), releaseDate: v.releaseDate ?? null,
  }));
}

const person = (user) => (user ? {
  accountId: user.accountId, displayName: user.displayName, avatarUrl: user.avatarUrls?.['32x32'] ?? null,
} : null);

export function normaliseIssue(issue, siteUrl) {
  const { fields } = issue;
  const url = (key) => `${siteUrl}/browse/${key}`;
  const blockedBy = (fields.issuelinks ?? [])
    .filter((l) => l.type?.inward === 'is blocked by' && l.inwardIssue)
    .map(({ inwardIssue: other }) => ({
      key: other.key,
      summary: other.fields?.summary,
      type: other.fields?.issuetype?.name ?? null,
      statusCategory: other.fields?.status?.statusCategory?.key,
      url: url(other.key),
    }));
  return {
    id: issue.id,
    key: issue.key,
    url: url(issue.key),
    summary: fields.summary,
    status: fields.status?.name,
    statusCategory: fields.status?.statusCategory?.key,
    assignee: person(fields.assignee),
    reporter: person(fields.reporter),
    blockedBy,
  };
}

export async function getReleaseIssues(project, release, siteUrl) {
  const escaped = String(release).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const jql = `project = "${assertProjectKey(project)}" AND fixVersion = "${escaped}" ORDER BY key ASC`;
  const issues = [];
  let nextPageToken;
  do {
    const response = await jira().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql, fields: FIELDS, maxResults: 100, nextPageToken }),
    });
    const page = await json(response, 'Searching issues');
    issues.push(...page.issues.map((issue) => normaliseIssue(issue, siteUrl)));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken);
  return issues;
}
