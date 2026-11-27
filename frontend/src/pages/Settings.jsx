import { useState, useEffect } from 'react';
import { apiClient } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Settings() {
  const { user, updateProfile } = useAuth();
  const { theme, setTheme, isDark } = useTheme();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Display name cannot be empty.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile(trimmed);
      showToast('Your display name has been updated.', 'success', 'Profile Updated');
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await apiClient.post('/transactions/seed-me', {});
      showToast(
        `Added ${res.transactionsAdded || 10} sample transactions and ${
          res.budgetsUpserted || 3
        } budgets!`,
        'success',
        'Sample Data Loaded'
      );
    } catch (err) {
      showToast(err.message || 'Failed to load sample data', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Profile & Settings</h1>
          <p className="page-subtitle">
            Manage your account profile, appearance preferences, and demo data
          </p>
        </div>
      </div>

      <div className="settings-grid">
        {/* Profile Card */}
        <section className="card settings-card">
          <div className="card-header">
            <h3>Account Profile</h3>
            <span className={`role-pill ${user?.role === 'admin' ? 'admin' : ''}`}>
              {user?.role}
            </span>
          </div>

          <form onSubmit={handleProfileSubmit} className="settings-form">
            <label className="field">
              <span>Display Name</span>
              <input
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                required
              />
            </label>

            <label className="field">
              <span>Email Address</span>
              <input type="email" value={user?.email || ''} disabled />
            </label>

            <div className="settings-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingProfile}
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </section>

        {/* Appearance Card */}
        <section className="card settings-card">
          <div className="card-header">
            <h3>Appearance</h3>
            <span className="card-badge">
              {isDark ? 'Dark Mode' : 'Light Mode'}
            </span>
          </div>
          <p className="settings-desc">
            Choose between Light and Dark mode. Your preference is saved
            automatically in your browser.
          </p>

          <div className="theme-options">
            <button
              type="button"
              className={`theme-option-card ${theme === 'light' ? 'active' : ''}`}
              onClick={() => {
                setTheme('light');
                showToast('Switched to Light Mode', 'info');
              }}
            >
              <div className="theme-preview light" />
              <div className="theme-option-label">
                <strong>Light Mode</strong>
                <span>Crisp daylight surface</span>
              </div>
            </button>

            <button
              type="button"
              className={`theme-option-card ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => {
                setTheme('dark');
                showToast('Switched to Dark Mode', 'info');
              }}
            >
              <div className="theme-preview dark" />
              <div className="theme-option-label">
                <strong>Dark Mode</strong>
                <span>Easy on the eyes</span>
              </div>
            </button>
          </div>
        </section>

        {/* Quick Demo Data Card */}
        <section className="card settings-card settings-span-2">
          <div className="settings-demo-row">
            <div>
              <h3>Quick Sample Demo Data</h3>
              <p className="settings-desc">
                Populate your account with 10 realistic income & expense
                transactions and 3 monthly budgets so you can explore charts,
                analytics, and budget alerts right away.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSeedDemo}
              disabled={seeding}
            >
              {seeding ? 'Loading Data...' : 'Load Sample Demo Data'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
