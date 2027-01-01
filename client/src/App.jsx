import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  History as HistoryIcon,
  CircleHelp,
  Droplet,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  Pencil,
  Trash2,
  Sun,
  Sunrise,
  Coffee,
  Check,
  Menu,
  X
} from 'lucide-react';
import Auth, { Brand } from './Auth.jsx';
import ReadingForm from './ReadingForm.jsx';
import Reports, { Metrics, Trend } from './Reports.jsx';
import History from './History.jsx';
import { request } from './api.js';
import { formatDate, SLOTS, shiftDate, shiftMonth, rangeLabel } from './format.js';

const icons = { morning: Sunrise, breakfast: Coffee, lunch: Sun, dinner: Moon };

function DateControl({ selected, today, onChange, monthNavigation }) {
  return (
    <div className="date-control">
      {monthNavigation && (
        <button
          className="icon-btn month-navigation"
          aria-label="Go to previous calendar month"
          title="Previous month"
          disabled={selected.slice(0, 7) <= '0002-01'}
          onClick={() => onChange(shiftMonth(selected, -1, today))}
        >
          <ChevronsLeft size={19} />
        </button>
      )}
      <button
        className="icon-btn"
        aria-label="Previous day"
        onClick={() => onChange(shiftDate(selected, -1))}
        disabled={selected <= '0002-01-01'}
      >
        <ChevronLeft size={19} />
      </button>
      <label className="date-input">
        <CalendarDays size={18} />
        <input
          aria-label="Selected date"
          type="date"
          min="0002-01-01"
          max={today}
          value={selected}
          onChange={(e) => {
            if (e.target.value && e.target.value <= today && e.target.value >= '0002-01-01')
              onChange(e.target.value);
          }}
        />
      </label>
      <button
        className="icon-btn"
        aria-label="Next day"
        disabled={selected >= today}
        onClick={() => onChange(shiftDate(selected, 1))}
      >
        <ChevronRight size={19} />
      </button>
      {monthNavigation && (
        <button
          className="icon-btn month-navigation"
          aria-label="Go to next calendar month"
          title="Next month"
          disabled={selected.slice(0, 7) >= today.slice(0, 7)}
          onClick={() => onChange(shiftMonth(selected, 1, today))}
        >
          <ChevronsRight size={19} />
        </button>
      )}
      {selected !== today && (
        <button className="text-button today-button" onClick={() => onChange(today)}>
          Today
        </button>
      )}
    </div>
  );
}

function DailySlots({ report, onAdd, onEdit, onDelete }) {
  return (
    <section className="card slot-card">
      <div className="section-head">
        <div>
          <h2>Daily readings</h2>
          <p className="muted">
            {formatDate(report.start, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <span className="count-pill">{report.count}/4 logged</span>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={report.count}
        aria-label="Readings recorded"
      >
        {SLOTS.map((s, i) => (
          <i key={s.id} className={i < report.count ? 'filled' : ''} />
        ))}
      </div>
      {report.count === 0 && (
        <div className="inline-empty">
          No readings yet for this day. Add your first reading below.
        </div>
      )}
      <div className="slot-list">
        {SLOTS.map((s) => {
          const reading = report.readings.find((r) => r.slot === s.id);
          const Icon = icons[s.id];
          return (
            <div className="slot-row" key={s.id}>
              <span className={'slot-icon slot-' + s.id}>
                <Icon size={22} />
              </span>
              <div className="slot-info">
                <strong>{s.label}</strong>
                <small>{s.detail}</small>
              </div>
              {reading ? (
                <>
                  <span className="reading-number">
                    {reading.value} <small>mg/dl</small>
                  </span>
                  <div className="slot-actions">
                    <button
                      className="icon-btn"
                      aria-label={'Edit ' + s.label}
                      onClick={() => onEdit(reading)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-btn delete-icon"
                      aria-label={'Delete ' + s.label}
                      onClick={() => onDelete(reading)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </>
              ) : (
                <button
                  className="add-slot"
                  aria-label={'Add ' + s.label}
                  onClick={() => onAdd(s.id)}
                >
                  <Plus size={16} /> Add
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DeleteDialog({ reading, onClose, onConfirm }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const d = ref.current;
    d.showModal?.();
    return () => d.close?.();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal delete-modal"
      aria-labelledby="delete-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <span className="modal-icon danger">
        <Trash2 size={23} />
      </span>
      <h2 id="delete-title">Delete this reading?</h2>
      <p className="muted">
        {SLOTS.find((s) => s.id === reading.slot).label} · {reading.value} mg/dl ·{' '}
        {formatDate(reading.date)}. This cannot be undone.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="secondary" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button
          className="danger-button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Deleting…' : 'Delete reading'}
        </button>
      </div>
    </dialog>
  );
}

function Diary({ session, onLogout, onExpired }) {
  const [page, setPage] = useState('dashboard');
  const [reportPeriod, setReportPeriod] = useState('monthToDate');
  const [selected, setSelected] = useState(session.today);
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [refresh, setRefresh] = useState(0);
  const [form, setForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [message, setMessage] = useState('');
  const [menu, setMenu] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [today, setToday] = useState(session.today);

  useEffect(() => {
    if (page === 'history') return;
    const controller = new AbortController();
    setState({ data: null, error: '', loading: true });
    request('/reports?date=' + encodeURIComponent(selected), { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, error: '', loading: false });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        if (err.status === 401) onExpired();
        else setState({ data: null, error: err.message, loading: false });
      });
    return () => controller.abort();
  }, [selected, refresh, onExpired, page]);

  // Recheck the server's calendar when returning to a tab after midnight.
  useEffect(() => {
    const controller = new AbortController();
    const sync = () =>
      request('/auth/me', { signal: controller.signal })
        .then((data) => setToday(data.today))
        .catch((err) => {
          if (err.status === 401) onExpired();
        });
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [onExpired]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (event) => {
      if (event.key === 'Escape') setMenu(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menu]);

  const handleError = (err) => {
    if (err.status === 401) onExpired();
    throw err;
  };
  const save = async (values) => {
    try {
      await request('/readings' + (form.reading ? '/' + form.reading.id : ''), {
        method: form.reading ? 'PUT' : 'POST',
        body: values
      });
      setMessage(form.reading ? 'Reading updated.' : 'Reading saved.');
      setForm(null);
      setSelected(values.date);
      setRefresh((n) => n + 1);
    } catch (err) {
      handleError(err);
    }
  };
  const remove = async () => {
    try {
      await request('/readings/' + deleting.id, { method: 'DELETE' });
      setDeleting(null);
      setMessage('Reading deleted.');
      setRefresh((n) => n + 1);
    } catch (err) {
      handleError(err);
    }
  };
  const logout = async () => {
    setLogoutBusy(true);
    setLogoutError('');
    try {
      await request('/auth/logout', { method: 'POST', body: {} });
      onLogout();
    } catch (e) {
      setLogoutError(e.message);
    } finally {
      setLogoutBusy(false);
    }
  };
  const navigate = (next) => {
    setPage(next);
    setMenu(false);
  };
  const initials = session.user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase();
  const firstName = session.user.name.split(/\s+/)[0];
  const report = state.data;
  return (
    <div className="app-shell">
      <aside className={'sidebar ' + (menu ? 'sidebar-open' : '')}>
        <div className="sidebar-top">
          <Brand />
          <button
            className="mobile-close icon-btn"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <nav id="main-navigation" aria-label="Main navigation">
          <button
            onClick={() => navigate('dashboard')}
            className={page === 'dashboard' ? 'nav-active' : ''}
            aria-current={page === 'dashboard' ? 'page' : undefined}
          >
            <LayoutDashboard size={20} /> Overview
          </button>
          <button
            onClick={() => navigate('reports')}
            className={page === 'reports' ? 'nav-active' : ''}
            aria-current={page === 'reports' ? 'page' : undefined}
          >
            <Activity size={20} /> Reports
          </button>
          <button
            onClick={() => navigate('history')}
            className={page === 'history' ? 'nav-active' : ''}
            aria-current={page === 'history' ? 'page' : undefined}
          >
            <HistoryIcon size={20} /> History
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Droplet size={19} />
            <span>
              One reading at a time.<small>Your personal glucose diary</small>
            </span>
          </div>
          <button onClick={logout} className="logout" disabled={logoutBusy}>
            <LogOut size={19} />
            {logoutBusy ? 'Signing out…' : 'Log out'}
          </button>
          {logoutError && (
            <p role="alert" className="logout-error">
              {logoutError}
            </p>
          )}
        </div>
      </aside>
      {menu && (
        <button
          aria-label="Close navigation"
          className="menu-overlay"
          onClick={() => setMenu(false)}
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-start">
            <button
              className="mobile-menu icon-btn"
              aria-label="Open navigation"
              aria-expanded={menu}
              aria-controls="main-navigation"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <span>{{ dashboard: 'Overview', reports: 'Reports', history: 'History' }[page]}</span>
          </div>
          <div className="account">
            <div className="avatar">{initials}</div>
            <div className="account-text">
              <strong>{session.user.name}</strong>
              <small>Personal account</small>
            </div>
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <h1>
                {page === 'dashboard'
                  ? 'Hello, ' + firstName + '!'
                  : page === 'history'
                    ? 'Reading history'
                    : 'Your reports'}
              </h1>
              <p className="muted">
                {page === 'dashboard'
                  ? 'Here’s your glucose diary at a glance.'
                  : page === 'history'
                    ? 'Find and manage your past glucose readings.'
                    : 'Explore your readings across different time periods.'}
              </p>
            </div>
            <button
              className="primary add-main"
              onClick={() =>
                setForm({
                  slot:
                    page !== 'history' && report?.daily.readings.length < 4
                      ? SLOTS.find((s) => !report.daily.readings.some((r) => r.slot === s.id))?.id
                      : undefined
                })
              }
            >
              <Plus size={20} /> Add reading
            </button>
          </div>
          {page === 'history' ? (
            <History
              today={today}
              refresh={refresh}
              onExpired={onExpired}
              onEdit={(reading) => setForm({ reading })}
              onDelete={setDeleting}
            />
          ) : (
            <>
              <div className="date-row">
                <div>
                  <h2>
                    {formatDate(selected, { weekday: 'long', month: 'long', day: 'numeric' })}
                  </h2>
                  <span className="muted date-year">
                    {formatDate(selected, { year: 'numeric' })}
                    {selected === today ? ' · Today' : ''}
                  </span>
                </div>
                <DateControl
                  selected={selected}
                  today={today}
                  onChange={setSelected}
                  monthNavigation={page === 'reports'}
                />
              </div>
              {state.loading ? (
                <div className="card loading" role="status">
                  Loading your readings…
                </div>
              ) : state.error ? (
                <div className="card loading">
                  <p role="alert">{state.error}</p>
                  <button className="secondary" onClick={() => setRefresh((n) => n + 1)}>
                    Try again
                  </button>
                </div>
              ) : page === 'reports' ? (
                <Reports data={report} period={reportPeriod} setPeriod={setReportPeriod} />
              ) : (
                <>
                  <Metrics report={report.daily} />
                  <div className="dashboard-grid">
                    <DailySlots
                      report={report.daily}
                      onAdd={(slot) => setForm({ slot })}
                      onEdit={(reading) => setForm({ reading })}
                      onDelete={setDeleting}
                    />
                    <section className="card monthly-card">
                      <div className="section-head">
                        <div>
                          <h2>Month-to-date</h2>
                          <p className="muted">
                            {rangeLabel(report.monthToDate.start, report.monthToDate.end)}
                          </p>
                        </div>
                        <span className="metric-icon teal">
                          <Activity size={19} />
                        </span>
                      </div>
                      <div className="month-main">
                        <span>Average glucose</span>
                        <strong>
                          {report.monthToDate.average === null
                            ? '—'
                            : report.monthToDate.average.toFixed(1)}{' '}
                          <small>mg/dl</small>
                        </strong>
                      </div>
                      <div className="month-stats">
                        <div>
                          <span>Highest</span>
                          <strong>{report.monthToDate.highest ?? '—'}</strong>
                        </div>
                        <div>
                          <span>Lowest</span>
                          <strong>{report.monthToDate.lowest ?? '—'}</strong>
                        </div>
                        <div>
                          <span>Readings</span>
                          <strong>{report.monthToDate.count}</strong>
                        </div>
                      </div>
                      <button
                        className="report-link"
                        onClick={() => {
                          setReportPeriod('monthToDate');
                          navigate('reports');
                        }}
                      >
                        View all reports <ArrowRight size={18} />
                      </button>
                    </section>
                  </div>
                  <Trend report={report.monthToDate} label="Month-to-date" />
                </>
              )}
            </>
          )}
          <footer className="footer">
            <CircleHelp size={15} /> Sweety records readings only. It does not diagnose or recommend
            treatment.
          </footer>
        </div>
      </main>
      {form && (
        <ReadingForm
          key={form.reading?.id || form.slot || 'new'}
          reading={form.reading}
          initialDate={page === 'history' ? today : selected}
          initialSlot={form.slot}
          today={today}
          onSave={save}
          onClose={() => setForm(null)}
        />
      )}
      {deleting && (
        <DeleteDialog reading={deleting} onClose={() => setDeleting(null)} onConfirm={remove} />
      )}
      {message && (
        <div className="toast" role="status">
          <Check size={18} />
          {message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  // Stable function identity keeps the report effect from rerunning on every render.
  const clearSession = useCallback(() => setSession(null), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    request('/auth/me', { signal: controller.signal })
      .then(setSession)
      .catch((e) => {
        if (e.name !== 'AbortError' && e.status !== 401) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);
  if (loading)
    return (
      <main className="initial-screen">
        <Brand />
        <p role="status">Loading…</p>
      </main>
    );
  if (error)
    return (
      <main className="initial-screen">
        <Brand />
        <p role="alert">{error}</p>
        <button className="primary" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </main>
    );
  return session ? (
    <Diary session={session} onLogout={clearSession} onExpired={clearSession} />
  ) : (
    <Auth onSession={setSession} />
  );
}
