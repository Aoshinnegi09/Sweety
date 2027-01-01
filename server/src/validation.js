import { isCalendarDate } from './dates.js';

export const SLOT_LABELS = {
  morning: 'Morning (fasting)',
  breakfast: 'After breakfast',
  lunch: 'After lunch',
  dinner: 'After dinner'
};

export class ApiError extends Error {
  constructor(status, message, code = 'REQUEST_ERROR', field) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export function validDate(date, today) {
  if (!isCalendarDate(date) || date < '0002-01-01')
    throw new ApiError(400, 'Please enter a valid date.', 'INVALID_DATE', 'date');
  if (date > today) throw new ApiError(400, 'Date cannot be in the future.', 'FUTURE_DATE', 'date');
  return date;
}

export function validateReading(body, today) {
  const { date, slot, value } = body || {};
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    throw new ApiError(400, 'Please enter a glucose value.', 'VALUE_REQUIRED', 'value');
  }
  const number =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\d+$/.test(value.trim())
        ? Number(value)
        : NaN;
  if (!Number.isInteger(number) || number < 40 || number > 600) {
    throw new ApiError(
      400,
      'Value must be a whole number between 40 and 600 mg/dl.',
      'INVALID_VALUE',
      'value'
    );
  }
  validDate(date, today);
  if (typeof slot !== 'string' || !Object.hasOwn(SLOT_LABELS, slot))
    throw new ApiError(400, 'Please select a valid time slot.', 'INVALID_SLOT', 'slot');
  return { date, slot, value: number };
}

export function validateAuth(body, register) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body?.password;
  if (register && (!name || name.length > 100))
    throw new ApiError(400, 'Enter a name between 1 and 100 characters.', 'INVALID_NAME', 'name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    throw new ApiError(400, 'Please enter a valid email address.', 'INVALID_EMAIL', 'email');
  if (
    typeof password !== 'string' ||
    !password ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    (register && password.length < 8)
  ) {
    throw new ApiError(
      400,
      register
        ? 'Use at least 8 characters and no more than 72 UTF-8 bytes.'
        : 'Please enter a valid password.',
      'INVALID_PASSWORD',
      'password'
    );
  }
  return { name, email, password };
}

export function positiveInt(value, fallback, max, field) {
  if (value === undefined) return fallback;
  if (
    typeof value !== 'string' ||
    !/^\d+$/.test(value) ||
    Number(value) < 1 ||
    Number(value) > max
  ) {
    throw new ApiError(
      400,
      `${field} must be a positive integer up to ${max}.`,
      'INVALID_PARAMETER',
      field
    );
  }
  return Number(value);
}

// Keep the original exact-date filter while allowing a date range and meal slot.
export function validateReadingFilters(query, today) {
  const date = query.date === undefined ? undefined : validDate(query.date, today);
  const from = query.from === undefined ? undefined : validDate(query.from, today);
  const to = query.to === undefined ? undefined : validDate(query.to, today);
  const slot = query.slot;
  if (date && (from || to)) {
    throw new ApiError(
      400,
      'Use either an exact date or a date range.',
      'INVALID_DATE_RANGE',
      'date'
    );
  }
  if (from && to && from > to) {
    throw new ApiError(400, 'Start date cannot be after end date.', 'INVALID_DATE_RANGE', 'from');
  }
  if (slot !== undefined && (typeof slot !== 'string' || !Object.hasOwn(SLOT_LABELS, slot))) {
    throw new ApiError(400, 'Please select a valid time slot.', 'INVALID_SLOT', 'slot');
  }
  return { date, from, to, slot };
}
