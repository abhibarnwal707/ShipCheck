import Avatar from '@atlaskit/avatar';
import Lozenge from '@atlaskit/lozenge';
import { router } from '@forge/bridge';
import { useState } from 'react';

const SEVERITY = { critical: 'removed', high: 'removed', medium: 'moved', low: 'default' };

function Evidence({ label, url }) {
  return (
    <a href={url} onClick={(event) => { event.preventDefault(); router.open(url); }}>
      {label}
    </a>
  );
}

function Finding({ finding }) {
  const [open, setOpen] = useState(false);
  const { owner } = finding;
  return (
    <li className="finding">
      <button type="button" className="finding-row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="severity"><Lozenge appearance={SEVERITY[finding.severity]} isBold>{finding.severity}</Lozenge></span>
        <span className="finding-title">{finding.title}</span>
        <span className="penalty" title={finding.penalty === 0 ? 'This check already reached its maximum points' : undefined}>
          {finding.penalty === 0 ? <span className="muted">max</span> : `−${finding.penalty}`}
        </span>
        {owner ? <Avatar size="small" src={owner.avatarUrl ?? undefined} name={owner.displayName} /> : <span />}
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <div className="finding-detail">
          <p><strong>Suggested fix:</strong> {finding.suggestedFix}</p>
          {owner && <p><strong>Owner:</strong> {owner.displayName}{owner.team ? ` · ${owner.team}` : ''}</p>}
          {finding.evidence.length > 0 && (
            <p>
              <strong>Evidence:</strong>{' '}
              {finding.evidence.map((e) => <span className="evidence" key={e.url}><Evidence {...e} /></span>)}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export default function Findings({ findings }) {
  if (findings.length === 0) return <p>No risks found.</p>;
  return <ul className="findings">{findings.map((f) => <Finding key={f.id} finding={f} />)}</ul>;
}
