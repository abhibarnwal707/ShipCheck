// Creates the demo data: project PAY, releases 2.0-2.4, 18 done issues in 2.4, an open bug
// that blocks one of them, and the runbook page. Never deletes anything.
//
//   ATL_SITE=https://you.atlassian.net ATL_EMAIL=you@example.com ATL_TOKEN=... npm run seed
//   npm run seed -- --reset   put Jira and Confluence back to the "before the fixes" state
//
// Safe to run again: seeded issues are found by label and summary, and kept.

import { writeFileSync } from 'node:fs';

const { ATL_SITE, ATL_EMAIL, ATL_TOKEN } = process.env;
if (!ATL_SITE || !ATL_EMAIL || !ATL_TOKEN) {
  console.error('Set ATL_SITE, ATL_EMAIL and ATL_TOKEN.');
  process.exit(1);
}
const site = ATL_SITE.replace(/\/+$/, '');
const auth = `Basic ${Buffer.from(`${ATL_EMAIL}:${ATL_TOKEN}`).toString('base64')}`;
const reset = process.argv.includes('--reset');

const PROJECT = 'PAY';
const RELEASE = '2.4';
const PAGE_TITLE = 'Refund service runbook';

const RELEASE_SUMMARIES = [
  'Add idempotency keys to refunds', 'Validate refund currency', 'Expose refund status endpoint',
  'Log refund state changes', 'Handle partial refunds', 'Add refund webhook',
  'Retry failed settlement calls', 'Retry failed refunds safely', 'Mask card data in logs',
  'Add rate limit to payment API', 'Migrate payout table', 'Show refund reason in admin',
  'Alert on refund queue depth', 'Upgrade payment SDK', 'Cache exchange rates',
  'Document refund error codes', 'Remove legacy refund flag', 'Load test checkout',
];
const OLDER = [['2.0', '2026-08-03'], ['2.1', '2026-09-07'], ['2.2', '2026-10-05'], ['2.3', '2026-11-09']];

async function call(method, path, body, { allow = [] } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(`${site}${path}`, {
      method,
      headers: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 429 && attempt < 5) {
      await new Promise((r) => setTimeout(r, Number(response.headers.get('retry-after') ?? 2) * 1000));
      continue;
    }
    if (allow.includes(response.status)) return null;
    const text = await response.text();
    if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${text.slice(0, 400)}`);
    return text ? JSON.parse(text) : {};
  }
}

const getIssue = (key) => call('GET', `/rest/api/3/issue/${key}?fields=summary,status,issuelinks,fixVersions,labels`, null, { allow: [404] });

async function ensureProject(me) {
  if (await call('GET', `/rest/api/3/project/${PROJECT}`, null, { allow: [404] })) return;
  await call('POST', '/rest/api/3/project', {
    key: PROJECT,
    name: 'Payments',
    projectTypeKey: 'software',
    projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-scrum-classic',
    leadAccountId: me.accountId,
  });
  console.log('Created project PAY');
}

async function ensureVersions() {
  const project = await call('GET', `/rest/api/3/project/${PROJECT}`);
  const existing = await call('GET', `/rest/api/3/project/${PROJECT}/versions`);
  const wanted = [
    ...OLDER.map(([name, releaseDate]) => ({ name, releaseDate, released: true })),
    { name: RELEASE, releaseDate: '2026-12-24', released: false },
  ];
  for (const version of wanted) {
    if (!existing.some((v) => v.name === version.name)) {
      await call('POST', '/rest/api/3/version', { ...version, projectId: Number(project.id) });
    }
  }
}

const SEED = 'shipcheck-seed';
const BUG_SUMMARY = 'Refunds are retried twice after a gateway timeout';
// The release issue that the open bug blocks, and that the unreviewed PR changes.
const BLOCKED_SUMMARY = 'Retry failed refunds safely';

async function search(jql, fields = ['summary']) {
  const found = [];
  let nextPageToken;
  do {
    const page = await call('POST', '/rest/api/3/search/jql', { jql, fields, maxResults: 100, nextPageToken });
    found.push(...page.issues);
    nextPageToken = page.nextPageToken;
  } while (nextPageToken);
  return found;
}

async function transition(key, category) {
  const issue = await getIssue(key);
  if (issue.fields.status.statusCategory.key === category) return;
  const { transitions } = await call('GET', `/rest/api/3/issue/${key}/transitions`);
  const target = transitions.find((t) => t.to.statusCategory.key === category);
  if (!target) throw new Error(`No transition from ${issue.fields.status.name} to ${category} on ${key}`);
  await call('POST', `/rest/api/3/issue/${key}/transitions`, { transition: { id: target.id } });
}

const setFixVersion = (key, name) => call('PUT', `/rest/api/3/issue/${key}`, { fields: { fixVersions: name ? [{ name }] : [] } });

/** Finds seeded issues by summary and creates the missing ones. Keys are whatever Jira assigns. */
async function ensureIssues() {
  const wanted = [
    ...OLDER.flatMap(([name]) => [1, 2, 3].map((i) => ({ summary: `Payments ${name} change ${i}`, version: name, type: 'Task' }))),
    ...RELEASE_SUMMARIES.map((summary) => ({ summary, version: RELEASE, type: 'Task' })),
    { summary: BUG_SUMMARY, version: null, type: 'Bug' },
  ];
  const existing = new Map((await search(`project = ${PROJECT} AND labels = ${SEED}`)).map((i) => [i.fields.summary, i.key]));

  // An earlier version of this script left an issue named "filler"; reuse it.
  const strays = (await search(`project = ${PROJECT} AND summary ~ "filler"`)).filter((i) => i.fields.summary === 'filler');
  for (const stray of strays) {
    const item = wanted.find((w) => !existing.has(w.summary) && w.type === 'Task');
    if (!item) break;
    await call('PUT', `/rest/api/3/issue/${stray.key}`, { fields: { summary: item.summary, labels: [SEED] } });
    existing.set(item.summary, stray.key);
  }

  const keys = {};
  for (const item of wanted) {
    let key = existing.get(item.summary);
    if (!key) {
      key = (await call('POST', '/rest/api/3/issue', {
        fields: { project: { key: PROJECT }, issuetype: { name: item.type }, summary: item.summary, labels: [SEED] },
      })).key;
      console.log(`Created ${key} ${item.summary}`);
    }
    await setFixVersion(key, item.version);
    await transition(key, item.version ? 'done' : 'new');
    keys[item.summary] = key;
  }
  return keys;
}

async function ensureBlockerLink(blocked, blocker) {
  const linked = async () => (await getIssue(blocked)).fields.issuelinks
    .find((l) => l.type.inward === 'is blocked by' && l.inwardIssue?.key === blocker);
  if (await linked()) return;
  await call('POST', '/rest/api/3/issueLink', {
    type: { name: 'Blocks' }, inwardIssue: { key: blocker }, outwardIssue: { key: blocked },
  });
  if (!(await linked())) throw new Error(`The link between ${blocked} and ${blocker} has the wrong direction`);
}

async function ensureRunbook(mentions) {
  if (!(await call('GET', `/wiki/rest/api/space/${PROJECT}`, null, { allow: [404] }))) {
    await call('POST', '/wiki/rest/api/space', { key: PROJECT, name: 'Payments' });
  }
  const space = (await call('GET', `/wiki/api/v2/spaces?keys=${PROJECT}`)).results[0];
  const found = await call('GET', `/wiki/api/v2/pages?space-id=${space.id}&title=${encodeURIComponent(PAGE_TITLE)}`);
  const body = {
    representation: 'storage',
    value: `<h2>Refund retries</h2><p>A failed refund is retried once, after 60 seconds.</p><h2>Release 2.4</h2><p>Covers ${mentions.join(', ')}.</p>`,
  };
  let page = found.results[0];
  if (!page) {
    page = await call('POST', '/wiki/api/v2/pages', { spaceId: space.id, status: 'current', title: PAGE_TITLE, body });
    console.log('Created the runbook page');
  }
  await call('POST', `/wiki/rest/api/content/${page.id}/label`, [{ prefix: 'global', name: `${PROJECT}-${RELEASE}`.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') }]);
}

async function verify() {
  const { issues } = await call('POST', '/rest/api/3/search/jql', {
    jql: `project = ${PROJECT} AND fixVersion = "${RELEASE}"`, fields: ['status'], maxResults: 100,
  });
  const done = issues.filter((i) => i.fields.status.statusCategory.key === 'done').length;
  console.log(`Release ${RELEASE}: ${issues.length} issues, ${done} done (expected 18 and 18).`);
  if (issues.length !== 18 || done !== 18) process.exitCode = 1;
}

const me = await call('GET', '/rest/api/3/myself');
await ensureProject(me);
await ensureVersions();
const keys = await ensureIssues();
const blocked = keys[BLOCKED_SUMMARY];
const blocker = keys[BUG_SUMMARY];
await ensureBlockerLink(blocked, blocker);
await ensureRunbook([blocked, keys['Handle partial refunds'], keys['Document refund error codes']]);
await verify();

// Branch names for scripts/demo-prs.sh: one PR per issue, named after its key.
const pr = (summary, slug) => ({ key: keys[summary], slug, title: `${keys[summary]} ${summary}` });
const demo = {
  blocked, blocker,
  pullRequests: [
    pr('Add idempotency keys to refunds', 'idempotency-keys'),
    pr('Validate refund currency', 'refund-currency'),
    pr('Handle partial refunds', 'partial-refunds'),
    pr('Add refund webhook', 'refund-webhook'),
    { key: blocked, slug: 'refund-retries', title: `${blocked} Refactor refund retries`, unreviewed: true },
    pr('Load test checkout', 'checkout-load'),
  ],
};
writeFileSync(new URL('./demo-keys.json', import.meta.url), `${JSON.stringify(demo, null, 2)}\n`);
console.log(`${blocked} is blocked by ${blocker}. Wrote scripts/demo-keys.json for demo-prs.sh.`);
if (reset) {
  console.log('Jira is reset. Also redo the pull request state (see README).');
}
