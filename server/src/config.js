import 'dotenv/config';

export function loadConfig(env = process.env) {
  const { DATABASE_URL: databaseUrl, JWT_SECRET: jwtSecret } = env;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.startsWith('replace_with_')) {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 characters.');
  }
  const timezone = env.APP_TIMEZONE || 'Asia/Kolkata';
  new Intl.DateTimeFormat('en', { timeZone: timezone });
  const port = Number(env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
  return { databaseUrl, jwtSecret, timezone, port, cookieSecure: env.COOKIE_SECURE === 'true' };
}
