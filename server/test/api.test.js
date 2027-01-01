import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import supertest from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
const password = 'CorrectHorse123!';
const r = (slot = 'morning', value = 100, date = '2024-03-15') => ({ date, slot, value });

test(
  'PostgreSQL API integration',
  { skip: !databaseUrl && 'Set TEST_DATABASE_URL to run real database tests' },
  async (t) => {
    // A disposable schema isolates tests from existing tables and from concurrent runs.
    const schema = 'test_' + randomBytes(8).toString('hex');
    const admin = new pg.Pool({ connectionString: databaseUrl });
    let pool;
    t.after(async () => {
      if (pool) await pool.end();
      await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      await admin.end();
    });
    await admin.query('CREATE SCHEMA ' + schema);
    pool = new pg.Pool({ connectionString: databaseUrl, options: '-c search_path=' + schema });
    await pool.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
    const app = createApp(
      pool,
      { jwtSecret: 'test-secret-'.repeat(4), timezone: 'Asia/Kolkata', cookieSecure: false },
      { authLimit: 1000 }
    );
    const alice = supertest.agent(app),
      bob = supertest.agent(app);
    let first;

    await t.test('unauthenticated requests rejected; health checks database', async () => {
      await supertest(app).get('/api/health').expect(200);
      await supertest(app).get('/api/readings').expect(401);
      await supertest(app).post('/api/readings').send(r()).expect(401);
      await supertest(app).get('/api/reports').expect(401);
    });
    await t.test(
      'register hashes password, sets HttpOnly cookie and normalizes email',
      async () => {
        const result = await alice
          .post('/api/auth/register')
          .send({ name: 'Alice', email: ' ALICE@example.com ', password })
          .expect(201);
        assert.equal(result.body.user.email, 'alice@example.com');
        assert.ok(result.headers['set-cookie'][0].includes('HttpOnly'));
        assert.ok(!('password_hash' in result.body.user));
        const record = (
          await pool.query('SELECT password_hash FROM users WHERE email=$1', ['alice@example.com'])
        ).rows[0];
        assert.notEqual(record.password_hash, password);
        assert.ok(await bcrypt.compare(password, record.password_hash));
        await alice.get('/api/auth/me').expect(200);
        await bob
          .post('/api/auth/register')
          .send({ name: 'Bob', email: 'bob@example.com', password })
          .expect(201);
        await supertest(app)
          .post('/api/auth/register')
          .send({ name: 'Duplicate', email: 'alice@example.com', password })
          .expect(409);
      }
    );
    await t.test('login failure is generic and logout clears session', async () => {
      const other = supertest.agent(app);
      await other
        .post('/api/auth/login')
        .send({ email: 'alice@example.com', password: 'wrong' })
        .expect(401);
      await other
        .post('/api/auth/login')
        .send({ email: 'alice@example.com', password })
        .expect(200);
      await other.get('/api/auth/me').expect(200);
      await other.post('/api/auth/logout').send({}).expect(204);
      await other.get('/api/auth/me').expect(401);
    });
    await t.test('reading required, integer, date and slot validation', async () => {
      for (const [body, code] of [
        [r('morning', null), 'VALUE_REQUIRED'],
        [r('morning', 39), 'INVALID_VALUE'],
        [r('morning', 601), 'INVALID_VALUE'],
        [r('morning', 110.5), 'INVALID_VALUE'],
        [r('morning', 100, '9999-01-01'), 'FUTURE_DATE'],
        [r('snack'), 'INVALID_SLOT'],
        [r('morning', 100, '2026-02-30'), 'INVALID_DATE']
      ]) {
        const result = await alice.post('/api/readings').send(body).expect(400);
        assert.equal(result.body.error.code, code);
      }
    });
    await t.test('CRUD, duplicate and four-slot constraint', async () => {
      first = (await alice.post('/api/readings').send(r()).expect(201)).body;
      const duplicate = await alice.post('/api/readings').send(r()).expect(409);
      assert.equal(duplicate.body.error.code, 'DUPLICATE_SLOT');
      await alice.post('/api/readings').send(r('breakfast', 101)).expect(201);
      await alice.post('/api/readings').send(r('lunch', 102)).expect(201);
      await alice.post('/api/readings').send(r('dinner', 104)).expect(201);
      const full = await alice.post('/api/readings').send(r()).expect(409);
      assert.equal(full.body.error.code, 'DAILY_LIMIT');
      await alice
        .put('/api/readings/' + first.id)
        .send(r('morning', 103))
        .expect(200);
      await alice
        .put('/api/readings/' + first.id)
        .send(r('lunch', 103))
        .expect(409);
      const daily = await alice.get('/api/readings?date=2024-03-15').expect(200);
      assert.equal(daily.body.total, 4);
      assert.deepEqual(
        daily.body.readings.map((row) => row.slot),
        ['morning', 'breakfast', 'lunch', 'dinner']
      );
    });
    await t.test('ownership isolates list, reports, update and delete', async () => {
      await bob
        .put('/api/readings/' + first.id)
        .send(r('morning', 400))
        .expect(404);
      await bob.delete('/api/readings/' + first.id).expect(404);
      assert.equal((await bob.get('/api/readings')).body.total, 0);
      assert.equal((await bob.get('/api/reports?date=2024-03-15')).body.daily.count, 0);
      await bob.post('/api/readings').send(r('morning', 600)).expect(201);
      assert.equal((await alice.get('/api/readings?date=2024-03-15')).body.total, 4);
    });
    await t.test('simultaneous duplicate inserts allow exactly one', async () => {
      const responses = await Promise.all([
        alice.post('/api/readings').send(r('morning', 120, '2024-03-16')),
        alice.post('/api/readings').send(r('morning', 121, '2024-03-16'))
      ]);
      assert.deepEqual(responses.map((x) => x.status).sort(), [201, 409]);
    });
    await t.test('reports use exact inclusive date windows, rounding and slot order', async () => {
      await alice
        .post('/api/readings')
        .send(r('morning', 40, '2024-02-01'))
        .expect(201);
      await alice
        .post('/api/readings')
        .send(r('lunch', 600, '2024-02-29'))
        .expect(201);
      await alice
        .post('/api/readings')
        .send(r('morning', 111, '2024-03-01'))
        .expect(201);
      await alice
        .post('/api/readings')
        .send(r('morning', 555, '2024-01-31'))
        .expect(201);
      const { body } = await alice.get('/api/reports?date=2024-03-15').expect(200);
      assert.deepEqual(
        [body.daily.highest, body.daily.lowest, body.daily.average, body.daily.count],
        [104, 101, 102.5, 4]
      );
      assert.deepEqual([body.monthToDate.count, body.monthToDate.average], [5, 104.2]);
      assert.deepEqual(
        [body.monthly.start, body.monthly.end, body.monthly.count, body.monthly.average],
        ['2024-02-01', '2024-02-29', 2, 320]
      );
      assert.deepEqual(
        body.daily.readings.map((row) => row.slot),
        ['morning', 'breakfast', 'lunch', 'dinner']
      );
      const empty = (await alice.get('/api/reports?date=2024-04-02').expect(200)).body.daily;
      assert.equal(empty.count, 0);
      assert.equal(empty.average, null);
      await alice.get('/api/reports?date=9999-01-01').expect(400);
    });
    await t.test('pagination returns stable pages, delete refreshes reports', async () => {
      const p1 = (await alice.get('/api/readings?page=1&limit=2').expect(200)).body;
      const p2 = (await alice.get('/api/readings?page=2&limit=2').expect(200)).body;
      assert.equal(p1.readings.length, 2);
      assert.ok(!p1.readings.some((a) => p2.readings.some((b) => b.id === a.id)));
      await alice.get('/api/readings?page=0').expect(400);
      await alice.delete('/api/readings/' + first.id).expect(204);
      await alice.delete('/api/readings/' + first.id).expect(404);
      assert.equal((await alice.get('/api/reports?date=2024-03-15')).body.daily.count, 3);
    });
    await t.test(
      'history filters are inclusive, paginated and scoped to the current account',
      async () => {
        const { body } = await alice
          .get('/api/readings?from=2024-02-01&to=2024-03-15&slot=lunch&page=1&limit=1')
          .expect(200);
        assert.equal(body.total, 2);
        assert.equal(body.readings.length, 1);
        assert.equal(body.readings[0].date, '2024-03-15');
        assert.equal(body.readings[0].slot, 'lunch');
        const another = (
          await alice
            .get('/api/readings?from=2024-02-01&to=2024-03-15&slot=lunch&page=2&limit=1')
            .expect(200)
        ).body;
        assert.equal(another.readings[0].date, '2024-02-29');
        assert.equal(
          (await bob.get('/api/readings?from=2024-02-01&to=2024-03-15&slot=lunch').expect(200)).body
            .total,
          0
        );
        for (const query of [
          'from=2024-03-15&to=2024-02-01',
          'slot=snack',
          'date=2024-03-15&from=2024-03-01',
          'from=2024-02-30',
          'to=9999-01-01',
          'slot=lunch&slot=dinner',
          'slot=' + encodeURIComponent("morning' OR 1=1")
        ])
          await alice.get('/api/readings?' + query).expect(400);
      }
    );
    await t.test('database constraints reject bypassed validation', async () => {
      const id = (await pool.query("SELECT id FROM users WHERE email='alice@example.com'")).rows[0]
        .id;
      await assert.rejects(
        pool.query('INSERT INTO readings(user_id,reading_date,slot,value) VALUES ($1,$2,$3,$4)', [
          id,
          '2024-03-15',
          'snack',
          100
        ]),
        { code: '23514' }
      );
      await assert.rejects(
        pool.query('INSERT INTO readings(user_id,reading_date,slot,value) VALUES ($1,$2,$3,$4)', [
          id,
          '2024-03-15',
          'morning',
          601
        ]),
        { code: '23514' }
      );
    });
  }
);
