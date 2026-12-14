import { evaluate } from './score.js';

export function buildReport(context, now = new Date()) {
  const { score, verdict, findings, passed, skipped } = evaluate(context);
  return {
    project: context.project,
    release: context.release,
    score,
    verdict,
    checkedAt: now.toISOString(),
    counts: {
      issues: context.issues?.length ?? 0,
      pullRequests: context.pullRequests?.length ?? 0,
      pages: context.pages?.length ?? 0,
    },
    findings,
    passed,
    skipped,
    notes: context.notes ?? [],
  };
}
