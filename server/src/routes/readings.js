const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { validateReadingInput, conflictError } = require('../validation');
const { isValidDateString } = require('../dates');

const router = express.Router();
router.use(requireAuth);

const COLUMNS = 'id, reading_date AS date, slot, value';
const SLOT_SORT = "array_position(ARRAY['morning','after_breakfast','after_lunch','after_dinner'], slot)";

async function slotsOnDay(userId, date, excludeId = null) {
  const { rows } = await query(
    'SELECT slot FROM readings WHERE user_id=$1 AND reading_date=$2 AND ($3::int IS NULL OR id<>$3)',
    [userId, date, excludeId],
  );
  return rows.map((r) => r.slot);
}

// Shared by create + update. Returns an error object or the clean input.
async function check(req, excludeId = null) {
  const v = validateReadingInput(req.body);
  if (v.error) return { status: 400, error: v.error };
  const { date, slot } = v.clean;
  const c = conflictError(await slotsOnDay(req.user.id, date, excludeId), slot);
  if (c) return { status: 409, error: c };
  return { clean: v.clean };
}

// GET /readings?date=YYYY-MM-DD&page=1&limit=20
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const { date } = req.query;
    if (date && !isValidDateString(date)) {
      return res.status(400).json({ field: 'date', message: 'Please choose a valid date.' });
    }
    const params = [req.user.id];
    let where = 'user_id = $1';
    if (date) { params.push(date); where += ` AND reading_date = $${params.length}`; }

    const total = (await query(`SELECT count(*)::int AS n FROM readings WHERE ${where}`, params)).rows[0].n;
    const { rows } = await query(
      `SELECT ${COLUMNS} FROM readings WHERE ${where}
       ORDER BY reading_date DESC, ${SLOT_SORT}
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    res.json({ data: rows, page, limit, total });
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const r = await check(req);
    if (r.error) return res.status(r.status).json(r.error);
    const { value, date, slot } = r.clean;
    const { rows } = await query(
      `INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1,$2,$3,$4) RETURNING ${COLUMNS}`,
      [req.user.id, date, slot, value],
    );
    res.status(201).json(rows[0]);
  } catch (err) { handleDbError(err, res, next); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(404).json({ message: 'Reading not found.' });
    const own = await query('SELECT id FROM readings WHERE id=$1 AND user_id=$2', [id, req.user.id]);
    if (!own.rows[0]) return res.status(404).json({ message: 'Reading not found.' });

    const r = await check(req, id);
    if (r.error) return res.status(r.status).json(r.error);
    const { value, date, slot } = r.clean;
    const { rows } = await query(
      `UPDATE readings SET reading_date=$1, slot=$2, value=$3, updated_at=now()
       WHERE id=$4 AND user_id=$5 RETURNING ${COLUMNS}`,
      [date, slot, value, id, req.user.id],
    );
    res.json(rows[0]);
  } catch (err) { handleDbError(err, res, next); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { rowCount } = await query('DELETE FROM readings WHERE id=$1 AND user_id=$2', [id || 0, req.user.id]);
    if (!rowCount) return res.status(404).json({ message: 'Reading not found.' });
    res.status(204).end();
  } catch (err) { next(err); }
});

// Safety net for two requests racing past the check: the UNIQUE constraint wins.
function handleDbError(err, res, next) {
  if (err.code === '23505') {
    return res.status(409).json({ field: 'slot', message: 'You already have a reading for that slot on this date.' });
  }
  next(err);
}

module.exports = router;
