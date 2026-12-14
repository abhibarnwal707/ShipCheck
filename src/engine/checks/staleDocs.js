import { link } from './util.js';

export const meta = { id: 'stale-docs', label: 'Stale docs', penalty: 10, cap: 20, severity: 'medium', needs: ['pages', 'pullRequests'] };

export default function staleDocs({ pages, pullRequests }) {
  const merged = pullRequests.filter((pr) => pr.status === 'MERGED' && pr.lastUpdatedAt);
  if (merged.length === 0) return [];
  const newest = merged.reduce((a, b) => (Date.parse(a.lastUpdatedAt) >= Date.parse(b.lastUpdatedAt) ? a : b));
  return pages
    .filter((page) => page.lastModified && Date.parse(page.lastModified) < Date.parse(newest.lastUpdatedAt))
    .map((page) => ({
      id: `${meta.id}:${page.id}`,
      title: `"${page.title}" was last edited before the newest merge`,
      subjects: [],
      evidence: [link(page.title, page.url), link(newest.displayId ? `PR ${newest.displayId}` : newest.title, newest.url)],
      owner: page.owner ?? null,
      suggestedFix: `Update "${page.title}" to match the merged changes`,
    }));
}
