import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../api/client.js';
import { MonthlyBarChart, CategoryBarChart } from '../components/Charts.jsx';
import { DashboardSkeleton } from '../components/Skeleton.jsx';
import TransactionModal from '../components/TransactionModal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatINR, formatDate, getCurrentMonth } from '../utils/format.js';

export default function Dashboard() {
  const { showToast } = useToast();
  const [summary, setSummary] = useState(null);
  const [recentTx, setRecentTx] = useState([]);
  const [budgetInfo, setBudgetInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const month = getCurrentMonth();
      const [sumRes, txRes, budgetRes] = await Promise.all([
        apiClient.get('/transactions/summary'),
        apiClient.get('/transactions?limit=5&page=1'),
        apiClient.get(`/budgets?month=${month}`),
      ]);
      setSummary(sumRes);
      setRecentTx(txRes.transactions || []);
      setBudgetInfo(budgetRes);
      return budgetRes;
    } catch (err) {
      setError(err.message || 'Failed to load dashboard');
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleAddTransaction = async (payload) => {
    await apiClient.post('/transactions', payload);
    showToast(
      `${payload.type === 'income' ? 'Income' : 'Expense'} of ${formatINR(
        payload.amount
      )} recorded in ${payload.category}.`,
      'success',
      'Transaction Added'
    );
    const updatedBudgetInfo = await loadDashboard(true);
    if (payload.type === 'expense' && updatedBudgetInfo?.overBudgetCategories?.length) {
      const match = updatedBudgetInfo.overBudgetCategories.find(
        (b) => b.category === payload.category
      );
      if (match) {
        showToast(
          `${match.category} exceeded its monthly limit by ${formatINR(match.excess)}.`,
          'warning',
          'Over-Budget Alert',
          5000
        );
      }
    }
  };

  const overall = summary?.overall || {
    netBalance: 0,
    totalIncome: 0,
    totalExpense: 0,
    savingsRate: 0,
  };

  const overBudgets = budgetInfo?.overBudgetCategories || [];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="page-subtitle">
            Financial overview across cashflow, categories, and monthly budgets
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setModalOpen(true)}
        >
          + Add Transaction
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {overBudgets.length > 0 && (
        <div className="alert alert-warning">
          <div className="alert-icon">!</div>
          <div className="alert-body">
            <strong>
              Over-budget alert ({overBudgets.length}{' '}
              {overBudgets.length === 1 ? 'category' : 'categories'})
            </strong>
            <span>
              You exceeded your {budgetInfo?.month} limit in{' '}
              {overBudgets
                .map((b) => `${b.category} (+${formatINR(b.excess)})`)
                .join(', ')}
              .
            </span>
          </div>
          <Link to="/budgets" className="alert-link">
            Review Budgets →
          </Link>
        </div>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* 4 KPI Cards */}
          <section className="kpi-grid">
            <div className="kpi-card kpi-card-primary">
              <span className="kpi-label">Net Balance</span>
              <span
                className={`kpi-value ${
                  overall.netBalance >= 0 ? '' : 'text-expense'
                }`}
              >
                {formatINR(overall.netBalance)}
              </span>
              <span className="kpi-meta">All-time net position</span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Total Income</span>
              <span className="kpi-value text-income">
                {formatINR(overall.totalIncome)}
              </span>
              <span className="kpi-meta">Cumulative inflows</span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Total Expenses</span>
              <span className="kpi-value text-expense">
                {formatINR(overall.totalExpense)}
              </span>
              <span className="kpi-meta">Cumulative outflows</span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Savings Rate</span>
              <span className="kpi-value">{overall.savingsRate}%</span>
              <span className="kpi-meta">
                {overall.savingsRate >= 20
                  ? 'Healthy savings ratio'
                  : 'Target 20%+ savings'}
              </span>
            </div>
          </section>

          {/* Plain CSS Charts */}
          <section className="grid-2">
            <div className="card">
              <div className="card-header">
                <h3>Monthly Income vs Expense</h3>
                <span className="card-badge">Hover bars for ₹</span>
              </div>
              <MonthlyBarChart data={summary?.monthly || []} />
            </div>

            <div className="card">
              <div className="card-header">
                <h3>Category-wise Expenses</h3>
                <span className="card-badge">
                  {(summary?.categoryBreakdown || []).length} categories
                </span>
              </div>
              <CategoryBarChart data={summary?.categoryBreakdown || []} />
            </div>
          </section>

          {/* Recent Transactions & Budget Health */}
          <section className="grid-2">
            <div className="card">
              <div className="card-header">
                <h3>Recent Transactions</h3>
                <Link to="/transactions" className="text-link">
                  View all →
                </Link>
              </div>
              {recentTx.length === 0 ? (
                <div className="empty-inline">No transactions yet.</div>
              ) : (
                <div className="recent-list">
                  {recentTx.map((tx) => (
                    <div key={tx._id} className="recent-item">
                      <div className="recent-left">
                        <span className={`dot-indicator ${tx.type}`} />
                        <div>
                          <div className="recent-cat">{tx.category}</div>
                          <div className="recent-note">
                            {tx.note || formatDate(tx.date)}
                          </div>
                        </div>
                      </div>
                      <div className="recent-right">
                        <div
                          className={`recent-amt ${
                            tx.type === 'income'
                              ? 'text-income'
                              : 'text-expense'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatINR(tx.amount)}
                        </div>
                        <div className="recent-date">{formatDate(tx.date)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3>Budget Health ({budgetInfo?.month})</h3>
                <Link to="/budgets" className="text-link">
                  Manage →
                </Link>
              </div>
              {!budgetInfo?.budgets?.length ? (
                <div className="empty-inline">
                  No budgets set for this month.{' '}
                  <Link to="/budgets" className="text-link">
                    Create one
                  </Link>
                </div>
              ) : (
                <div className="budget-health-list">
                  {budgetInfo.budgets.map((b) => {
                    const barWidth = Math.min(100, b.percentage);
                    return (
                      <div key={b._id} className="health-item">
                        <div className="health-top">
                          <span className="health-cat">
                            {b.category}
                            {b.overBudget && (
                              <span className="badge badge-danger">Over</span>
                            )}
                          </span>
                          <span className="health-nums">
                            {formatINR(b.spent)} / {formatINR(b.limit)}
                          </span>
                        </div>
                        <div className="progress-track">
                          <div
                            className={`progress-fill ${
                              b.overBudget
                                ? 'over'
                                : b.percentage >= 80
                                ? 'warn'
                                : 'ok'
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleAddTransaction}
      />
    </div>
  );
}
