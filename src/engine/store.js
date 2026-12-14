import { kvs } from '@forge/kvs';

const HISTORY_LIMIT = 20;
const safe = (value) => String(value).replace(/[^a-zA-Z0-9._\s-]/g, '_');
const key = (kind, project, release) => `${kind}:${safe(project)}:${safe(release)}`;

// Reports are gathered with one user's permissions, so the cache is per user.
export async function getLatest(project, release, accountId) {
  return (await kvs.get(`${key('latest', project, release)}:${safe(accountId)}`)) ?? null;
}

export async function getHistory(project, release) {
  return (await kvs.get(key('history', project, release))) ?? [];
}

export async function saveReport(report, accountId) {
  const { project, release, score, verdict, checkedAt } = report;
  if (accountId) await kvs.set(`${key('latest', project, release)}:${safe(accountId)}`, report);
  const history = await getHistory(project, release);
  await kvs.set(key('history', project, release), [...history, { score, verdict, checkedAt }].slice(-HISTORY_LIMIT));
}
