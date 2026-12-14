import { runShipCheck } from '../engine/runShipCheck.js';
import { accountIdFrom, cloudIdFrom, required } from './common.js';
import { CHECKS } from '../engine/checks/index.js';

export async function explainFinding(payload, context) {
  const findingId = required(payload, 'findingId');
  const report = await runShipCheck(required(payload, 'project'), required(payload, 'release'), {
    cloudId: cloudIdFrom(payload, context),
    accountId: accountIdFrom(context),
  });
  const finding = report.findings.find((f) => f.id === findingId);
  if (!finding) {
    return { error: `No finding "${findingId}" in the current report`, availableIds: report.findings.map((f) => f.id).slice(0, 25) };
  }
  const check = CHECKS.find((c) => c.id === finding.check);
  return {
    finding,
    rule: { label: check.label, pointsPerFailure: check.penalty, maximumPoints: check.cap },
    checkedAt: report.checkedAt,
    notes: report.notes,
  };
}
