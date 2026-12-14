import { fetch } from '@forge/api';
import { json } from '../http.js';

async function github(path) {
  const token = process.env.GITHUB_TOKEN;
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'shipcheck',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  return json(response, 'GitHub request');
}

async function githubAll(path) {
  const items = [];
  for (let page = 1; page <= 10; page += 1) {
    const batch = await github(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    items.push(...batch);
    if (batch.length < 100) break;
  }
  return items;
}

/** Issue keys named in a PR's branch or title, limited to keys in this release. */
export function matchKeys(pr, issueKeys) {
  const found = `${pr.head?.ref ?? ''} ${pr.title ?? ''}`.toUpperCase().match(/[A-Z][A-Z0-9_]*-\d+/g) ?? [];
  return [...new Set(found)].filter((key) => issueKeys.includes(key));
}

export function approvalFrom(reviews) {
  // The latest non-comment review per person wins.
  const latest = new Map();
  for (const review of reviews) {
    if (review.state !== 'COMMENTED') latest.set(review.user?.login, review.state);
  }
  return [...latest].map(([login, state]) => ({
    login,
    approvalStatus: state === 'APPROVED' ? 'APPROVED' : state === 'CHANGES_REQUESTED' ? 'NEEDSWORK' : 'UNAPPROVED',
  }));
}

export async function getPullRequests(issueKeys) {
  const repo = process.env.GITHUB_REPO;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('GITHUB_REPO is not set to owner/name');
  const pulls = await githubAll(`/repos/${repo}/pulls?state=all`);
  const linked = pulls.map((pr) => ({ pr, keys: matchKeys(pr, issueKeys) })).filter((x) => x.keys.length > 0);
  return Promise.all(linked.map(async ({ pr, keys }) => ({
    id: String(pr.id),
    displayId: `#${pr.number}`,
    title: pr.title,
    url: pr.html_url,
    status: pr.merged_at ? 'MERGED' : pr.state === 'closed' ? 'DECLINED' : pr.draft ? 'DRAFT' : 'OPEN',
    author: { displayName: pr.user?.login },
    reviewers: approvalFrom(await githubAll(`/repos/${repo}/pulls/${pr.number}/reviews`)),
    createdAt: pr.created_at,
    lastUpdatedAt: pr.updated_at,
    issueKeys: keys,
  })));
}
