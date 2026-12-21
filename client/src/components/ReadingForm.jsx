import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { SLOTS, todayLocal } from '../format.js';

// Add a reading for `date`, or edit `editing` when provided.
export default function ReadingForm({ date, editing, onSaved, onCancel }) {
  const [value, setValue] = useState('');
  const [slot, setSlot] = useState(SLOTS[0].id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setValue(editing ? String(editing.value) : '');
    setSlot(editing ? editing.slot : SLOTS[0].id);
    setError('');
  }, [editing]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = { value, slot, date };
      await api(editing ? `/readings/${editing.id}` : '/readings', { method: editing ? 'PUT' : 'POST', body });
      setValue('');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>{editing ? 'Edit reading' : 'Add a reading'}</h2>
      <label>Time slot
        <select value={slot} onChange={(e) => setSlot(e.target.value)}>
          {SLOTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>
      <label>Glucose (mg/dl)
        <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 110" />
      </label>
      <p className="muted small">For {date}{date === todayLocal() ? ' (today)' : ''}</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="primary" disabled={busy}>{editing ? 'Save changes' : 'Add reading'}</button>
        {editing && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
