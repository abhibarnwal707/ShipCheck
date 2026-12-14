export const VERDICTS = {
  SHIP: { label: 'Ship', appearance: 'success', colour: 'var(--ds-text-success, #216e4e)' },
  CAUTION: { label: 'Ship with caution', appearance: 'moved', colour: 'var(--ds-text-warning, #a54800)' },
  HOLD: { label: 'Hold', appearance: 'removed', colour: 'var(--ds-text-danger, #ae2e24)' },
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const headline = ({ findings, counts }) =>
  `${plural(findings.length, 'risk')} across ${plural(counts.issues, 'issue')}, ${plural(counts.pullRequests, 'PR')}, ${plural(counts.pages, 'page')}`;

export function goNoGo(report) {
  const lines = [
    `*${report.project} ${report.release}: ${VERDICTS[report.verdict].label} (${report.score}/100)*`,
    headline(report),
    ...report.findings.map((f) => [
      `• ${f.title}`,
      f.owner?.displayName ? ` (owner: ${f.owner.displayName})` : '',
      f.evidence[0]?.url ? ` ${f.evidence[0].url}` : '',
    ].join('')),
    ...report.notes.map((note) => `Note: ${note}`),
    `Checked ${new Date(report.checkedAt).toLocaleString()}`,
  ];
  return lines.join('\n');
}
