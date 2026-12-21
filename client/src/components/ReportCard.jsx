import { formatRange } from '../format.js';

export default function ReportCard({ title, report, children }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {!report ? <p className="muted">Loading…</p> : (
        <>
          <p className="range">{formatRange(report.range)}</p>
          {report.count === 0 ? (
            <p className="empty">No readings for this period yet. 🌱</p>
          ) : (
            <dl className="stats">
              <div><dt>Highest</dt><dd>{report.highest}</dd></div>
              <div><dt>Lowest</dt><dd>{report.lowest}</dd></div>
              <div><dt>Average</dt><dd>{report.average.toFixed(1)}</dd></div>
              <div><dt>Readings</dt><dd>{report.count}</dd></div>
            </dl>
          )}
          {children}
        </>
      )}
    </section>
  );
}
