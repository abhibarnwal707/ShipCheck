import { personKey } from './util.js';

export const meta = { id: 'bus-factor', label: 'Bus factor', penalty: 5, cap: 5, severity: 'low', needs: ['issues'] };

const THRESHOLD = 0.6;
const MIN_ITEMS = 3;

export default function busFactor({ issues, pullRequests }) {
  const authored = [
    ...issues.map((issue) => ({ person: issue.reporter, url: issue.url, label: issue.key })),
    ...(pullRequests ?? []).map((pr) => ({ person: pr.author, url: pr.url, label: pr.displayId })),
  ];
  if (authored.length < MIN_ITEMS) return [];
  const counts = new Map();
  for (const { person } of authored) {
    const key = personKey(person);
    if (!key) continue;
    const entry = counts.get(key) ?? { person, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  const top = [...counts.values()].sort((a, b) => b.count - a.count)[0];
  if (!top || top.count / authored.length <= THRESHOLD) return [];
  const percent = Math.round((top.count / authored.length) * 100);
  return [{
    id: `${meta.id}:${personKey(top.person)}`,
    title: `${top.person.displayName} authored ${percent}% of this release's issues and PRs`,
    subjects: [],
    evidence: [],
    owner: top.person,
    suggestedFix: 'Pair a second person on this release so knowledge is not held by one',
  }];
}
