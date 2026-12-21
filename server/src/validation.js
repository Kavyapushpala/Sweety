const { todayString, isValidDateString } = require('./dates');

const SLOT_LABELS = {
  morning: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};
const SLOT_ORDER = Object.keys(SLOT_LABELS);
const MIN_VALUE = 40;
const MAX_VALUE = 600;
const MAX_PER_DAY = 4;

const fail = (field, message) => ({ error: { field, message } });

// Validates the shape of a reading (value, date, slot). DB-dependent rules
// (duplicate slot, max per day) live in conflictError() below.
function validateReadingInput(body = {}, today = todayString()) {
  const { value, date, slot } = body;

  if (value === undefined || value === null || String(value).trim() === '') {
    return fail('value', 'Please enter a glucose value.');
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < MIN_VALUE || n > MAX_VALUE) {
    return fail('value', `Value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dl.`);
  }
  if (!isValidDateString(date)) return fail('date', 'Please choose a valid date.');
  if (date > today) return fail('date', 'Date cannot be in the future.');
  if (!SLOT_ORDER.includes(slot)) return fail('slot', 'Please choose a time slot.');

  return { clean: { value: n, date, slot } };
}

const article = (label) => (/^[aeiou]/i.test(label) ? 'an' : 'a');

// existingSlots = slots already used by this user on that date (excluding the
// reading being edited, if any).
function conflictError(existingSlots, slot) {
  if (existingSlots.includes(slot)) {
    const label = SLOT_LABELS[slot];
    return { field: 'slot', message: `You already have ${article(label)} ${label} reading for this date.` };
  }
  if (existingSlots.length >= MAX_PER_DAY) {
    return { field: 'date', message: `You can add only ${MAX_PER_DAY} readings per day.` };
  }
  return null;
}

module.exports = { SLOT_LABELS, SLOT_ORDER, validateReadingInput, conflictError };
