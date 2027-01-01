import pg from 'pg';
import { loadConfig } from './config.js';
import { createApp } from './app.js';

const config = loadConfig();
const pool = new pg.Pool({ connectionString: config.databaseUrl });
pool.on('error', (error) => console.error('Database pool error:', error.code || error.name));
await pool.query('SELECT 1');
const server = createApp(pool, config).listen(config.port, () =>
  console.log(`Sweety API listening on port ${config.port}`)
);

function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
