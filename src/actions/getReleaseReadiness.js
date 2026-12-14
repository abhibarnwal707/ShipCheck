import { runShipCheck } from '../engine/runShipCheck.js';
import { accountIdFrom, cloudIdFrom, required, trimReport } from './common.js';

export async function getReleaseReadiness(payload, context) {
  const report = await runShipCheck(required(payload, 'project'), required(payload, 'release'), {
    refresh: payload.refresh === true || payload.refresh === 'true',
    cloudId: cloudIdFrom(payload, context),
    accountId: accountIdFrom(context),
  });
  return trimReport(report);
}
