import { useState, useEffect, useCallback } from 'react';
import { CreditCard, ShieldCheck, Trash2, Star, KeyRound, UserCheck } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function AccountPage() {
  const { user, updateUserState } = useAuth();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    campusLocation: user?.campusLocation || '',
    department: user?.department || '',
    bio: user?.bio || '',
  });
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [pmForm, setPmForm] = useState({
    label: '',
    brand: 'UPI',
    cardHolderName: user?.name || '',
    cardNumber: '',
    upiId: '',
    expiryMonth: '',
    expiryYear: String(new Date().getFullYear() + 2),
    isDefault: true,
  });
  const [pmMsg, setPmMsg] = useState('');
  const [pmErr, setPmErr] = useState('');
  const [savingPm, setSavingPm] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        campusLocation: user.campusLocation || '',
        department: user.department || '',
        bio: user.bio || '',
      });
      setPmForm((prev) => ({
        ...prev,
        cardHolderName: prev.cardHolderName || user.name || '',
      }));
    }
  }, [user]);

  const loadPaymentMethods = useCallback(async () => {
    try {
      const { data } = await api.get('/account/payment-methods');
      setPaymentMethods(data.paymentMethods || []);
    } catch {
      // Ignore initial error
    }
  }, []);

  useEffect(() => {
    loadPaymentMethods();
  }, [loadPaymentMethods]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);
    try {
      const { data } = await api.put('/account/profile', profile);
      updateUserState(data.user);
      setProfileMsg(data.message);
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setPassMsg('');
    setPassErr('');

    if (passwords.newPassword !== passwords.confirmPassword) {
      setPassErr('New passwords do not match.');
      return;
    }

    setSavingPass(true);
    try {
      const { data } = await api.put('/account/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPassMsg(data.message);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPassErr(err.response?.data?.message || 'Could not update password.');
    } finally {
      setSavingPass(false);
    }
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    setPmMsg('');
    setPmErr('');
    setSavingPm(true);

    try {
      const { data } = await api.post('/account/payment-methods', pmForm);
      setPaymentMethods(data.paymentMethods);
      updateUserState({ paymentMethods: data.paymentMethods });
      setPmMsg(data.message);
      setPmForm({
        ...pmForm,
        label: '',
        cardNumber: '',
        upiId: '',
        expiryMonth: '',
      });
    } catch (err) {
      setPmErr(err.response?.data?.message || 'Could not save payment method.');
    } finally {
      setSavingPm(false);
    }
  };

  const handleSetDefault = async (methodId) => {
    try {
      const { data } = await api.put(`/account/payment-methods/${methodId}/default`);
      setPaymentMethods(data.paymentMethods);
      updateUserState({ paymentMethods: data.paymentMethods });
    } catch (err) {
      setPmErr(err.response?.data?.message || 'Could not update default method.');
    }
  };

  const handleDeletePm = async (methodId) => {
    try {
      const { data } = await api.delete(`/account/payment-methods/${methodId}`);
      setPaymentMethods(data.paymentMethods);
      updateUserState({ paymentMethods: data.paymentMethods });
    } catch (err) {
      setPmErr(err.response?.data?.message || 'Could not remove payment method.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile &amp; Account Management</h1>
          <p className="page-subtitle">
            Update your personal details, department, bio, security password, and saved payment methods.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className="badge badge-found text-capitalize">{user?.role || 'member'}</span>
          <span className="badge badge-available">
            {user?.isActive === false ? 'Suspended' : 'Active'}
          </span>
        </div>
      </div>

      <div className="two-col-layout mb-4">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title d-flex align-items-center gap-2">
              <UserCheck size={17} className="text-primary" />
              Profile Information
            </h2>
          </div>
          <div className="card-body">
            {profileMsg && <div className="alert alert-success">{profileMsg}</div>}
            {profileErr && <div className="alert alert-danger">{profileErr}</div>}

            <form onSubmit={handleProfileSave} className="form-grid">
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  className="input"
                  required
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="input"
                  required
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input
                  className="input"
                  placeholder="+91 98765 43210"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Campus / Location</label>
                <input
                  className="input"
                  placeholder="Main Campus"
                  value={profile.campusLocation}
                  onChange={(e) => setProfile({ ...profile, campusLocation: e.target.value })}
                />
              </div>

              <div className="form-group full">
                <label className="form-label">Department / Affiliation</label>
                <input
                  className="input"
                  placeholder="e.g., Computer Science & Engineering"
                  value={profile.department}
                  onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                />
              </div>

              <div className="form-group full">
                <label className="form-label">Short Bio / Recovery Availability</label>
                <textarea
                  className="textarea"
                  rows={2}
                  maxLength={300}
                  placeholder="e.g., Available around Academic Block B between 10 AM and 5 PM"
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                />
              </div>

              <div className="form-group full">
                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title d-flex align-items-center gap-2">
              <KeyRound size={17} className="text-primary" />
              Change Password
            </h2>
          </div>
          <div className="card-body">
            {passMsg && <div className="alert alert-success">{passMsg}</div>}
            {passErr && <div className="alert alert-danger">{passErr}</div>}

            <form
              onSubmit={handlePasswordSave}
              className="form-grid"
              style={{ gridTemplateColumns: '1fr' }}
            >
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input
                  type="password"
                  className="input"
                  required
                  value={passwords.currentPassword}
                  onChange={(e) =>
                    setPasswords({ ...passwords, currentPassword: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">New Password</label>
                <input
                  type="password"
                  className="input"
                  required
                  minLength={6}
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <input
                  type="password"
                  className="input"
                  required
                  minLength={6}
                  value={passwords.confirmPassword}
                  onChange={(e) =>
                    setPasswords({ ...passwords, confirmPassword: e.target.value })
                  }
                />
              </div>

              <button type="submit" className="btn btn-secondary" disabled={savingPass}>
                {savingPass ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-header flex-wrap">
          <h2 className="card-title d-flex align-items-center gap-2">
            <CreditCard size={17} className="text-primary" />
            Saved Payment Methods
          </h2>
          <span className="small text-primary d-flex align-items-center gap-1">
            <ShieldCheck size={15} />
            Only masked last-4 &amp; SHA-256 token stored
          </span>
        </div>

        <div className="card-body">
          {pmMsg && <div className="alert alert-success">{pmMsg}</div>}
          {pmErr && <div className="alert alert-danger">{pmErr}</div>}

          <div className="two-col-layout">
            <div>
              <h3 className="h6 fw-bold mb-3">
                Your Saved Methods ({paymentMethods.length})
              </h3>
              {paymentMethods.length === 0 ? (
                <div className="empty-state py-4">
                  No saved payment methods yet. Add a card or UPI handle on the right.
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {paymentMethods.map((pm) => (
                    <div
                      key={pm._id}
                      className="p-3 border rounded d-flex justify-content-between align-items-center gap-2 flex-wrap"
                    >
                      <div>
                        <div className="d-flex align-items-center gap-2">
                          <strong>{pm.label}</strong>
                          <span className="badge badge-neutral">{pm.brand}</span>
                          {pm.isDefault && <span className="badge badge-available">Default</span>}
                        </div>
                        <div className="small text-secondary mt-1">
                          {pm.brand === 'UPI'
                            ? `UPI: ${pm.last4}`
                            : `Card ending in •••• ${pm.last4} · Exp ${pm.expiryMonth}/${pm.expiryYear}`}
                          {' · '}
                          {pm.cardHolderName}
                        </div>
                      </div>

                      <div className="d-flex gap-2">
                        {!pm.isDefault && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleSetDefault(pm._id)}
                          >
                            <Star size={13} />
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeletePm(pm._id)}
                          aria-label="Delete payment method"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handleAddPayment}
              className="p-3 border rounded"
              style={{ background: 'var(--bg-hover)' }}
            >
              <h3 className="h6 fw-bold mb-3">Add Payment Method</h3>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Method Label *</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g., GPay UPI / RuPay Debit"
                    value={pmForm.label}
                    onChange={(e) => setPmForm({ ...pmForm, label: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Type / Brand</label>
                  <select
                    className="select"
                    value={pmForm.brand}
                    onChange={(e) => setPmForm({ ...pmForm, brand: e.target.value })}
                  >
                    <option value="UPI">UPI</option>
                    <option value="RuPay">RuPay</option>
                    <option value="Visa">Visa</option>
                    <option value="Mastercard">Mastercard</option>
                    <option value="Amex">Amex</option>
                  </select>
                </div>

                <div className="form-group full">
                  <label className="form-label">Account / Cardholder Name *</label>
                  <input
                    className="input"
                    required
                    value={pmForm.cardHolderName}
                    onChange={(e) => setPmForm({ ...pmForm, cardHolderName: e.target.value })}
                  />
                </div>

                {pmForm.brand === 'UPI' ? (
                  <div className="form-group full">
                    <label className="form-label">UPI ID *</label>
                    <input
                      className="input"
                      required
                      placeholder="aarav@okicici"
                      value={pmForm.upiId}
                      onChange={(e) => setPmForm({ ...pmForm, upiId: e.target.value })}
                    />
                  </div>
                ) : (
                  <>
                    <div className="form-group full">
                      <label className="form-label">Card Number *</label>
                      <input
                        className="input"
                        required
                        maxLength={19}
                        placeholder="4111 1111 1111 4242"
                        value={pmForm.cardNumber}
                        onChange={(e) => setPmForm({ ...pmForm, cardNumber: e.target.value })}
                      />
                      <span className="form-hint">
                        Full card digits are never persisted—only the last 4 digits are saved.
                      </span>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Exp Month (MM) *</label>
                      <input
                        className="input"
                        required
                        maxLength={2}
                        placeholder="08"
                        value={pmForm.expiryMonth}
                        onChange={(e) => setPmForm({ ...pmForm, expiryMonth: e.target.value })}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Exp Year (YYYY) *</label>
                      <input
                        className="input"
                        required
                        maxLength={4}
                        placeholder="2029"
                        value={pmForm.expiryYear}
                        onChange={(e) => setPmForm({ ...pmForm, expiryYear: e.target.value })}
                      />
                    </div>
                  </>
                )}

                <div className="form-group full">
                  <label className="d-flex align-items-center gap-2 small">
                    <input
                      type="checkbox"
                      checked={pmForm.isDefault}
                      onChange={(e) => setPmForm({ ...pmForm, isDefault: e.target.checked })}
                    />
                    Set as default payment method
                  </label>
                </div>

                <div className="form-group full">
                  <button type="submit" className="btn btn-primary" disabled={savingPm}>
                    {savingPm ? 'Saving...' : 'Save Payment Method'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
