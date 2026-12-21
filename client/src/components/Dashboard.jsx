import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { slotLabel, todayLocal } from '../format.js';
import ReadingForm from './ReadingForm.jsx';
import ReportCard from './ReportCard.jsx';

export default function Dashboard({ onLogout }) {
  const [date, setDate] = useState(todayLocal());
  const [reports, setReports] = useState({});
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!date) return;
    setError('');
    try {
      const [daily, monthToDate, monthly] = await Promise.all([
        api(`/reports/daily?date=${date}`),
        api(`/reports/month-to-date?date=${date}`),
        api(`/reports/monthly?date=${date}`),
      ]);
      setReports({ daily, monthToDate, monthly });
    } catch (err) {
      if (err.status === 401) return onLogout();
      setError(err.message);
    }
  }, [date, onLogout]);

  useEffect(() => { setEditing(null); load(); }, [load]);

  async function remove(r) {
    if (!window.confirm(`Delete the ${slotLabel(r.slot)} reading (${r.value} mg/dl)?`)) return;
    try { await api(`/readings/${r.id}`, { method: 'DELETE' }); load(); }
    catch (err) { setError(err.message); }
  }

  const saved = () => { setEditing(null); load(); };

  return (
    <main className="grid">
      <div className="col">
        <div className="card">
          <label>Selected date
            <input type="date" value={date} max={todayLocal()} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <ReadingForm date={date} editing={editing} onSaved={saved} onCancel={() => setEditing(null)} />
      </div>

      <div className="col">
        {error && <p className="error" role="alert">{error}</p>}
        <ReportCard title="Daily report" report={reports.daily}>
          {reports.daily?.readings?.length > 0 && (
            <ul className="readings">
              {reports.daily.readings.map((r) => (
                <li key={r.id}>
                  <span>{slotLabel(r.slot)}</span>
                  <strong>{r.value} <small>mg/dl</small></strong>
                  <span className="actions">
                    <button className="link" onClick={() => setEditing({ ...r, date })}>Edit</button>
                    <button className="link danger" onClick={() => remove(r)}>Delete</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </ReportCard>
        <ReportCard title="Month-to-date" report={reports.monthToDate} />
        <ReportCard title="Previous month" report={reports.monthly} />
      </div>
    </main>
  );
}
