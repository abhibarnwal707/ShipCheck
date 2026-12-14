// Creates the demo data: project PAY, releases, issues PAY-304..321, open bug PAY-322,
// the blocker link and the runbook page.
//
//   ATL_SITE=https://you.atlassian.net ATL_EMAIL=you@example.com ATL_TOKEN=... npm run seed
//   npm run seed -- --reset   put Jira and Confluence back to the "before the fixes" state
//
// Safe to run again: existing items are kept.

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
const FILLER = 'shipcheck-filler';
const BLOCKER_NUMBER = 322;
const FIRST_RELEASE_NUMBER = 304;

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

async function createIssue(summary, type = 'Task') {
  const created = await call('POST', '/rest/api/3/issue', {
    fields: { project: { key: PROJECT }, issuetype: { name: type }, summary },
  });
  return created.key;
}

async function transition(key, category) {
  const issue = await getIssue(key);
  if (issue.fields.status.statusCategory.key === category) return;
  const { transitions } = await call('GET', `/rest/api/3/issue/${key}/transitions`);
  const target = transitions.find((t) => t.to.statusCategory.key === category);
  if (!target) throw new Error(`No transition from ${issue.fields.status.name} to ${category} on ${key}`);
  await call('POST', `/rest/api/3/issue/${key}/transitions`, { transition: { id: target.id } });
}

const setFixVersion = (key, name) => call('PUT', `/rest/api/3/issue/${key}`, { fields: { fixVersions: [{ name }] } });

async function ensureIssues() {
  if (await getIssue(`${PROJECT}-${BLOCKER_NUMBER}`)) return;
  if (await getIssue(`${PROJECT}-${FIRST_RELEASE_NUMBER}`)) {
    throw new Error('Seeding stopped half way last time. Delete project PAY permanently and run again.');
  }
  // A few finished issues for each older release, then filler.
  const probe = await createIssue('filler');
  await call('DELETE', `/rest/api/3/issue/${probe}`);
  const probeNumber = Number(probe.split('-')[1]);
  if (probeNumber === 1) {
    for (const [name] of OLDER) {
      for (let i = 1; i <= 3; i += 1) {
        const key = await createIssue(`Payments ${name} change ${i}`);
        await setFixVersion(key, name);
        await transition(key, 'done');
      }
    }
  }
  const scan = await createIssue('filler');
  await call('DELETE', `/rest/api/3/issue/${scan}`);
  const current = Number(scan.split('-')[1]);
  if (current >= FIRST_RELEASE_NUMBER) throw new Error(`PAY is already at ${scan}. Use a fresh PAY project.`);
  if (current < FIRST_RELEASE_NUMBER - 1) await burnRange(current, FIRST_RELEASE_NUMBER - 1);

  for (let i = 0; i < RELEASE_SUMMARIES.length; i += 1) {
    const expected = `${PROJECT}-${FIRST_RELEASE_NUMBER + i}`;
    const key = await createIssue(RELEASE_SUMMARIES[i]);
    if (key !== expected) throw new Error(`Expected ${expected} but Jira created ${key}`);
  }
  const bug = await createIssue('Refunds are retried twice after a gateway timeout', 'Bug');
  if (bug !== `${PROJECT}-${BLOCKER_NUMBER}`) throw new Error(`Expected PAY-322 but Jira created ${bug}`);
}

// Issue numbers are never reused, so throwaway issues move the counter up to PAY-304.
async function burnRange(current, upTo) {
  let last = current;
  while (last < upTo) {
    const count = Math.min(50, upTo - last);
    const { issues } = await call('POST', '/rest/api/3/issue/bulk', {
      issueUpdates: Array.from({ length: count }, () => ({
        fields: { project: { key: PROJECT }, issuetype: { name: 'Task' }, summary: 'filler', labels: [FILLER] },
      })),
    });
    last = Math.max(...issues.map((i) => Number(i.key.split('-')[1])));
    for (const { key } of issues) await call('DELETE', `/rest/api/3/issue/${key}`);
    process.stdout.write(`\rAdvancing issue numbers: ${last}/${upTo}`);
  }
  process.stdout.write('\n');
}

async function ensureReleaseState() {
  for (let i = 0; i < RELEASE_SUMMARIES.length; i += 1) {
    const key = `${PROJECT}-${FIRST_RELEASE_NUMBER + i}`;
    await setFixVersion(key, RELEASE);
    await transition(key, 'done');
  }
  await transition(`${PROJECT}-${BLOCKER_NUMBER}`, 'new');
}

async function ensureBlockerLink() {
  const blocked = `${PROJECT}-311`;
  const blocker = `${PROJECT}-${BLOCKER_NUMBER}`;
  const linked = async () => (await getIssue(blocked)).fields.issuelinks
    .find((l) => l.type.inward === 'is blocked by' && l.inwardIssue?.key === blocker);
  if (await linked()) return;
  await call('POST', '/rest/api/3/issueLink', {
    type: { name: 'Blocks' }, inwardIssue: { key: blocker }, outwardIssue: { key: blocked },
  });
  if (!(await linked())) throw new Error(`The link between ${blocked} and ${blocker} has the wrong direction`);
}

async function ensureRunbook() {
  if (!(await call('GET', `/wiki/rest/api/space/${PROJECT}`, null, { allow: [404] }))) {
    await call('POST', '/wiki/rest/api/space', { key: PROJECT, name: 'Payments' });
  }
  const space = (await call('GET', `/wiki/api/v2/spaces?keys=${PROJECT}`)).results[0];
  const found = await call('GET', `/wiki/api/v2/pages?space-id=${space.id}&title=${encodeURIComponent(PAGE_TITLE)}`);
  const body = {
    representation: 'storage',
    value: `<h2>Refund retries</h2><p>A failed refund is retried once, after 60 seconds.</p><h2>Release 2.4</h2><p>Covers ${PROJECT}-311, ${PROJECT}-308 and ${PROJECT}-320.</p>`,
  };
  let page = found.results[0];
  if (!page) {
    page = await call('POST', '/wiki/api/v2/pages', { spaceId: space.id, status: 'current', title: PAGE_TITLE, body });
    console.log('Created the runbook page');
  }
  await call('POST', `/wiki/rest/api/content/${page.id}/label`, [{ prefix: 'global', name: `${PROJECT}-${RELEASE}`.toLowerCase() }]);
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
await ensureIssues();
await ensureReleaseState();
await ensureBlockerLink();
await ensureRunbook();
await verify();
if (reset) {
  console.log('Jira is reset. The runbook is only older than the code, and a PR only unreviewed, after a new unapproved merge.');
}
