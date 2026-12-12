import { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { user, updateUserState } = useAuth();
  const [settings, setSettings] = useState({
    emailNotifications: user?.settings?.emailNotifications ?? true,
    recoveryAlerts: user?.settings?.recoveryAlerts ?? true,
    showPhoneOnReports: user?.settings?.showPhoneOnReports ?? false,
    compactCards: user?.settings?.compactCards ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.settings) {
      setSettings({
        emailNotifications: user.settings.emailNotifications ?? true,
        recoveryAlerts: user.settings.recoveryAlerts ?? true,
        showPhoneOnReports: user.settings.showPhoneOnReports ?? false,
        compactCards: user.settings.compactCards ?? false,
      });
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const { data } = await api.put('/account/settings', settings);
      updateUserState({ settings: data.settings });
      setMessage(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Control notification behavior, privacy defaults, and workspace density.
          </p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={handleSave} className="card">
        <div className="card-header">
          <h2 className="card-title">Platform Preferences</h2>
        </div>
        <div className="card-body">
          <div className="setting-row">
            <div>
              <div className="fw-semibold">Email Notifications</div>
              <div className="small text-secondary">
                Receive email updates when someone submits a claim or orders a listed product.
              </div>
            </div>
            <input
              type="checkbox"
              className="form-check-input"
              checked={settings.emailNotifications}
              onChange={(e) =>
                setSettings({ ...settings, emailNotifications: e.target.checked })
              }
            />
          </div>

          <div className="setting-row">
            <div>
              <div className="fw-semibold">Lost &amp; Found Match Alerts</div>
              <div className="small text-secondary">
                Highlight newly posted found items matching categories you reported lost.
              </div>
            </div>
            <input
              type="checkbox"
              className="form-check-input"
              checked={settings.recoveryAlerts}
              onChange={(e) => setSettings({ ...settings, recoveryAlerts: e.target.checked })}
            />
          </div>

          <div className="setting-row">
            <div>
              <div className="fw-semibold">Show Phone Number on Reports</div>
              <div className="small text-secondary">
                Display your saved phone number on public lost/found reports for faster handoff.
              </div>
            </div>
            <input
              type="checkbox"
              className="form-check-input"
              checked={settings.showPhoneOnReports}
              onChange={(e) =>
                setSettings({ ...settings, showPhoneOnReports: e.target.checked })
              }
            />
          </div>

          <div className="setting-row">
            <div>
              <div className="fw-semibold">Compact Grid Layout</div>
              <div className="small text-secondary">
                Show four cards per row on desktop in Products, Lost Items, and Found Items.
              </div>
            </div>
            <input
              type="checkbox"
              className="form-check-input"
              checked={settings.compactCards}
              onChange={(e) => setSettings({ ...settings, compactCards: e.target.checked })}
            />
          </div>

          <div className="mt-3">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
