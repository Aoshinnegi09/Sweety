import test from 'node:test';
import assert from 'node:assert/strict';
import { todayIn, isCalendarDate, reportRanges } from '../src/dates.js';
import { validateReading, validateAuth } from '../src/validation.js';
import { summarize } from '../src/readings.js';

const today = '2026-10-15';
const valid = { date: today, slot: 'lunch', value: 120 };

test('date validation rejects impossible dates and honors leap years', () => {
  assert.equal(isCalendarDate('2024-02-29'), true);
  for (const date of ['2026-02-29', '2026-02-30', '2026-13-01', '2026-1-1', 'not-a-date'])
    assert.equal(isCalendarDate(date), false);
});
test('configured calendar changes day across UTC boundary', () => {
  assert.equal(todayIn('Asia/Kolkata', new Date('2026-10-14T20:00:00Z')), today);
});
test('reading accepts both inclusive boundaries', () => {
  assert.equal(validateReading({ ...valid, value: 40 }, today).value, 40);
  assert.equal(validateReading({ ...valid, value: '600' }, today).value, 600);
});
test('value is required and must be a whole number in range', () => {
  for (const value of [undefined, null, '', '  '])
    assert.throws(() => validateReading({ ...valid, value }, today), { code: 'VALUE_REQUIRED' });
  for (const value of [39, 601, 120.5, '120.5', '1e2', true, [], {}, 'abc'])
    assert.throws(() => validateReading({ ...valid, value }, today), { code: 'INVALID_VALUE' });
});
test('future dates, invalid dates and unknown slots rejected', () => {
  assert.throws(() => validateReading({ ...valid, date: '2026-10-16' }, today), {
    code: 'FUTURE_DATE'
  });
  assert.throws(() => validateReading({ ...valid, date: '2026-02-30' }, today), {
    code: 'INVALID_DATE'
  });
  assert.throws(() => validateReading({ ...valid, slot: 'snack' }, today), {
    code: 'INVALID_SLOT'
  });
});
test('report periods match assignment example', () => {
  assert.deepEqual(reportRanges(today), {
    daily: { start: today, end: today },
    monthToDate: { start: '2026-10-01', end: today },
    monthly: { start: '2026-09-01', end: '2026-09-30' }
  });
});
test('previous month handles new year and leap February', () => {
  assert.deepEqual(reportRanges('2027-01-01').monthly, { start: '2026-12-01', end: '2026-12-31' });
  assert.deepEqual(reportRanges('2024-03-01').monthly, { start: '2024-02-01', end: '2024-02-29' });
});
test('statistics use all values and round to one decimal; empty returns nulls', () => {
  assert.deepEqual(summarize([{ value: 100 }, { value: 101 }, { value: 101 }]), {
    count: 3,
    highest: 101,
    lowest: 100,
    average: 100.7
  });
  assert.deepEqual(summarize([]), { count: 0, highest: null, lowest: null, average: null });
});
test('auth normalizes email and rejects bcrypt-truncating passwords', () => {
  assert.equal(
    validateAuth({ name: ' Alex ', email: ' A@EXAMPLE.COM ', password: 'password123' }, true).email,
    'a@example.com'
  );
  assert.throws(
    () => validateAuth({ name: 'Alex', email: 'a@example.com', password: 'é'.repeat(37) }, true),
    { code: 'INVALID_PASSWORD' }
  );
});
