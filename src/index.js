import { listReleases } from './actions/listReleases.js';
import { getReleaseReadiness } from './actions/getReleaseReadiness.js';
import { explainFinding } from './actions/explainFinding.js';
import { UserError } from './engine/errors.js';

const safely = (action) => async (payload, context) => {
  try {
    return await action(payload, context);
  } catch (error) {
    console.error('action failed', error.message);
    return { error: error instanceof UserError ? error.message : 'ShipCheck could not complete the check.' };
  }
};

export const listReleasesAction = safely(listReleases);
export const readinessAction = safely(getReleaseReadiness);
export const explainAction = safely(explainFinding);
export { handler as resolver } from './resolver.js';
