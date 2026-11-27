import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client.js';
import { CardsSkeleton } from '../components/Skeleton.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  EXPENSE_CATEGORIES,
  formatINR,
  getCurrentMonth,
} from '../utils/format.js';

export default function Budgets() {
  const { showToast } = useToast();
  const [month, setMonth] = useState(getCurrentMonth());
  const [budgets, setBudgets] = useState([]);
  const [overBudgetCategories, setOverBudgetCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form state
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [limit, setLimit] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.get(`/budgets?month=${month}`);
      setBudgets(data.budgets || []);
      setOverBudgetCategories(data.overBudgetCategories || []);
      return data;
    } catch (err) {
      setError(err.message || 'Failed to load budgets');
      return null;
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setError('');
    const numLimit = Number(limit);
    if (!numLimit || numLimit < 1) {
      setError('Budget limit must be at least ₹1.');
      return;
    }
    setSaving(true);
    try {
      await apiClient.post('/budgets', {
        category,
        limit: numLimit,
        month,
      });
      showToast(
        `${category} budget set to ${formatINR(numLimit)} for ${month}.`,
        'success',
        'Budget Saved'
      );
      setLimit('');
      const updated = await fetchBudgets();
      const over = updated?.overBudgetCategories?.find(
        (b) => b.category === category
      );
      if (over) {
        showToast(
          `${over.category} spending (${formatINR(over.spent)}) already exceeds ${formatINR(
            over.limit
          )}.`,
          'warning',
          'Over-Budget Alert',
          5000
        );
      }
    } catch (err) {
      setError(err.message || 'Failed to save budget');
      showToast(err.message || 'Failed to save budget', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiClient.delete(`/budgets/${id}`);
      showToast('Budget removed.', 'info', 'Budget Deleted');
      await fetchBudgets();
    } catch (err) {
      setError(err.message || 'Failed to delete budget');
      showToast(err.message || 'Failed to delete budget', 'error');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Monthly Budgets</h1>
          <p className="page-subtitle">
            Set category limits and monitor real-time spend thresholds
          </p>
        </div>
        <label className="month-picker">
          <span>Month</span>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </label>
      </div>

      {overBudgetCategories.length > 0 && (
        <div className="alert alert-warning">
          <div className="alert-icon">!</div>
          <div className="alert-body">
            <strong>
              Budget Limit Exceeded for {month}
            </strong>
            <span>
              {overBudgetCategories
                .map(
                  (c) =>
                    `${c.category}: spent ${formatINR(c.spent)} vs ${formatINR(
                      c.limit
                    )} limit (+${formatINR(c.excess)} over)`
                )
                .join(' • ')}
            </span>
          </div>
        </div>
      )}

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Set / Update Budget Form */}
      <div className="card">
        <div className="card-header">
          <h3>Set or Update Category Budget ({month})</h3>
        </div>
        <form onSubmit={handleSaveBudget} className="budget-form">
          <label className="field">
            <span>Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Monthly Limit (₹)</span>
            <input
              type="number"
              min="1"
              step="any"
              placeholder="e.g. 10000"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              required
            />
          </label>

          <div className="budget-submit">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        </form>
      </div>

      {/* Budget Cards Grid */}
      {loading ? (
        <CardsSkeleton count={3} />
      ) : budgets.length === 0 ? (
        <div className="card empty-state">
          <p>No budgets configured for {month}. Add one above to track spending.</p>
        </div>
      ) : (
        <div className="budget-grid">
          {budgets.map((b) => {
            const widthPct = Math.min(100, b.percentage);
            return (
              <div
                key={b._id}
                className={`card budget-card ${b.overBudget ? 'over-budget' : ''}`}
              >
                <div className="budget-card-top">
                  <div>
                    <h4>{b.category}</h4>
                    <span className="budget-pct">
                      {b.percentage}% used
                    </span>
                  </div>
                  {b.overBudget ? (
                    <span className="badge badge-danger">Over Budget</span>
                  ) : (
                    <span className="badge badge-income">On Track</span>
                  )}
                </div>

                <div className="budget-amounts">
                  <div>
                    <span className="muted-label">Spent</span>
                    <strong className={b.overBudget ? 'text-expense' : ''}>
                      {formatINR(b.spent)}
                    </strong>
                  </div>
                  <div className="align-right">
                    <span className="muted-label">Limit</span>
                    <strong>{formatINR(b.limit)}</strong>
                  </div>
                </div>

                <div className="progress-track">
                  <div
                    className={`progress-fill ${
                      b.overBudget ? 'over' : b.percentage >= 80 ? 'warn' : 'ok'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                <div className="budget-card-footer">
                  <span
                    className={
                      b.overBudget ? 'text-expense strong-text' : 'muted-label'
                    }
                  >
                    {b.overBudget
                      ? `Exceeded by ${formatINR(Math.abs(b.remaining))}`
                      : `${formatINR(b.remaining)} remaining`}
                  </span>
                  <button
                    type="button"
                    className="btn-link danger"
                    onClick={() => handleDelete(b._id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
