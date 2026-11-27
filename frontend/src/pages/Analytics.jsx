import { useState, useEffect, useCallback, useMemo } from 'react';
import { apiClient } from '../api/client.js';
import { CategoryDonutChart, MonthlyBarChart } from '../components/Charts.jsx';
import { DashboardSkeleton } from '../components/Skeleton.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatINR, formatDate, getCurrentMonth } from '../utils/format.js';

const getMonthBounds = (monthStr) => {
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const mm = String(m).padStart(2, '0');
  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
  };
};

const csvEscape = (value) => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export default function Analytics() {
  const { showToast } = useToast();
  const [period, setPeriod] = useState('month'); // 'month' | 'all'
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const dateQuery = useMemo(() => {
    if (period !== 'month') return '';
    const { startDate, endDate } = getMonthBounds(selectedMonth);
    return `startDate=${startDate}&endDate=${endDate}`;
  }, [period, selectedMonth]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sumEndpoint = dateQuery
        ? `/transactions/summary?${dateQuery}`
        : '/transactions/summary';
      const txEndpoint = dateQuery
        ? `/transactions?limit=100&page=1&${dateQuery}`
        : '/transactions?limit=100&page=1';

      const [sumRes, txRes] = await Promise.all([
        apiClient.get(sumEndpoint),
        apiClient.get(txEndpoint),
      ]);
      setSummary(sumRes);
      setTransactions(txRes.transactions || []);
    } catch (err) {
      setError(err.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [dateQuery]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const overall = summary?.overall || {
    totalIncome: 0,
    totalExpense: 0,
    netBalance: 0,
    savingsRate: 0,
  };
  const categories = summary?.categoryBreakdown || [];

  const insights = useMemo(() => {
    const highestCategory = categories[0] || null;

    const expenses = transactions.filter((t) => t.type === 'expense');
    let biggestExpense = null;
    for (const tx of expenses) {
      if (!biggestExpense || tx.amount > biggestExpense.amount) {
        biggestExpense = tx;
      }
    }

    let daysCount = 1;
    if (period === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const now = new Date();
      if (y === now.getFullYear() && m === now.getMonth() + 1) {
        daysCount = Math.max(1, now.getDate());
      } else {
        daysCount = Math.max(1, new Date(y, m, 0).getDate());
      }
    } else if (transactions.length > 0) {
      const timestamps = transactions.map((t) => new Date(t.date).getTime());
      const minTime = Math.min(...timestamps);
      const diffDays = Math.ceil((Date.now() - minTime) / (1000 * 60 * 60 * 24));
      daysCount = Math.max(1, diffDays);
    }

    const avgDailySpend = overall.totalExpense / daysCount;

    const totalFlow = overall.totalIncome + overall.totalExpense;
    const incomeSharePct =
      totalFlow > 0 ? Math.round((overall.totalIncome / totalFlow) * 100) : 0;
    const expenseSharePct = totalFlow > 0 ? 100 - incomeSharePct : 0;
    const ratioLabel =
      overall.totalExpense > 0
        ? `${(overall.totalIncome / overall.totalExpense).toFixed(2)}x`
        : overall.totalIncome > 0
        ? '∞'
        : '0.00x';

    return {
      highestCategory,
      biggestExpense,
      avgDailySpend,
      daysCount,
      incomeSharePct,
      expenseSharePct,
      ratioLabel,
    };
  }, [categories, transactions, period, selectedMonth, overall]);

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      let allRows = [];
      let page = 1;
      let totalPages = 1;

      do {
        const endpoint = dateQuery
          ? `/transactions?limit=100&page=${page}&${dateQuery}`
          : `/transactions?limit=100&page=${page}`;
        const res = await apiClient.get(endpoint);
        allRows = allRows.concat(res.transactions || []);
        totalPages = res.totalPages || 1;
        page += 1;
      } while (page <= totalPages);

      if (allRows.length === 0) {
        showToast('No transactions to export for this period.', 'info');
        return;
      }

      const header = ['Date', 'Type', 'Category', 'Amount (INR)', 'Note'];
      const lines = [
        header.join(','),
        ...allRows.map((tx) =>
          [
            csvEscape(new Date(tx.date).toISOString().slice(0, 10)),
            csvEscape(tx.type),
            csvEscape(tx.category),
            csvEscape(tx.amount),
            csvEscape(tx.note || ''),
          ].join(',')
        ),
      ];

      const blob = new Blob([lines.join('\n')], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const suffix = period === 'month' ? selectedMonth : 'all-time';
      link.href = url;
      link.setAttribute('download', `spendwise-transactions-${suffix}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showToast(
        `Exported ${allRows.length} transactions to CSV.`,
        'success',
        'CSV Downloaded'
      );
    } catch (err) {
      showToast(err.message || 'Failed to export CSV', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Analytics & Insights</h1>
          <p className="page-subtitle">
            Deep-dive spending breakdown, daily averages, and CSV export
          </p>
        </div>

        <div className="analytics-controls">
          <div className="period-toggle" role="group" aria-label="Timeframe filter">
            <button
              type="button"
              className={period === 'month' ? 'active' : ''}
              onClick={() => setPeriod('month')}
            >
              Month
            </button>
            <button
              type="button"
              className={period === 'all' ? 'active' : ''}
              onClick={() => setPeriod('all')}
            >
              All-Time
            </button>
          </div>

          {period === 'month' && (
            <label className="month-picker">
              <span>Month</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              />
            </label>
          )}

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleExportCSV}
            disabled={exporting || loading}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              width="16"
              height="16"
            >
              <path
                d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points="7 10 12 15 17 10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line x1="12" y1="15" x2="12" y2="3" strokeLinecap="round" />
            </svg>
            {exporting ? 'Exporting...' : 'Export Transactions to CSV'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* 4 Spending Insights Cards */}
          <section className="kpi-grid">
            <div className="kpi-card insight-card">
              <span className="kpi-label">Highest Spending Category</span>
              <span className="kpi-value">
                {insights.highestCategory
                  ? insights.highestCategory.category
                  : 'None'}
              </span>
              <span className="kpi-meta">
                {insights.highestCategory
                  ? `${formatINR(insights.highestCategory.total)} (${insights.highestCategory.percentage}% of spend)`
                  : 'No expenses in this period'}
              </span>
            </div>

            <div className="kpi-card insight-card">
              <span className="kpi-label">Average Daily Spend</span>
              <span className="kpi-value text-expense">
                {formatINR(insights.avgDailySpend)}
              </span>
              <span className="kpi-meta">
                Across {insights.daysCount}{' '}
                {insights.daysCount === 1 ? 'day' : 'days'}
              </span>
            </div>

            <div className="kpi-card insight-card">
              <span className="kpi-label">Biggest Single Expense</span>
              <span className="kpi-value">
                {insights.biggestExpense
                  ? formatINR(insights.biggestExpense.amount)
                  : '₹0'}
              </span>
              <span className="kpi-meta">
                {insights.biggestExpense
                  ? `${insights.biggestExpense.category} • ${formatDate(
                      insights.biggestExpense.date
                    )}`
                  : 'No expenses recorded'}
              </span>
            </div>

            <div className="kpi-card insight-card">
              <div className="ratio-header">
                <span className="kpi-label">Income-to-Expense Ratio</span>
                <span className="ratio-pill">{insights.ratioLabel}</span>
              </div>
              <div className="ratio-bar-track" aria-label="Income to expense ratio">
                <div
                  className="ratio-bar-income"
                  style={{ width: `${insights.incomeSharePct}%` }}
                  title={`Income: ${formatINR(overall.totalIncome)}`}
                />
                <div
                  className="ratio-bar-expense"
                  style={{ width: `${insights.expenseSharePct}%` }}
                  title={`Expense: ${formatINR(overall.totalExpense)}`}
                />
              </div>
              <div className="ratio-legend">
                <span className="text-income">
                  In: {formatINR(overall.totalIncome)}
                </span>
                <span className="text-expense">
                  Out: {formatINR(overall.totalExpense)}
                </span>
              </div>
            </div>
          </section>

          {/* Donut + Cashflow Charts */}
          <section className="grid-2">
            <div className="card">
              <div className="card-header">
                <h3>Expense Distribution</h3>
                <span className="card-badge">
                  {period === 'month' ? selectedMonth : 'All-Time'}
                </span>
              </div>
              <CategoryDonutChart
                data={categories}
                totalExpense={overall.totalExpense}
              />
            </div>

            <div className="card">
              <div className="card-header">
                <h3>Cashflow Trend</h3>
                <span className="card-badge">
                  Savings {overall.savingsRate}%
                </span>
              </div>
              <MonthlyBarChart data={summary?.monthly || []} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
