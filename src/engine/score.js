import { CHECKS } from './checks/index.js';

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };

export function verdictFor(score, findings) {
  if (findings.some((f) => f.severity === 'critical')) return 'HOLD';
  if (score >= 85) return 'SHIP';
  if (score >= 55) return 'CAUTION';
  return 'HOLD';
}

/**
 * Runs every check whose data is available. A null data source skips its checks,
 * so they are never reported as passed. Each finding's penalty is the number of
 * points it actually cost after the per-check cap.
 */
export function evaluate(context) {
  const findings = [];
  const passed = [];
  const skipped = [];
  for (const check of CHECKS) {
    if (check.needs.some((source) => context[source] == null)) {
      skipped.push(check.id);
      continue;
    }
    const raw = check.run(context);
    if (raw.length === 0) passed.push(check.id);
    let remaining = check.cap;
    for (const finding of raw) {
      const penalty = Math.min(check.penalty, remaining);
      remaining -= penalty;
      findings.push({ ...finding, check: check.id, severity: check.severity, penalty });
    }
  }
  findings.sort((x, y) => SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity] || y.penalty - x.penalty);
  const score = Math.max(0, 100 - findings.reduce((sum, f) => sum + f.penalty, 0));
  return { score, verdict: verdictFor(score, findings), findings, passed, skipped };
}
