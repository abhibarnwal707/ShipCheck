// Synthetic copy of the demo scenario. Replace with a real snapshot once the site is seeded.
const person = (accountId, displayName) => ({ accountId, displayName });
export const ani = person('u1', 'Ani');
export const sam = person('u2', 'Sam');

const url = (key) => `https://demo.atlassian.net/browse/${key}`;

export function demoContext() {
  const issues = Array.from({ length: 18 }, (_, i) => {
    const key = `PAY-${304 + i}`;
    return { id: String(1000 + i), key, url: url(key), status: 'Done', statusCategory: 'done', assignee: ani, reporter: ani, blockedBy: [] };
  });
  issues.find((i) => i.key === 'PAY-311').blockedBy = [
    { key: 'PAY-322', type: 'Bug', statusCategory: 'new', url: url('PAY-322') },
  ];
  const pullRequests = Array.from({ length: 9 }, (_, i) => ({
    id: `pr${i + 1}`,
    displayId: `#${i + 1}`,
    title: i === 3 ? 'Refactor refund retries' : `Change ${i + 1}`,
    url: `https://github.com/demo/repo/pull/${i + 1}`,
    status: 'MERGED',
    author: ani,
    reviewers: i === 3 ? [] : [{ approvalStatus: 'APPROVED', user: sam }],
    lastUpdatedAt: `2026-12-1${i < 8 ? 4 : 5}T10:0${i}:00Z`,
    issueKeys: [`PAY-${304 + i}`],
  }));
  const pages = [{
    id: '501', title: 'Refund service runbook', url: 'https://demo.atlassian.net/wiki/501',
    lastModified: '2026-12-14T09:00:00Z', owner: ani,
  }];
  return { project: 'PAY', release: '2.4', issues, pullRequests, pages, notes: [] };
}

export function fixedContext() {
  const context = demoContext();
  context.issues.find((i) => i.key === 'PAY-311').blockedBy[0].statusCategory = 'done';
  context.pullRequests[3].reviewers = [{ approvalStatus: 'APPROVED', user: sam }];
  context.pages[0].lastModified = '2026-12-16T09:00:00Z';
  return context;
}
