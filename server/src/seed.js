const bcrypt = require('bcrypt');
const { pool } = require('./db');
const { migrate } = require('./migrate');
const { todayString } = require('./dates');

const SLOTS = ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'];
const BASE = { morning: 105, after_breakfast: 150, after_lunch: 145, after_dinner: 140 };

// Small deterministic pseudo-random generator so the demo data is repeatable.
let seed = 42;
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

async function run() {
  await migrate();
  const hash = await bcrypt.hash('Demo@1234', 10);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES ('Demo Patient','demo@sweety.app',$1)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash RETURNING id`,
    [hash],
  );
  const userId = rows[0].id;
  await pool.query('DELETE FROM readings WHERE user_id=$1', [userId]);

  const today = new Date(`${todayString()}T00:00:00Z`);
  let count = 0;
  for (let back = 0; back < 65; back++) {            // covers this and last month
    const d = new Date(today.getTime() - back * 86400000).toISOString().slice(0, 10);
    const slots = SLOTS.filter(() => rand() > 0.15); // occasionally skip a slot
    for (const slot of slots) {
      const value = Math.round(BASE[slot] + (rand() - 0.5) * 60);
      await pool.query(
        'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1,$2,$3,$4)',
        [userId, d, slot, value],
      );
      count++;
    }
  }
  console.log(`Seeded demo user (demo@sweety.app / Demo@1234) with ${count} readings.`);
}

run().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
