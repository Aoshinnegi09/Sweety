import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  Pencil,
  Trash2,
  History as HistoryIcon
} from 'lucide-react';
import { request } from './api.js';
import { formatDate, SLOTS } from './format.js';

const empty = { from: '', to: '', slot: '' };
const pageSize = 10;

export default function History({ today, refresh, onExpired, onEdit, onDelete }) {
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState(empty);
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [filterError, setFilterError] = useState('');
  const [state, setState] = useState({ loading: true, data: null, error: '' });

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    setState({ loading: true, data: null, error: '' });
    request('/readings?' + params, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        const last = Math.max(1, Math.ceil(data.total / pageSize));
        // Deleting the only item on the last page should take you to the previous page.
        if (page > last) setPage(last);
        else setState({ loading: false, data, error: '' });
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        if (error.status === 401) onExpired();
        else setState({ loading: false, data: null, error: error.message });
      });
    return () => controller.abort();
  }, [filters, page, refresh, retry, onExpired]);

  const update = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  function apply(event) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setFilterError('Start date cannot be after end date.');
      return;
    }
    if (draft.from > today || draft.to > today) {
      setFilterError('Dates cannot be in the future.');
      return;
    }
    setFilterError('');
    setPage(1);
    setFilters({ ...draft });
  }

  function clear() {
    setDraft(empty);
    setFilters({ ...empty });
    setPage(1);
    setFilterError('');
  }

  const data = state.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;
  const hasFilter = Object.values(filters).some(Boolean);
  return (
    <section className="card history-card" aria-labelledby="history-title">
      <div className="section-head">
        <div>
          <h2 id="history-title">All readings</h2>
          <p className="muted">Filter by date or time slot.</p>
        </div>
        {data && (
          <span className="count-pill" role="status">
            {data.total} {data.total === 1 ? 'reading' : 'readings'}
          </span>
        )}
      </div>
      <form className="history-filters" onSubmit={apply} noValidate>
        <label>
          From date
          <input
            type="date"
            min="0002-01-01"
            max={today}
            value={draft.from}
            onChange={(e) => update('from', e.target.value)}
          />
        </label>
        <label>
          To date
          <input
            type="date"
            min="0002-01-01"
            max={today}
            value={draft.to}
            onChange={(e) => update('to', e.target.value)}
          />
        </label>
        <label>
          Time slot
          <select value={draft.slot} onChange={(e) => update('slot', e.target.value)}>
            <option value="">All slots</option>
            {SLOTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <div className="filter-actions">
          <button type="submit" className="primary">
            <Filter size={16} /> Apply filters
          </button>
          <button type="button" className="secondary" onClick={clear}>
            Clear
          </button>
        </div>
      </form>
      {filterError && (
        <p className="error" role="alert">
          {filterError}
        </p>
      )}
      {state.loading ? (
        <div className="history-empty" role="status">
          Loading readings…
        </div>
      ) : state.error ? (
        <div className="history-empty">
          <p role="alert">{state.error}</p>
          <button className="secondary" onClick={() => setRetry((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : !data?.total ? (
        <div className="history-empty">
          <HistoryIcon size={30} />
          <h3>{hasFilter ? 'No matching readings' : 'No readings yet'}</h3>
          <p className="muted">
            {hasFilter
              ? 'Try changing or clearing your filters.'
              : 'Add your first reading to begin your history.'}
          </p>
          {hasFilter && (
            <button className="secondary" onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="history-table-wrap">
            <table className="history-table">
              <caption className="sr-only">
                Your glucose reading history, newest dates first
              </caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Time slot</th>
                  <th scope="col">Glucose (mg/dl)</th>
                  <th scope="col" className="history-action-heading">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.readings.map((r) => {
                  const slot = SLOTS.find((s) => s.id === r.slot);
                  const name = slot.label + ' on ' + r.date;
                  return (
                    <tr key={r.id}>
                      <td>
                        <div className="history-date">
                          <CalendarDays size={16} />
                          {formatDate(r.date)}
                        </div>
                      </td>
                      <td>
                        <span className={'history-slot slot-' + r.slot}>{slot.label}</span>
                      </td>
                      <td className="history-value">
                        <strong>{r.value}</strong>
                        <small> mg/dl</small>
                      </td>
                      <td>
                        <div className="history-actions">
                          <button
                            className="icon-btn"
                            aria-label={'Edit ' + name}
                            onClick={() => onEdit(r)}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            className="icon-btn delete-icon"
                            aria-label={'Delete ' + name}
                            onClick={() => onDelete(r)}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="history-pagination">
            <p className="muted" role="status">
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, data.total)} of{' '}
              {data.total}
            </p>
            <div className="pagination-controls" aria-label="Reading history pagination">
              <button
                className="secondary"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
                <span>Previous</span>
              </button>
              <span className="page-count">
                Page {page} of {pages}
              </span>
              <button
                className="secondary"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
              >
                <span>Next</span>
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
