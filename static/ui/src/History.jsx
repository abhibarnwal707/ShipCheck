const WIDTH = 600;
const HEIGHT = 140;
const PAD = 24;

export default function History({ history }) {
  if (history.length < 2) return <p className="muted">The score history appears after two checks.</p>;
  const x = (i) => PAD + (i * (WIDTH - PAD * 2)) / (history.length - 1);
  const y = (score) => HEIGHT - PAD - (score * (HEIGHT - PAD * 2)) / 100;
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="history" role="img"
      aria-label={`Score history: ${history.map((h) => h.score).join(', ')}`}>
      <line x1={PAD} x2={WIDTH - PAD} y1={y(85)} y2={y(85)} className="threshold" />
      <polyline points={history.map((h, i) => `${x(i)},${y(h.score)}`).join(' ')} className="line" />
      {history.map((h, i) => (
        <g key={h.checkedAt}>
          <circle cx={x(i)} cy={y(h.score)} r="4" className="dot">
            <title>{`${h.score} · ${new Date(h.checkedAt).toLocaleString()}`}</title>
          </circle>
          <text x={x(i)} y={y(h.score) - 9}>{h.score}</text>
        </g>
      ))}
    </svg>
  );
}
