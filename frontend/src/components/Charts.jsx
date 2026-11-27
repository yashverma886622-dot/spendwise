import { formatINR, formatShortINR } from '../utils/format.js';

export function MonthlyBarChart({ data = [] }) {
  if (!data.length) {
    return (
      <div className="chart-empty">
        Add income or expense transactions to view monthly cashflow trends.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.income || 0, d.expense || 0])
  );
  // Round up slightly for clean Y-axis ticks
  const ceiling = Math.ceil(maxVal / 1000) * 1000 || 1000;
  const ticks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="vchart-wrap">
      <div className="vchart-legend">
        <span className="legend-item">
          <span className="legend-swatch income" />
          Income
        </span>
        <span className="legend-item">
          <span className="legend-swatch expense" />
          Expense
        </span>
      </div>

      <div className="vchart-body">
        {/* Y-Axis Labels + Reference Lines */}
        <div className="vchart-grid">
          {ticks.map((ratio) => (
            <div key={ratio} className="vchart-grid-row">
              <span className="vchart-ylabel">
                {formatShortINR(ceiling * ratio)}
              </span>
              <span className="vchart-gridline" />
            </div>
          ))}
        </div>

        {/* Grouped Bars */}
        <div className="vchart-bars">
          {data.map((item) => {
            const incPct = Math.min(100, ((item.income || 0) / ceiling) * 100);
            const expPct = Math.min(100, ((item.expense || 0) / ceiling) * 100);
            return (
              <div key={item.month} className="vchart-group">
                <div className="vchart-pair">
                  <div
                    className="vbar income"
                    style={{ height: `${Math.max(incPct, item.income > 0 ? 3 : 0)}%` }}
                    tabIndex={0}
                  >
                    <div className="vbar-tooltip">
                      <strong>{item.label} Income</strong>
                      <span>{formatINR(item.income)}</span>
                    </div>
                  </div>
                  <div
                    className="vbar expense"
                    style={{ height: `${Math.max(expPct, item.expense > 0 ? 3 : 0)}%` }}
                    tabIndex={0}
                  >
                    <div className="vbar-tooltip">
                      <strong>{item.label} Expense</strong>
                      <span>{formatINR(item.expense)}</span>
                    </div>
                  </div>
                </div>
                <span className="vchart-xlabel">{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const CATEGORY_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
];

export function CategoryBarChart({ data = [] }) {
  if (!data.length) {
    return (
      <div className="chart-empty">
        No expense transactions recorded yet for category breakdown.
      </div>
    );
  }

  const maxTotal = Math.max(1, ...data.map((d) => d.total || 0));

  return (
    <div className="hchart-list">
      {data.map((item, idx) => {
        const widthPct = Math.max(2, (item.total / maxTotal) * 100);
        const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
        return (
          <div key={item.category} className="hchart-row">
            <div className="hchart-meta">
              <span className="hchart-cat">
                <span
                  className="hchart-dot"
                  style={{ backgroundColor: color }}
                />
                {item.category}
              </span>
              <span className="hchart-val">
                {formatINR(item.total)}{' '}
                <span className="hchart-pct">({item.percentage}%)</span>
              </span>
            </div>
            <div className="hchart-track">
              <div
                className="hchart-fill"
                style={{ width: `${widthPct}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CategoryDonutChart({ data = [], totalExpense = 0 }) {
  if (!data.length || totalExpense <= 0) {
    return (
      <div className="chart-empty">
        No expense transactions recorded for this period.
      </div>
    );
  }

  let cumulative = 0;
  const segments = data.map((item, idx) => {
    const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
    const pct = totalExpense > 0 ? (item.total / totalExpense) * 100 : 0;
    const start = cumulative;
    cumulative += pct;
    return {
      ...item,
      color,
      start,
      end: cumulative,
    };
  });

  const gradientStops = segments
    .map((s) => `${s.color} ${s.start.toFixed(2)}% ${s.end.toFixed(2)}%`)
    .join(', ');

  return (
    <div className="donut-layout">
      <div className="donut-wrap">
        <div
          className="donut-ring"
          style={{ background: `conic-gradient(${gradientStops})` }}
          role="img"
          aria-label="Expense distribution donut chart"
        >
          <div className="donut-hole">
            <span className="donut-hole-label">Total Spent</span>
            <strong className="donut-hole-value">{formatShortINR(totalExpense)}</strong>
            <span className="donut-hole-sub">{data.length} categories</span>
          </div>
        </div>
      </div>

      <div className="donut-legend">
        {segments.map((s) => (
          <div key={s.category} className="donut-legend-item">
            <div className="donut-legend-left">
              <span
                className="donut-legend-swatch"
                style={{ backgroundColor: s.color }}
              />
              <span className="donut-legend-name">{s.category}</span>
            </div>
            <div className="donut-legend-right">
              <span className="donut-legend-amt">{formatINR(s.total)}</span>
              <span className="donut-legend-pct">{s.percentage}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
