// Pure date helpers. All dates are 'YYYY-MM-DD' strings.

function todayString(tz = process.env.APP_TIMEZONE || 'UTC', now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

function isValidDateString(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

// Daily, month-to-date and (whole) previous-month ranges for a selected date.
function reportRanges(date) {
  const [y, m] = date.split('-').map(Number);
  return {
    daily: { from: date, to: date },
    monthToDate: { from: iso(Date.UTC(y, m - 1, 1)), to: date },
    monthly: {
      from: iso(Date.UTC(y, m - 2, 1)),
      to: iso(Date.UTC(y, m - 1, 0)), // day 0 of this month = last day of previous month
    },
  };
}

module.exports = { todayString, isValidDateString, reportRanges };
