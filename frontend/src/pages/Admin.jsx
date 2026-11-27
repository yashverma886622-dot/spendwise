import { useState, useEffect } from 'react';
import { apiClient } from '../api/client.js';
import { formatDate } from '../utils/format.js';

export default function Admin() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient
      .get('/admin/overview')
      .then((data) => setOverview(data))
      .catch((err) => setError(err.message || 'Failed to load admin overview'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Admin Overview</h1>
          <p className="page-subtitle">
            Platform-wide usage metrics and registered accounts
          </p>
        </div>
        <span className="badge badge-admin">Admin Access</span>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading platform telemetry...</div>
      ) : (
        <>
          <section className="kpi-grid kpi-grid-3">
            <div className="kpi-card">
              <span className="kpi-label">Total Users</span>
              <span className="kpi-value">{overview?.totalUsers ?? 0}</span>
              <span className="kpi-meta">Registered accounts</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Total Transactions</span>
              <span className="kpi-value">
                {overview?.totalTransactions ?? 0}
              </span>
              <span className="kpi-meta">Across all users</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Total Budgets</span>
              <span className="kpi-value">{overview?.totalBudgets ?? 0}</span>
              <span className="kpi-meta">Active monthly limits</span>
            </div>
          </section>

          <div className="card table-card">
            <div className="card-header">
              <h3>Registered Users</h3>
              <span className="card-badge">
                {overview?.users?.length || 0} accounts
              </span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th className="align-right">Transactions</th>
                    <th className="align-right">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.users || []).map((u) => (
                    <tr key={u._id}>
                      <td className="strong-cell">{u.name}</td>
                      <td className="muted-cell">{u.email}</td>
                      <td>
                        <span
                          className={`badge ${
                            u.role === 'admin' ? 'badge-admin' : 'badge-income'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="align-right mono-cell">
                        {u.transactionCount ?? 0}
                      </td>
                      <td className="align-right mono-cell">
                        {formatDate(u.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
