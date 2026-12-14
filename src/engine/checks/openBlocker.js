import { isDone, link } from './util.js';

export const meta = { id: 'open-blocker', label: 'Open blocker', penalty: 15, cap: 30, severity: 'high', needs: ['issues'] };

export default function openBlocker({ issues }) {
  const inRelease = new Set(issues.map((issue) => issue.key));
  return issues.flatMap((issue) => {
    const blockers = (issue.blockedBy ?? []).filter((b) => !isDone(b) && !inRelease.has(b.key));
    if (blockers.length === 0) return [];
    const keys = blockers.map((b) => b.key).join(', ');
    const kind = blockers.length === 1 && blockers[0].type ? blockers[0].type.toLowerCase() : 'issue';
    return [{
      id: `${meta.id}:${issue.key}`,
      title: `${issue.key} is blocked by open ${kind} ${keys}`,
      subjects: [issue.key, ...blockers.map((b) => b.key)],
      evidence: [link(issue.key, issue.url), ...blockers.map((b) => link(b.key, b.url))],
      owner: blockers[0].assignee ?? issue.assignee ?? null,
      suggestedFix: `Resolve ${keys} or move ${issue.key} out of this release`,
    }];
  });
}
