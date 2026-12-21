const test = require('node:test');
const assert = require('node:assert');
const { validateReadingInput, conflictError } = require('../src/validation');

const TODAY = '2026-10-15';
const ok = { value: 120, date: '2026-10-15', slot: 'morning' };
const msg = (body) => validateReadingInput(body, TODAY).error?.message;

test('accepts a valid reading', () => {
  assert.deepStrictEqual(validateReadingInput(ok, TODAY).clean, ok);
  assert.strictEqual(validateReadingInput({ ...ok, value: '120' }, TODAY).clean.value, 120);
});

test('value is required', () => {
  for (const value of [undefined, null, '', '  ']) {
    assert.strictEqual(msg({ ...ok, value }), 'Please enter a glucose value.');
  }
});

test('value must be a whole number between 40 and 600', () => {
  const expected = 'Value must be between 40 and 600 mg/dl.';
  for (const value of [39, 601, 120.5, 'abc', -5]) assert.strictEqual(msg({ ...ok, value }), expected);
  for (const value of [40, 600]) assert.strictEqual(msg({ ...ok, value }), undefined);
});

test('date cannot be in the future', () => {
  assert.strictEqual(msg({ ...ok, date: '2026-10-16' }), 'Date cannot be in the future.');
  assert.strictEqual(msg({ ...ok, date: '2026-10-15' }), undefined);
});

test('rejects invalid dates and slots', () => {
  assert.strictEqual(msg({ ...ok, date: '2026-02-30' }), 'Please choose a valid date.');
  assert.strictEqual(msg({ ...ok, slot: 'midnight' }), 'Please choose a time slot.');
});

test('only one reading per slot per day', () => {
  assert.strictEqual(
    conflictError(['morning', 'after_lunch'], 'after_lunch').message,
    'You already have an After lunch reading for this date.',
  );
  assert.strictEqual(
    conflictError(['morning'], 'morning').message,
    'You already have a Morning (fasting) reading for this date.',
  );
  assert.strictEqual(conflictError(['morning'], 'after_lunch'), null);
});

test('maximum 4 readings per day', () => {
  const four = ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'];
  // The slot rule fires first, but the cap still holds if the slot list ever grows.
  assert.strictEqual(conflictError([...four, 'extra'], 'other').message, 'You can add only 4 readings per day.');
});
