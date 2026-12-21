# Sweety

Sweety is a small blood glucose tracker. A patient logs up to four readings a day (mg/dl) and can look at a daily report, a month-to-date report and a report for the previous month.

Built with Node.js, Express, PostgreSQL and React (Vite). Login uses JWT and bcrypt.

## What it does

- Sign up and log in. Passwords are hashed with bcrypt, and every user only sees their own readings.
- Add, edit and delete readings. The four slots are Morning (fasting), After breakfast, After lunch and After dinner.
- Validation errors show up in the form: value required, whole number between 40 and 600, one reading per slot per day, max 4 per day, no future dates.
- Three reports (daily, month-to-date, previous month), each with highest, lowest, average and count. The daily one also lists the readings. If there is no data, it shows a short empty message.
- Extras I did: pagination on `GET /api/readings` and a `docker-compose.yml` for the database.

## Folder structure

```
server/                Express API, schema, seed script, tests
client/                React app
docker-compose.yml     PostgreSQL for local use
```

## Running it locally

You need Node.js 18 or newer, and either Docker or a local PostgreSQL.

### 1. Database

With Docker:

```bash
docker compose up -d
docker compose exec db psql -U sweety -d sweety -c "CREATE DATABASE sweety_test;"
```

The second command makes the separate database that the tests use.

Without Docker, run this in psql:

```sql
CREATE USER sweety WITH PASSWORD 'sweety';
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

If port 5432 is already taken on your machine, change the left side of the port mapping in `docker-compose.yml` (for example `5433:5432`) and use the same port in your `.env`.

### 2. Server

```bash
cd server
cp .env.example .env
npm install
npm run migrate
npm run seed
npm run dev
```

Open `.env` first and set your own `JWT_SECRET`. The API runs on http://localhost:4000, and http://localhost:4000/api/health should return `{"ok":true}`.

`npm run seed` creates a demo user with about two months of readings:

- Email: `demo@sweety.app`
- Password: `Demo@1234`

### 3. Client

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` calls to the server on port 4000.

### 4. Tests

```bash
cd server
npm test
```

The validation and date-range tests always run. The API tests need `TEST_DATABASE_URL` in `.env`. They wipe the tables in that database, so point it at `sweety_test` and nothing else.

## API

Every route except the auth ones needs an `Authorization: Bearer <token>` header. Errors come back as `{ "field": "value", "message": "Please enter a glucose value." }`.

| Method | Route | Notes |
|---|---|---|
| POST | `/api/auth/register` | `name`, `email`, `password` (min 8 characters) |
| POST | `/api/auth/login` | returns `token` and `user` |
| GET | `/api/readings` | optional `date`, `page`, `limit` |
| POST | `/api/readings` | `value`, `date`, `slot` |
| PUT | `/api/readings/:id` | same body as POST |
| DELETE | `/api/readings/:id` | |
| GET | `/api/reports/daily?date=` | stats plus the day's readings |
| GET | `/api/reports/month-to-date?date=` | 1st of the month up to the date |
| GET | `/api/reports/monthly?date=` | the whole previous month |

Slot values are `morning`, `after_breakfast`, `after_lunch` and `after_dinner`.

## Notes

### Assumptions I made

- "Today" for the future-date rule is decided by the server, using the timezone in `APP_TIMEZONE` (`Asia/Kolkata` in `.env.example`, `UTC` if it is not set). The date picker in the browser uses the browser's own date, so the two can disagree for a few hours around midnight if the timezones differ.
- The monthly report is the full calendar month before the selected date. For 15 Oct 2026 that is 1 Sep to 30 Sep.
- Reports for a future date are rejected with the "Date cannot be in the future." message.
- The slot check runs before the "max 4 per day" check. Since there are only four slots, a full day always has the slot taken, so the max-4 message can never actually appear right now. I kept the rule and tested it anyway in case more slots get added later.
- Two requests arriving at the same moment are handled by a `UNIQUE (user_id, reading_date, slot)` constraint in the database, which also enforces the 4-per-day limit.
- Only whole numbers are accepted, so `120.5` gets the 40 to 600 error.
- When editing a reading you can change its date and slot. The same rules apply, ignoring the reading being edited.
- The average is rounded to 1 decimal in PostgreSQL.
- The JWT is kept in `localStorage`. That is simple, but not the safest option.

### What I would do with more time

- Add a line chart for the month and React Testing Library tests for the reading form.
- Move the token to an httpOnly cookie, and add rate limiting on login and a password reset.
- Share validation between client and server with a library like zod.
- Use a proper migration tool instead of one `schema.sql` file.
- Add Dockerfiles so the whole app starts with one command.
- Store a timezone per user instead of one global setting.