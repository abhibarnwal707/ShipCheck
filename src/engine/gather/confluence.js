import api, { route } from '@forge/api';
import { json } from '../http.js';

// Confluence labels cannot contain dots, spaces and most punctuation: "PAY", "2.4" -> "pay-2-4".
export const releaseLabel = (project, release) => `${project}-${release}`.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');

export function buildCql(project, release, issueKeys) {
  const label = releaseLabel(project, release);
  const mentions = issueKeys.slice(0, 50).map((key) => `text ~ "\\"${key}\\""`);
  return `type = page AND (${[`label = "${label}"`, ...mentions].join(' OR ')})`;
}

export async function getRelatedPages(project, release, issueKeys, siteUrl) {
  const cql = buildCql(project, release, issueKeys);
  const response = await api.asUser().requestConfluence(
    route`/wiki/rest/api/search?cql=${cql}&limit=50&expand=content.history.lastUpdated`,
    { headers: { Accept: 'application/json' } },
  );
  const body = await json(response, 'Searching Confluence');
  return body.results
    .filter((result) => result.content)
    .map((result) => {
      const updated = result.content.history?.lastUpdated;
      return {
        id: result.content.id,
        title: result.content.title,
        url: `${siteUrl}/wiki${result.url}`,
        lastModified: updated?.when ?? result.lastModified,
        owner: updated?.by?.accountId ? {
          accountId: updated.by.accountId, displayName: updated.by.displayName,
        } : null,
      };
    });
}
