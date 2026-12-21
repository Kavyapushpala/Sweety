// Integration tests: need a throwaway PostgreSQL database in TEST_DATABASE_URL.
require('dotenv').config();
const test = require('node:test');
const assert = require('node:assert');

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  test('API integration tests', { skip: 'TEST_DATABASE_URL is not set' }, () => {});
} else {
  process.env.DATABASE_URL = url;
  process.env.JWT_SECRET = 'test-secret';
  process.env.APP_TIMEZONE = 'UTC';
  const request = require('supertest');
  const app = require('../src/app');
  const { pool } = require('../src/db');
  const { migrate } = require('../src/migrate');
  const { todayString } = require('../src/dates');

  const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  const today = todayString();

  async function signup(email) {
    const res = await request(app).post('/api/auth/register').send({ name: 'T', email, password: 'password123' });
    return { token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` } };
  }

  test.before(async () => {
    await migrate();
    await pool.query('TRUNCATE readings, users RESTART IDENTITY CASCADE');
  });
  test.after(() => pool.end());

  test('register stores a bcrypt hash and login works', async () => {
    await signup('a@test.com');
    const { rows } = await pool.query("SELECT password_hash FROM users WHERE email='a@test.com'");
    assert.match(rows[0].password_hash, /^\$2[aby]\$/);
    const good = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'password123' });
    assert.strictEqual(good.status, 200);
    const bad = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'nope' });
    assert.strictEqual(bad.status, 401);
    const dup = await request(app).post('/api/auth/register').send({ name: 'T', email: 'A@test.com', password: 'password123' });
    assert.strictEqual(dup.status, 409);
  });

  test('readings: validation, duplicates, edit, delete', async () => {
    const { auth } = await signup('b@test.com');
    const post = (b) => request(app).post('/api/readings').set(auth).send(b);

    assert.strictEqual((await post({ date: today, slot: 'morning' })).body.message, 'Please enter a glucose value.');
    assert.strictEqual((await post({ value: 700, date: today, slot: 'morning' })).status, 400);
    assert.strictEqual((await post({ value: 100, date: day(1), slot: 'morning' })).body.message, 'Date cannot be in the future.');

    const first = await post({ value: 100, date: today, slot: 'after_lunch' });
    assert.strictEqual(first.status, 201);
    const dup = await post({ value: 110, date: today, slot: 'after_lunch' });
    assert.strictEqual(dup.status, 409);
    assert.strictEqual(dup.body.message, 'You already have an After lunch reading for this date.');

    const edit = await request(app).put(`/api/readings/${first.body.id}`).set(auth).send({ value: 130, date: today, slot: 'after_lunch' });
    assert.strictEqual(edit.body.value, 130);

    const del = await request(app).delete(`/api/readings/${first.body.id}`).set(auth);
    assert.strictEqual(del.status, 204);
  });

  test('users only see their own readings', async () => {
    const a = await signup('c@test.com');
    const b = await signup('d@test.com');
    const r = await request(app).post('/api/readings').set(a.auth).send({ value: 99, date: today, slot: 'morning' });
    assert.strictEqual((await request(app).get('/api/readings').set(b.auth)).body.total, 0);
    assert.strictEqual((await request(app).put(`/api/readings/${r.body.id}`).set(b.auth).send({ value: 50, date: today, slot: 'morning' })).status, 404);
    assert.strictEqual((await request(app).get('/api/readings')).status, 401);
  });

  test('reports: stats, empty state and ranges', async () => {
    const { auth } = await signup('e@test.com');
    const empty = await request(app).get('/api/reports/daily').query({ date: '2026-10-15' }).set(auth);
    assert.strictEqual(empty.body.count, 0);
    assert.strictEqual(empty.body.average, null);

    const add = (value, date, slot) => request(app).post('/api/readings').set(auth).send({ value, date, slot });
    await add(100, '2026-10-15', 'morning');
    await add(151, '2026-10-15', 'after_lunch');
    await add(200, '2026-10-02', 'morning');
    await add(90, '2026-09-30', 'morning');
    await add(120, '2026-09-01', 'morning');
    await add(500, '2026-08-31', 'morning'); // outside every range

    const q = (path) => request(app).get(`/api/reports/${path}`).query({ date: '2026-10-15' }).set(auth);
    const daily = (await q('daily')).body;
    assert.deepStrictEqual([daily.count, daily.highest, daily.lowest, daily.average], [2, 151, 100, 125.5]);
    assert.deepStrictEqual(daily.readings.map((r) => r.slot), ['morning', 'after_lunch']);

    const mtd = (await q('month-to-date')).body;
    assert.deepStrictEqual([mtd.count, mtd.highest, mtd.lowest, mtd.average], [3, 200, 100, 150.3]);

    const monthly = (await q('monthly')).body;
    assert.deepStrictEqual(monthly.range, { from: '2026-09-01', to: '2026-09-30' });
    assert.deepStrictEqual([monthly.count, monthly.highest, monthly.lowest, monthly.average], [2, 120, 90, 105]);
  });
}
