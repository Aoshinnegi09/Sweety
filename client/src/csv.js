import { SLOTS } from './format.js';

// A fixed set of columns prevents accidental export of names, IDs or other account data.
// Dates, constant slot labels, and integer values cannot contain spreadsheet formulas.
export function reportCsv(readings) {
  return (
    [
      'date,time_slot,glucose_mg_dl',
      ...readings.map((r) => [r.date, SLOTS.find((s) => s.id === r.slot).label, r.value].join(','))
    ].join('\r\n') + '\r\n'
  );
}

export function downloadReport(report) {
  const url = URL.createObjectURL(
    new Blob([reportCsv(report.readings)], { type: 'text/csv;charset=utf-8' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sweety-readings-' + report.start + '-to-' + report.end + '.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Delay revocation until the browser has received the download request.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
