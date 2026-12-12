import { useState, useEffect } from 'react';
import { X, Upload, Trash2 } from 'lucide-react';
import api, { CATEGORIES } from '../api/client';
import SmartImage from './SmartImage';

export default function ReportFormModal({
  defaultType = 'lost',
  initialData = null,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(initialData);
  const existingImage = initialData?.image || '';
  const initialImageUrl =
    existingImage.startsWith('http') || existingImage.startsWith('/images/') ? existingImage : '';

  const [form, setForm] = useState({
    type: initialData?.type || defaultType,
    title: initialData?.title || '',
    category: initialData?.category || CATEGORIES[0],
    location: initialData?.location || '',
    dateOccurred: initialData?.dateOccurred
      ? new Date(initialData.dateOccurred).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    reward: initialData?.reward ?? 0,
    contactPreference: initialData?.contactPreference || 'platform',
    identifyingDetails: initialData?.identifyingDetails || '',
    description: initialData?.description || '',
    imageUrl: initialImageUrl,
  });
  const [file, setFile] = useState(null);
  const [objectUrl, setObjectUrl] = useState('');
  const [preview, setPreview] = useState(existingImage);
  const [removeImage, setRemoveImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    const nextUrl = URL.createObjectURL(selected);
    setObjectUrl(nextUrl);
    setFile(selected);
    setPreview(nextUrl);
    setRemoveImage(false);
  };

  const handleRemoveToggle = (checked) => {
    setRemoveImage(checked);
    if (checked) {
      setFile(null);
      setForm((prev) => ({ ...prev, imageUrl: '' }));
      setPreview('');
    } else {
      setPreview(existingImage);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = new FormData();
      payload.append('type', form.type);
      payload.append('title', form.title);
      payload.append('category', form.category);
      payload.append('location', form.location);
      payload.append('dateOccurred', form.dateOccurred);
      payload.append('reward', form.reward);
      payload.append('contactPreference', form.contactPreference);
      payload.append('identifyingDetails', form.identifyingDetails);
      payload.append('description', form.description);

      if (file) {
        payload.append('image', file);
      } else if (removeImage) {
        payload.append('removeImage', 'true');
      } else if (form.imageUrl.trim()) {
        payload.append('imageUrl', form.imageUrl.trim());
      }

      const { data } = isEdit
        ? await api.put(`/reports/${initialData._id}`, payload)
        : await api.post('/reports', payload);

      onSaved(data.report);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-panel">
        <div className="modal-header">
          <h2>
            {isEdit
              ? 'Edit Item Report'
              : form.type === 'lost'
              ? 'Report a Lost Item'
              : 'Post a Found Item'}
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Report Type</label>
                <select
                  className="select"
                  value={form.type}
                  disabled={isEdit}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="lost">Lost Item</option>
                  <option value="found">Found Item</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  className="select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group full">
                <label className="form-label">Item Title *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g., Wildcraft Laptop Backpack with Notes"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  {form.type === 'lost' ? 'Last Seen Location *' : 'Found Location *'}
                </label>
                <input
                  className="input"
                  required
                  placeholder="e.g., Central Library 2nd Floor"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Date *</label>
                <input
                  type="date"
                  className="input"
                  required
                  value={form.dateOccurred}
                  onChange={(e) => setForm({ ...form, dateOccurred: e.target.value })}
                />
              </div>

              {form.type === 'lost' && (
                <div className="form-group">
                  <label className="form-label">Optional Reward (₹)</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    placeholder="e.g., 500"
                    value={form.reward}
                    onChange={(e) => setForm({ ...form, reward: e.target.value })}
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Contact Preference</label>
                <select
                  className="select"
                  value={form.contactPreference}
                  onChange={(e) => setForm({ ...form, contactPreference: e.target.value })}
                >
                  <option value="platform">In-App Messages &amp; Claims Only</option>
                  <option value="email">Show Email on Report</option>
                  <option value="phone">Show Phone on Report</option>
                </select>
              </div>

              <div className="form-group full">
                <label className="form-label">Description *</label>
                <textarea
                  className="textarea"
                  rows={3}
                  required
                  placeholder="Describe color, brand, size, and surrounding details..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="form-group full">
                <label className="form-label">Identifying Clues / Verification Prompt</label>
                <input
                  className="input"
                  placeholder="e.g., Stickers on lid, keychain color, or initials inside"
                  value={form.identifyingDetails}
                  onChange={(e) => setForm({ ...form, identifyingDetails: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Upload Photo</label>
                <label className="btn btn-secondary w-100">
                  <Upload size={15} />
                  <span className="text-truncate">
                    {file ? file.name : 'Choose Image (Max 5 MB)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">Or Image URL</label>
                <input
                  className="input"
                  placeholder="https://... or /images/products/..."
                  value={form.imageUrl}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm({ ...form, imageUrl: val });
                    setRemoveImage(false);
                    if (!file) setPreview(val || existingImage);
                  }}
                />
              </div>

              {isEdit && existingImage && (
                <div className="form-group full">
                  <label className="d-inline-flex align-items-center gap-2 small text-danger fw-medium">
                    <input
                      type="checkbox"
                      checked={removeImage}
                      onChange={(e) => handleRemoveToggle(e.target.checked)}
                    />
                    <Trash2 size={14} />
                    Remove existing photo on save
                  </label>
                </div>
              )}

              <div className="form-group full">
                <div
                  style={{
                    height: 150,
                    background: '#ffffff',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    padding: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <SmartImage
                    src={preview}
                    alt="Report preview"
                    category={form.category}
                    style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Publish Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
