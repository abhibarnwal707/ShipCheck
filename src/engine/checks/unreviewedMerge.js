import { link } from './util.js';

export const meta = { id: 'unreviewed-merge', label: 'Unreviewed merge', penalty: 12, cap: 24, severity: 'high', needs: ['pullRequests'] };

export default function unreviewedMerge({ pullRequests }) {
  return pullRequests
    .filter((pr) => pr.status === 'MERGED' && !pr.reviewers.some((r) => r.approvalStatus === 'APPROVED'))
    .map((pr) => ({
      id: `${meta.id}:${pr.id}`,
      title: `"${pr.title}" was merged without an approval`,
      subjects: pr.issueKeys,
      evidence: [link(pr.displayId ? `PR ${pr.displayId}` : 'Pull request', pr.url)],
      owner: pr.author ?? null,
      suggestedFix: 'Get a reviewer to approve the merged change, or revert it',
    }));
}
