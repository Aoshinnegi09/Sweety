export const SLOTS = [
  { id: 'morning', label: 'Morning (fasting)', short: 'Morning', detail: 'Before eating' },
  { id: 'breakfast', label: 'After breakfast', short: 'Breakfast', detail: 'Post breakfast' },
  { id: 'lunch', label: 'After lunch', short: 'Lunch', detail: 'Post lunch' },
  { id: 'dinner', label: 'After dinner', short: 'Dinner', detail: 'Post dinner' }
];

export function formatDate(date, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(
    new Date(date + 'T00:00:00Z')
  );
}

export function shiftDate(date, days) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function rangeLabel(start, end) {
  if (start === end) return formatDate(start);
  if (start.slice(0, 7) === end.slice(0, 7))
    return start.slice(8).replace(/^0/, '') + '–' + formatDate(end);
  return formatDate(start) + ' – ' + formatDate(end);
}
