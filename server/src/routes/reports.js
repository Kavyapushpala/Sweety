const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { reportRanges, isValidDateString, todayString } = require('../dates');

const router = express.Router();
router.use(requireAuth);

async function stats(userId, { from, to }) {
  const { rows } = await query(
    `SELECT count(*)::int AS count, max(value) AS highest, min(value) AS lowest,
            round(avg(value)::numeric, 1) AS average
     FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to],
  );
  const r = rows[0];
  return {
    range: { from, to },
    count: r.count,
    highest: r.count ? r.highest : null,
    lowest: r.count ? r.lowest : null,
    average: r.count ? Number(r.average) : null,
  };
}

// Validates ?date= (defaults to today; future dates are rejected).
function selectedDate(req, res) {
  const date = req.query.date || todayString();
  if (!isValidDateString(date)) {
    res.status(400).json({ field: 'date', message: 'Please choose a valid date.' });
    return null;
  }
  if (date > todayString()) {
    res.status(400).json({ field: 'date', message: 'Date cannot be in the future.' });
    return null;
  }
  return date;
}

router.get('/daily', async (req, res, next) => {
  try {
    const date = selectedDate(req, res);
    if (!date) return;
    const report = await stats(req.user.id, reportRanges(date).daily);
    const { rows } = await query(
      `SELECT id, slot, value FROM readings WHERE user_id=$1 AND reading_date=$2
       ORDER BY array_position(ARRAY['morning','after_breakfast','after_lunch','after_dinner'], slot)`,
      [req.user.id, date],
    );
    res.json({ ...report, readings: rows });
  } catch (err) { next(err); }
});

router.get('/month-to-date', async (req, res, next) => {
  try {
    const date = selectedDate(req, res);
    if (date) res.json(await stats(req.user.id, reportRanges(date).monthToDate));
  } catch (err) { next(err); }
});

router.get('/monthly', async (req, res, next) => {
  try {
    const date = selectedDate(req, res);
    if (date) res.json(await stats(req.user.id, reportRanges(date).monthly));
  } catch (err) { next(err); }
});

module.exports = router;
