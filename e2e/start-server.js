import 'dotenv/config';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createApp } from '../server/src/app.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error('Set TEST_DATABASE_URL to a dedicated test database.');
const schema = 'e2e_' + randomBytes(8).toString('hex');
const admin = new pg.Pool({ connectionString: databaseUrl });
let pool;
let server;
let stopping = false;
async function close() {
  if (stopping) return;
  stopping = true;
  if (server) await new Promise((resolve) => server.close(resolve));
  if (pool) await pool.end();
  await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
  await admin.end();
}
try {
  await admin.query('CREATE SCHEMA ' + schema);
  pool = new pg.Pool({ connectionString: databaseUrl, options: '-c search_path=' + schema });
  await pool.query(await readFile(new URL('../server/db/schema.sql', import.meta.url), 'utf8'));
  const app = createApp(
    pool,
    {
      jwtSecret: randomBytes(48).toString('hex'),
      timezone: 'Asia/Kolkata',
      cookieSecure: false
    },
    { authLimit: 1000 }
  );
  server = app.listen(4178, '127.0.0.1', () => console.log('Isolated browser test server running'));
  const shutdown = () =>
    close()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) {
  await close();
  throw error;
}
