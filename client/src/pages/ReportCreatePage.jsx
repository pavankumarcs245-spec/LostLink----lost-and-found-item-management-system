import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Upload, SearchX, PackageCheck, CheckCircle2 } from 'lucide-react';
import api, { CATEGORIES } from '../api/client';
import SmartImage from '../components/SmartImage';

export default function ReportCreatePage({ defaultType = 'lost' }) {
  const navigate = useNavigate();
  const isLost = defaultType === 'lost';

  const [form, setForm] = useState({
    type: defaultType,
    title: '',
    category: CATEGORIES[0],
    location: '',
    dateOccurred: new Date().toISOString().slice(0, 10),
    reward: 0,
    contactPreference: 'platform',
    identifyingDetails: '',
    description: '',
    imageUrl: '',
  });
  const [file, setFile] = useState(null);
  const [objectUrl, setObjectUrl] = useState('');
  const [preview, setPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm((prev) => ({ ...prev, type: defaultType }));
  }, [defaultType]);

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
      payload.append('reward', form.reward || 0);
      payload.append('contactPreference', form.contactPreference);
      payload.append('identifyingDetails', form.identifyingDetails);
      payload.append('description', form.description);
      if (file) {
        payload.append('image', file);
      } else if (form.imageUrl.trim()) {
        payload.append('imageUrl', form.imageUrl.trim());
      }

      const { data } = await api.post('/reports', payload);
      navigate(`/reports/${data.report._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title d-flex align-items-center gap-2">
            {isLost ? (
              <SearchX size={22} className="text-danger" />
            ) : (
              <PackageCheck size={22} className="text-primary" />
            )}
            {isLost ? 'Report a Lost Item' : 'Post a Found Item'}
          </h1>
          <p className="page-subtitle">
            {isLost
              ? 'Provide details, last-seen location, and a photo so finders can return your belonging.'
              : 'Upload a photo and location clues so the rightful owner can verify and recover it.'}
          </p>
        </div>

        <Link to={isLost ? '/lost-items' : '/found-items'} className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} />
          Back to {isLost ? 'Lost Items' : 'Found Items'}
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="two-col-layout">
        <form onSubmit={handleSubmit} className="card">
          <div className="card-header">
            <h2 className="card-title">Item Information</h2>
            <span className={`badge badge-${form.type}`}>
              {form.type === 'lost' ? 'Lost Report' : 'Found Report'}
            </span>
          </div>

          <div className="card-body">
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Report Type</label>
                <select
                  className="select"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="lost">Lost Item</option>
                  <option value="found">Found Item</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Category *</label>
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
                <label className="form-label">Item Name / Title *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g., Blue Sony WH-1000XM4 Headphones in Case"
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
                <label className="form-label">Date Occurred *</label>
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
                <label className="form-label">Detailed Description *</label>
                <textarea
                  className="textarea"
                  rows={4}
                  required
                  placeholder="Describe color, brand, size, distinguishing marks, and circumstances..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="form-group full">
                <label className="form-label">Identifying Clues / Verification Prompt</label>
                <input
                  className="input"
                  placeholder="e.g., Sticker inside lid, initials on tag, or lock screen wallpaper"
                  value={form.identifyingDetails}
                  onChange={(e) => setForm({ ...form, identifyingDetails: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Upload Item Photo</label>
                <label className="btn btn-secondary w-100">
                  <Upload size={15} />
                  <span className="text-truncate">
                    {file ? file.name : 'Choose Image (JPG/PNG/WebP)'}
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
                    setForm({ ...form, imageUrl: e.target.value });
                    if (!file) setPreview(e.target.value);
                  }}
                />
              </div>

              <div className="form-group full pt-2">
                <button type="submit" className="btn btn-primary py-2" disabled={submitting}>
                  <CheckCircle2 size={16} />
                  {submitting
                    ? 'Publishing Report...'
                    : form.type === 'lost'
                    ? 'Publish Lost Item Report'
                    : 'Publish Found Item Report'}
                </button>
              </div>
            </div>
          </div>
        </form>

        <aside className="card">
          <div className="card-header">
            <h2 className="card-title">Live Photo Preview</h2>
          </div>
          <div className="card-body">
            <div
              className="mb-3"
              style={{
                height: 240,
                background: '#ffffff',
                borderRadius: 10,
                border: '1px solid var(--border)',
                padding: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SmartImage
                src={preview}
                alt={form.title || 'Item preview'}
                category={form.category}
                style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
              />
            </div>

            <div className="p-3 rounded bg-light border small text-secondary d-flex flex-column gap-2">
              <div className="fw-semibold text-dark">Tips for Faster Recovery</div>
              <ul className="mb-0 ps-3 d-flex flex-column gap-1">
                <li>Upload a clear photo (JPEG, PNG, WebP, or GIF up to 5 MB).</li>
                <li>Include exact building, floor, or room in the location field.</li>
                <li>Keep sensitive serial numbers for private claim verification.</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
