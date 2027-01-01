import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { todayIn, reportRanges } from './dates.js';
import {
  ApiError,
  validateAuth,
  validateReading,
  validateReadingFilters,
  validDate,
  positiveInt
} from './validation.js';
import { readingsRepository, summarize } from './readings.js';

const COOKIE = 'sweety_session';
const WEEK = 7 * 24 * 60 * 60 * 1000;

export function createApp(pool, config, { authLimit = 30 } = {}) {
  const app = express();
  const repo = readingsRepository(pool);
  const today = () => todayIn(config.timezone);
  const cookie = { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/' };
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'img-src': ["'self'", 'data:'],
          'script-src': ["'self'"],
          'style-src': ["'self'", "'unsafe-inline'"]
        }
      }
    })
  );
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());

  // All state-changing requests use JSON (not cross-site HTML form submissions).
  app.use('/api', (req, _res, next) => {
    if (['POST', 'PUT'].includes(req.method) && !req.is('application/json')) {
      return next(
        new ApiError(415, 'Send requests as application/json.', 'UNSUPPORTED_MEDIA_TYPE')
      );
    }
    next();
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authLimit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        error: { code: 'RATE_LIMIT', message: 'Too many attempts. Please try again later.' }
      })
  });
  function startSession(res, user) {
    const token = jwt.sign({}, config.jwtSecret, {
      algorithm: 'HS256',
      subject: String(user.id),
      expiresIn: '7d',
      issuer: 'sweety'
    });
    res.cookie(COOKIE, token, { ...cookie, maxAge: WEEK });
    return { user, today: today(), timezone: config.timezone };
  }
  async function requireUser(req, _res, next) {
    let id;
    try {
      const payload = jwt.verify(req.cookies[COOKIE] || '', config.jwtSecret, {
        algorithms: ['HS256'],
        issuer: 'sweety'
      });
      id = Number(payload.sub);
      if (!Number.isSafeInteger(id) || id < 1) throw new Error();
    } catch {
      throw new ApiError(401, 'Please log in to continue.', 'UNAUTHENTICATED');
    }
    const { rows } = await pool.query('SELECT id,name,email FROM users WHERE id=$1', [id]);
    if (!rows.length) throw new ApiError(401, 'Please log in to continue.', 'UNAUTHENTICATED');
    req.user = rows[0];
    next();
  }
  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  app.post('/api/auth/register', loginLimiter, async (req, res) => {
    const { name, email, password } = validateAuth(req.body, true);
    const hash = await bcrypt.hash(password, 12);
    try {
      const { rows } = await pool.query(
        'INSERT INTO users (name,email,password_hash) VALUES ($1,$2,$3) RETURNING id,name,email',
        [name, email, hash]
      );
      res.status(201).json(startSession(res, rows[0]));
    } catch (error) {
      if (error.code === '23505')
        throw new ApiError(
          409,
          'An account with this email already exists.',
          'EMAIL_EXISTS',
          'email'
        );
      throw error;
    }
  });

  // Compare against a dummy bcrypt hash for missing users, so both paths do work.
  const dummyHash = bcrypt.hashSync('unused-dummy-password', 12);
  app.post('/api/auth/login', loginLimiter, async (req, res) => {
    const { email, password } = validateAuth(req.body, false);
    const { rows } = await pool.query(
      'SELECT id,name,email,password_hash FROM users WHERE email=$1',
      [email]
    );
    const record = rows[0];
    const matches = await bcrypt.compare(password, record?.password_hash || dummyHash);
    if (!record || !matches)
      throw new ApiError(401, 'Incorrect email or password.', 'INVALID_CREDENTIALS');
    const { password_hash, ...user } = record;
    res.json(startSession(res, user));
  });
  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(COOKIE, cookie);
    res.status(204).end();
  });
  app.get('/api/auth/me', requireUser, (req, res) =>
    res.json({ user: req.user, today: today(), timezone: config.timezone })
  );

  app.get('/api/readings', requireUser, async (req, res) => {
    const filters = validateReadingFilters(req.query, today());
    const page = positiveInt(req.query.page, 1, 1000000, 'page');
    const limit = positiveInt(req.query.limit, 20, 100, 'limit');
    res.json(await repo.list(req.user.id, { ...filters, page, limit }));
  });
  app.post('/api/readings', requireUser, async (req, res) => {
    res.status(201).json(await repo.create(req.user.id, validateReading(req.body, today())));
  });
  app.put('/api/readings/:id', requireUser, async (req, res) => {
    const id = positiveInt(req.params.id, undefined, 2147483647, 'id');
    res.json(await repo.update(req.user.id, id, validateReading(req.body, today())));
  });
  app.delete('/api/readings/:id', requireUser, async (req, res) => {
    await repo.remove(req.user.id, positiveInt(req.params.id, undefined, 2147483647, 'id'));
    res.status(204).end();
  });

  app.get('/api/reports', requireUser, async (req, res) => {
    const date = validDate(req.query.date ?? today(), today());
    const ranges = reportRanges(date);
    const data = await repo.range(req.user.id, ranges.monthly.start, date);
    const report = (range) => {
      const readings = data.filter((r) => r.date >= range.start && r.date <= range.end);
      return { ...range, ...summarize(readings), readings };
    };
    res.json({
      selectedDate: date,
      daily: report(ranges.daily),
      monthToDate: report(ranges.monthToDate),
      monthly: report(ranges.monthly)
    });
  });
  app.use('/api', (_req, _res, next) =>
    next(new ApiError(404, 'Endpoint not found.', 'NOT_FOUND'))
  );

  const dist = path.resolve('client/dist');
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use((error, _req, res, _next) => {
    if (error instanceof ApiError)
      return res
        .status(error.status)
        .json({ error: { code: error.code, message: error.message, field: error.field } });
    if (error.type === 'entity.parse.failed')
      return res
        .status(400)
        .json({ error: { code: 'INVALID_JSON', message: 'Invalid JSON request.' } });
    if (error.type === 'entity.too.large')
      return res
        .status(413)
        .json({ error: { code: 'BODY_TOO_LARGE', message: 'Request is too large.' } });
    // Avoid logging request bodies, tokens, or patient readings.
    console.error('Unexpected API error:', error.code || error.name);
    res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Something went wrong. Please try again.' }
    });
  });
  return app;
}
