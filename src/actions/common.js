import { UserError } from '../engine/errors.js';

export function cloudIdFrom(payload, context) {
  return payload?.context?.cloudId ?? context?.installContext?.split('/').pop();
}

export const accountIdFrom = (context) => context?.accountId ?? context?.principal?.accountId;

export function required(payload, name) {
  const value = payload?.[name];
  if (typeof value !== 'string' || value.trim() === '') throw new UserError(`"${name}" is required`);
  return value.trim();
}

const MAX_FINDINGS = 10;

export function trimReport(report) {
  return {
    ...report,
    totalFindings: report.findings.length,
    findings: report.findings.slice(0, MAX_FINDINGS).map((finding) => ({
      ...finding,
      evidence: finding.evidence.slice(0, 5),
      subjects: finding.subjects?.slice(0, 5),
    })),
  };
}
