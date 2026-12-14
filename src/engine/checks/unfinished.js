import { isDone, link } from './util.js';

export const meta = { id: 'unfinished', label: 'Unfinished work', penalty: 10, cap: 30, severity: 'critical', needs: ['issues'] };

export default function unfinished({ issues }) {
  return issues
    .filter((issue) => !isDone(issue))
    .map((issue) => ({
      id: `${meta.id}:${issue.key}`,
      title: `${issue.key} is not done (${issue.status})`,
      subjects: [issue.key],
      evidence: [link(issue.key, issue.url)],
      owner: issue.assignee ?? issue.reporter ?? null,
      suggestedFix: `Finish ${issue.key} or move it out of this release`,
    }));
}
