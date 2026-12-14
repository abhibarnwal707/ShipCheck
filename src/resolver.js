import Resolver from '@forge/resolver';
import { listVersions } from './engine/gather/jira.js';
import { runShipCheck } from './engine/runShipCheck.js';
import { getHistory } from './engine/store.js';
import { UserError } from './engine/errors.js';

const resolver = new Resolver();

const define = (name, handler) => resolver.define(name, async (request) => {
  try {
    return { data: await handler(request) };
  } catch (error) {
    console.error(name, error.message);
    return { error: error instanceof UserError ? error.message : 'Something went wrong. Check forge logs for details.' };
  }
});

// The project key comes from Forge context, not from the browser payload.
const projectOf = ({ context }) => context.extension.project.key;

define('listReleases', async (request) => ({
  project: projectOf(request),
  releases: (await listVersions(projectOf(request))).filter((v) => !v.archived),
}));

define('check', async (request) => {
  const project = projectOf(request);
  const { release, refresh } = request.payload;
  const report = await runShipCheck(project, release, {
    refresh: refresh === true, cloudId: request.context.cloudId, accountId: request.context.accountId,
  });
  return { report, history: await getHistory(project, release) };
});

export const handler = resolver.getDefinitions();
