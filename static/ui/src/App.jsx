import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import Select from '@atlaskit/select';
import Spinner from '@atlaskit/spinner';
import { useCallback, useEffect, useRef, useState } from 'react';
import { call } from './api.js';
import Findings from './Findings.jsx';
import History from './History.jsx';
import { VERDICTS, goNoGo, headline } from './summary.js';

const CHECK_LABELS = {
  unfinished: 'All release work is done',
  'open-blocker': 'No open blockers outside the release',
  'unreviewed-merge': 'Every merged pull request was approved',
  'open-pr': 'No open or draft pull requests',
  'stale-docs': 'Docs are newer than the code',
  'bus-factor': 'Work is shared between people',
};

const ago = (iso) => {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return minutes < 1 ? 'just now' : `${minutes} min ago`;
};

export default function App() {
  const [releases, setReleases] = useState(null);
  const [release, setRelease] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copyText, setCopyText] = useState(null);
  const [copied, setCopied] = useState(false);
  const latestRequest = useRef(0);

  const check = useCallback(async (name, refresh = false) => {
    const id = ++latestRequest.current;
    setLoading(true);
    setError(null);
    setCopyText(null);
    setCopied(false);
    try {
      const data = await call('check', { release: name, refresh });
      if (id === latestRequest.current) setResult(data);
    } catch (e) {
      if (id === latestRequest.current) { setResult(null); setError(e.message); }
    } finally {
      if (id === latestRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    call('listReleases').then((data) => {
      setReleases(data.releases);
      const first = data.releases.find((r) => !r.released) ?? data.releases.at(-1);
      if (first) { setRelease(first.name); check(first.name); }
    }).catch((e) => setError(e.message));
  }, [check]);

  const report = result?.report;

  const copy = async () => {
    const text = goNoGo(report);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopyText(text);
    }
  };

  if (!releases) {
    return <main>{error ? <SectionMessage appearance="error">{error}</SectionMessage> : <Spinner size="large" />}</main>;
  }

  if (releases.length === 0) {
    return (
      <main>
        <h1>ShipCheck</h1>
        <SectionMessage title="No releases yet">
          Add a version under Releases in this project, set it as the Fix version on some issues, then reload.
          To try the demo data, run the seed script described in the README.
        </SectionMessage>
      </main>
    );
  }

  return (
    <main>
      <header>
        <h1>ShipCheck</h1>
        <div className="picker">
          <Select
            aria-label="Release"
            options={releases.map((r) => ({ label: r.released ? `${r.name} (released)` : r.name, value: r.name }))}
            value={release && { label: release, value: release }}
            onChange={(option) => { setRelease(option.value); check(option.value); }}
          />
        </div>
        <Button appearance="primary" isLoading={loading} onClick={() => check(release, true)}>Re-check</Button>
        {report && <span className="muted">Checked {ago(report.checkedAt)}</span>}
      </header>

      {error && <SectionMessage appearance="error">{error}</SectionMessage>}
      {loading && !report && <Spinner size="large" />}

      {report && (
        <div aria-busy={loading}>
          {report.notes.length > 0 && (
            <SectionMessage appearance="warning" title="This result may be incomplete">
              {report.notes.map((note) => <p key={note}>{note}</p>)}
            </SectionMessage>
          )}

          <section className="score-card">
            <span className="score" style={{ color: VERDICTS[report.verdict].colour }}>{report.score}</span>
            <div>
              <Lozenge appearance={VERDICTS[report.verdict].appearance} isBold>{VERDICTS[report.verdict].label}</Lozenge>
              <p>{headline(report)}</p>
            </div>
          </section>

          <h2>Findings</h2>
          <Findings findings={report.findings} />

          <details>
            <summary>Checks passed ({report.passed.length})</summary>
            <ul>{report.passed.map((id) => <li key={id}>{CHECK_LABELS[id] ?? id}</li>)}</ul>
          </details>

          <h2>Score history</h2>
          <History history={result.history} />

          <footer>
            <Button onClick={copy}>{copied ? 'Copied' : 'Copy go/no-go summary'}</Button>
            {copyText && <textarea readOnly rows="8" value={copyText} onFocus={(e) => e.target.select()} />}
          </footer>
        </div>
      )}
    </main>
  );
}
