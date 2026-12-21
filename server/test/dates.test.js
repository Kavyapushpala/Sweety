const test = require('node:test');
const assert = require('node:assert');
const { reportRanges, isValidDateString, todayString } = require('../src/dates');

test('report ranges for 15 Oct 2026', () => {
  assert.deepStrictEqual(reportRanges('2026-10-15'), {
    daily: { from: '2026-10-15', to: '2026-10-15' },
    monthToDate: { from: '2026-10-01', to: '2026-10-15' },
    monthly: { from: '2026-09-01', to: '2026-09-30' },
  });
});

test('previous month handles year boundary and leap years', () => {
  assert.deepStrictEqual(reportRanges('2027-01-10').monthly, { from: '2026-12-01', to: '2026-12-31' });
  assert.deepStrictEqual(reportRanges('2028-03-05').monthly, { from: '2028-02-01', to: '2028-02-29' });
  assert.deepStrictEqual(reportRanges('2026-03-31').monthly, { from: '2026-02-01', to: '2026-02-28' });
});

test('isValidDateString', () => {
  assert.ok(isValidDateString('2026-10-15'));
  assert.ok(!isValidDateString('2026-13-01'));
  assert.ok(!isValidDateString('15-10-2026'));
});

test('todayString respects the timezone', () => {
  const now = new Date('2026-10-15T20:00:00Z'); // already 16 Oct in India
  assert.strictEqual(todayString('UTC', now), '2026-10-15');
  assert.strictEqual(todayString('Asia/Kolkata', now), '2026-10-16');
});
