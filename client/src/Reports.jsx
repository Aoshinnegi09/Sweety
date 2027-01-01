import {
  Activity,
  ArrowDown,
  ArrowUp,
  Hash,
  ChartNoAxesCombined,
  CalendarDays,
  Download
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { formatDate, rangeLabel, shiftDate } from './format.js';
import { downloadReport } from './csv.js';

const metrics = [
  { key: 'average', title: 'Average glucose', icon: Activity, tone: 'teal', unit: 'mg/dl' },
  { key: 'highest', title: 'Highest reading', icon: ArrowUp, tone: 'peach', unit: 'mg/dl' },
  { key: 'lowest', title: 'Lowest reading', icon: ArrowDown, tone: 'blue', unit: 'mg/dl' },
  { key: 'count', title: 'Readings logged', icon: Hash, tone: 'lavender', unit: 'readings' }
];

export function Metrics({ report }) {
  return (
    <div className="metric-grid">
      {metrics.map(({ key, title, icon: Icon, tone, unit }) => (
        <article className="metric card" key={key}>
          <div className="metric-top">
            <span>{title}</span>
            <span className={'metric-icon ' + tone}>
              <Icon size={19} />
            </span>
          </div>
          <div className="metric-value">
            {report[key] === null ? '—' : key === 'average' ? report[key].toFixed(1) : report[key]}
            <small>{unit}</small>
          </div>
        </article>
      ))}
    </div>
  );
}

export function Trend({ report, label }) {
  const days = new Map();
  for (const r of report.readings) {
    const values = days.get(r.date) || [];
    values.push(r.value);
    days.set(r.date, values);
  }
  const points = [];
  for (let day = report.start; day <= report.end; day = shiftDate(day, 1)) {
    const values = days.get(day);
    points.push({
      date: day,
      count: values?.length || 0,
      lowest: values ? Math.min(...values) : null,
      highest: values ? Math.max(...values) : null,
      average: values
        ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
        : null
    });
  }
  return (
    <section className="card trend-card">
      <div className="section-head">
        <div>
          <h2>Glucose trend</h2>
          <p className="muted">{label} · Daily averages (mg/dl)</p>
        </div>
        <span className="chart-key">
          <i /> Average
        </span>
      </div>
      {!report.count ? (
        <div className="empty-chart">
          <ChartNoAxesCombined size={35} />
          <h3>No readings for this period</h3>
          <p>Log a glucose reading to begin your trend.</p>
        </div>
      ) : (
        <div
          className="chart-wrap"
          role="img"
          aria-label={
            'Line chart of daily average glucose readings, ' + rangeLabel(report.start, report.end)
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 12, right: 16, left: -15, bottom: 0 }}>
              <CartesianGrid stroke="#e7ece8" vertical={false} strokeDasharray="4 4" />
              <XAxis
                dataKey="date"
                tickFormatter={(d) => formatDate(d, { day: 'numeric', month: 'short' })}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: '#53695b' }}
                minTickGap={22}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: '#53695b' }}
                domain={[0, 'auto']}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length || !payload[0].payload.count) return null;
                  const point = payload[0].payload;
                  return (
                    <div className="trend-tooltip">
                      <strong>{formatDate(point.date)}</strong>
                      <div>
                        <span>Average</span>
                        <b>{point.average.toFixed(1)} mg/dl</b>
                      </div>
                      <div>
                        <span>Lowest / highest</span>
                        <b>
                          {point.lowest} / {point.highest}
                        </b>
                      </div>
                      <div>
                        <span>Readings</span>
                        <b>{point.count}</b>
                      </div>
                    </div>
                  );
                }}
              />
              <Line
                type="linear"
                dataKey="average"
                stroke="#378471"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#378471', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export default function Reports({ data, period, setPeriod }) {
  const options = [
    ['daily', 'Daily'],
    ['monthToDate', 'Month-to-date'],
    ['monthly', 'Previous month']
  ];
  const report = data[period];
  return (
    <>
      <div className="report-tabs" aria-label="Report period">
        {options.map(([key, label]) => (
          <button
            key={key}
            className={period === key ? 'active' : ''}
            aria-pressed={period === key}
            onClick={() => setPeriod(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="report-toolbar">
        <div className="range-caption">
          <CalendarDays size={17} />
          {rangeLabel(report.start, report.end)}
        </div>
        <button
          className="secondary export-button"
          disabled={!report.count}
          onClick={() => downloadReport(report)}
        >
          <Download size={17} /> Export CSV
        </button>
      </div>
      <Metrics report={report} />
      {!report.count && (
        <section className="card report-empty">
          <h2>No readings yet</h2>
          <p className="muted">
            There are no glucose readings in this period. Try selecting another date or adding a
            reading.
          </p>
        </section>
      )}
      {period === 'daily' ? (
        <section className="card report-detail">
          <h2>Daily reading breakdown</h2>
          {report.count ? (
            <div className="report-list">
              {report.readings.map((r) => (
                <div key={r.id}>
                  <span>
                    {
                      {
                        morning: 'Morning (fasting)',
                        breakfast: 'After breakfast',
                        lunch: 'After lunch',
                        dinner: 'After dinner'
                      }[r.slot]
                    }
                  </span>
                  <strong>
                    {r.value} <small>mg/dl</small>
                  </strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No readings on this day.</p>
          )}
        </section>
      ) : (
        <Trend report={report} label={period === 'monthly' ? 'Previous month' : 'Month-to-date'} />
      )}
    </>
  );
}
