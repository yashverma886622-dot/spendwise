import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client.js';
import TransactionModal from '../components/TransactionModal.jsx';
import { TableSkeleton } from '../components/Skeleton.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ALL_CATEGORIES, formatINR, formatDate } from '../utils/format.js';

export default function Transactions() {
  const { showToast } = useToast();
  const [transactions, setTransactions] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('all');
  const [type, setType] = useState('all');

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (category !== 'all') params.set('category', category);
      if (type !== 'all') params.set('type', type);

      const data = await apiClient.get(`/transactions?${params.toString()}`);
      setTransactions(data.transactions || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, startDate, endDate, category, type]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleSave = async (payload) => {
    if (editingTx) {
      await apiClient.put(`/transactions/${editingTx._id}`, payload);
      showToast('Transaction updated successfully.', 'success', 'Updated');
    } else {
      await apiClient.post('/transactions', payload);
      showToast(
        `${payload.type === 'income' ? 'Income' : 'Expense'} of ${formatINR(
          payload.amount
        )} added.`,
        'success',
        'Transaction Added'
      );
    }
    setEditingTx(null);
    await fetchTransactions();
  };

  const handleDelete = async (id) => {
    try {
      await apiClient.delete(`/transactions/${id}`);
      showToast('Transaction removed.', 'info', 'Transaction Deleted');
      await fetchTransactions();
    } catch (err) {
      setError(err.message || 'Failed to delete transaction');
      showToast(err.message || 'Failed to delete transaction', 'error');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStartDate('');
    setEndDate('');
    setCategory('all');
    setType('all');
    setPage(1);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Transactions</h1>
          <p className="page-subtitle">
            {total} {total === 1 ? 'record' : 'records'} found
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
        >
          + Add Transaction
        </button>
      </div>

      {/* Filters */}
      <div className="card filter-card">
        <div className="filter-grid filter-grid-search">
          <label className="field filter-search-field">
            <span>Search</span>
            <input
              type="search"
              placeholder="Search note or category..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>

          <label className="field">
            <span>From Date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
            />
          </label>

          <label className="field">
            <span>To Date</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
            />
          </label>

          <label className="field">
            <span>Category</span>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Categories</option>
              {ALL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Type</span>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>

          <div className="filter-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={clearFilters}
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card table-card">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : transactions.length === 0 ? (
          <div className="empty-state">
            <p>No transactions match your current filters.</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Note</th>
                  <th>Type</th>
                  <th className="align-right">Amount</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx._id}>
                    <td className="mono-cell">{formatDate(tx.date)}</td>
                    <td className="strong-cell">{tx.category}</td>
                    <td className="muted-cell">{tx.note || '—'}</td>
                    <td>
                      <span className={`badge badge-${tx.type}`}>
                        {tx.type}
                      </span>
                    </td>
                    <td
                      className={`align-right mono-cell strong-cell ${
                        tx.type === 'income' ? 'text-income' : 'text-expense'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </td>
                    <td className="align-right actions-cell">
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => {
                          setEditingTx(tx);
                          setModalOpen(true);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-link danger"
                        onClick={() => handleDelete(tx._id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="pagination">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span className="page-indicator">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        )}
      </div>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSave}
        initialData={editingTx}
      />
    </div>
  );
}
