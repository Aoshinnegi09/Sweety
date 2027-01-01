import { describe, expect, it } from 'vitest';
import { reportCsv } from '../src/csv.js';
import { shiftMonth } from '../src/format.js';

describe('CSV report', () => {
  it('exports fixed columns in the same order as the selected report without account identifiers', () => {
    expect(
      reportCsv([
        { id: 77, userId: 5, date: '2024-03-15', slot: 'morning', value: 105 },
        { id: 78, userId: 5, date: '2024-03-15', slot: 'dinner', value: 150 }
      ])
    ).toBe(
      'date,time_slot,glucose_mg_dl\r\n2024-03-15,Morning (fasting),105\r\n2024-03-15,After dinner,150\r\n'
    );
    expect(reportCsv([])).toBe('date,time_slot,glucose_mg_dl\r\n');
  });
});
describe('calendar month navigation', () => {
  const today = '2027-01-02';
  it('clamps to leap February', () =>
    expect(shiftMonth('2024-01-31', 1, today)).toBe('2024-02-29'));
  it('crosses year boundaries and never exceeds today', () => {
    expect(shiftMonth('2027-01-02', -1, today)).toBe('2026-12-02');
    expect(shiftMonth('2026-12-31', 1, today)).toBe(today);
  });
});
