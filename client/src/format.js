export const SLOTS = [
  { id: 'morning', label: 'Morning (fasting)' },
  { id: 'after_breakfast', label: 'After breakfast' },
  { id: 'after_lunch', label: 'After lunch' },
  { id: 'after_dinner', label: 'After dinner' },
];
export const slotLabel = (id) => SLOTS.find((s) => s.id === id)?.label ?? id;

const fmt = (iso, opts) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });

// 15 Oct 2026   |   1 Oct – 15 Oct 2026
export function formatRange({ from, to }) {
  if (from === to) return fmt(to, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${fmt(from, { day: 'numeric', month: 'short' })} – ${fmt(to, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export const todayLocal = () => new Date().toLocaleDateString('en-CA');
