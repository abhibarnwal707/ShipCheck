import { listVersions, assertProjectKey } from '../engine/gather/jira.js';
import { required } from './common.js';

export async function listReleases(payload) {
  const project = assertProjectKey(required(payload, 'project'));
  const versions = await listVersions(project);
  const releases = versions
    .filter((v) => !v.released && !v.archived)
    .sort((a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999'))
    .slice(0, 25)
    .map(({ name, releaseDate }) => ({ name, releaseDate }));
  return { project, releases };
}
