import { useState, useEffect } from 'react';
import { X, Upload, Trash2 } from 'lucide-react';
import api, { CATEGORIES } from '../api/client';
import SmartImage from './SmartImage';

const CONDITIONS = ['New', 'Like New', 'Good', 'Fair', 'Unclaimed Recovery'];

export default function ProductFormModal({ initialData = null, onClose, onSaved }) {
  const isEdit = Boolean(initialData);
  const existingImage = initialData?.image || '';
  const initialImageUrl =
    existingImage.startsWith('http') || existingImage.startsWith('/images/') ? existingImage : '';

  const [form, setForm] = useState({
    title: initialData?.title || '',
    category: initialData?.category || CATEGORIES[0],
    price: initialData?.price ?? '',
    condition: initialData?.condition || 'Good',
    stock: initialData?.stock ?? 1,
    location: initialData?.location || 'Main Academic Block Desk',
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
      payload.append('title', form.title);
      payload.append('category', form.category);
      payload.append('price', form.price);
      payload.append('condition', form.condition);
      payload.append('stock', form.stock);
      payload.append('location', form.location);
      payload.append('description', form.description);

      if (file) {
        payload.append('image', file);
      } else if (removeImage) {
        payload.append('removeImage', 'true');
      } else if (form.imageUrl.trim()) {
        payload.append('imageUrl', form.imageUrl.trim());
      }

      const { data } = isEdit
        ? await api.put(`/products/${initialData._id}`, payload)
        : await api.post('/products', payload);

      onSaved(data.product);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save product.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-panel">
        <div className="modal-header">
          <h2>{isEdit ? 'Edit Product Listing' : 'List a Community Product'}</h2>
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
              <div className="form-group full">
                <label className="form-label">Product Title *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g., Casio fx-991CW Scientific Calculator"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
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

              <div className="form-group">
                <label className="form-label">Condition</label>
                <select
                  className="select"
                  value={form.condition}
                  onChange={(e) => setForm({ ...form, condition: e.target.value })}
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Price (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="input"
                  required
                  placeholder="e.g., 499"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Stock Quantity *</label>
                <input
                  type="number"
                  min="0"
                  className="input"
                  required
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </div>

              <div className="form-group full">
                <label className="form-label">Campus Pickup Location</label>
                <input
                  className="input"
                  placeholder="e.g., Student Union Desk"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </div>

              <div className="form-group full">
                <label className="form-label">Description *</label>
                <textarea
                  className="textarea"
                  rows={3}
                  required
                  placeholder="Include condition notes, included accessories, or pickup details..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Upload Image</label>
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
                    alt="Product preview"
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
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Publish Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
