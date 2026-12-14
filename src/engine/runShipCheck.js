import * as jira from './gather/jira.js';
import * as confluence from './gather/confluence.js';
import * as graph from './gather/graph.js';
import * as github from './gather/github.js';
import { buildReport } from './report.js';
import * as store from './store.js';
import { UserError } from './errors.js';

const FRESH_MS = 10 * 60 * 1000;

async function attempt(load, notes, message) {
  try {
    return await load();
  } catch (error) {
    console.error(message, error.message);
    notes.push(message);
    return null;
  }
}

export async function gatherContext(project, release, cloudId) {
  const siteUrl = await jira.getSiteUrl();
  const issues = await jira.getReleaseIssues(project, release, siteUrl);
  if (issues.length === 0) throw new UserError(`No issues found in ${project} release "${release}"`);
  const notes = [];
  const keys = issues.map((issue) => issue.key);
  const useGithub = process.env.PR_SOURCE === 'github';
  // Teamwork Graph first; GitHub only when configured as the source or as the backup.
  const loadPullRequests = async () => {
    if (useGithub) return github.getPullRequests(keys);
    try {
      return await graph.getPullRequests(issues, cloudId);
    } catch (error) {
      if (!process.env.GITHUB_REPO) throw error;
      console.error('Teamwork Graph failed, reading GitHub instead', error.message);
      notes.push('Pull requests were read from GitHub because Teamwork Graph was unavailable.');
      return github.getPullRequests(keys);
    }
  };

  const [pullRequests, pages] = await Promise.all([
    attempt(
      loadPullRequests,
      notes, 'Pull request data unavailable; PR checks skipped.',
    ),
    attempt(
      () => confluence.getRelatedPages(project, release, keys, siteUrl),
      notes, 'Confluence data unavailable; docs check skipped.',
    ),
  ]);
  if (pullRequests?.length === 0) {
    notes.push('No linked pull requests were found. If there should be some, check the data source setup.');
  }
  return { project, release, issues, pullRequests, pages, notes };
}

async function addTeams(report) {
  const owners = report.findings.map((f) => f.owner).filter((owner) => owner?.accountId);
  if (owners.length === 0) return;
  try {
    const teams = await graph.getTeams([...new Set(owners.map((o) => o.accountId))]);
    for (const finding of report.findings) {
      const team = teams.get(finding.owner?.accountId);
      if (team) finding.owner = { ...finding.owner, team };
    }
  } catch (error) {
    console.error('Team lookup failed', error.message);
  }
}

export async function runShipCheck(project, release, { refresh = false, cloudId, accountId } = {}) {
  const key = jira.assertProjectKey(project);
  if (!release) throw new UserError('A release name is required');

  if (!refresh && accountId) {
    const latest = await store.getLatest(key, release, accountId);
    if (latest && Date.now() - Date.parse(latest.checkedAt) < FRESH_MS) return latest;
  }

  const context = await gatherContext(key, release, cloudId);
  const report = buildReport(context);
  await addTeams(report);
  await store.saveReport(report, accountId);
  return report;
}
