import { link } from './util.js';

export const meta = { id: 'open-pr', label: 'Open or draft pull request', penalty: 8, cap: 16, severity: 'medium', needs: ['pullRequests'] };

export default function openPr({ pullRequests }) {
  return pullRequests
    .filter((pr) => pr.status === 'OPEN' || pr.status === 'DRAFT')
    .map((pr) => ({
      id: `${meta.id}:${pr.id}`,
      title: `"${pr.title}" is still ${pr.status === 'DRAFT' ? 'a draft' : 'open'}`,
      subjects: pr.issueKeys,
      evidence: [link(pr.displayId ? `PR ${pr.displayId}` : 'Pull request', pr.url)],
      owner: pr.author ?? null,
      suggestedFix: 'Merge it after review, or close it if it is not part of this release',
    }));
}
