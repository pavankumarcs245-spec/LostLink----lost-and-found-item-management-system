import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingCart,
  MapPin,
  Pencil,
  Trash2,
  ShieldCheck,
  BadgeCheck,
  Truck,
} from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import SmartImage from '../components/SmartImage';
import ProductFormModal from '../components/ProductFormModal';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [showEdit, setShowEdit] = useState(false);

  const fetchProduct = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/products/${id}`);
      setProduct(data.product);
    } catch (err) {
      setError(err.response?.data?.message || 'Product not found.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  const handleAddToCart = async () => {
    try {
      await addToCart(product._id, quantity);
      setToast('Added to cart.');
      setTimeout(() => setToast(''), 2500);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add to cart.');
    }
  };

  const handleBuyNow = async () => {
    try {
      await addToCart(product._id, quantity);
      navigate('/cart');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not proceed to cart.');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this product listing permanently?')) return;
    try {
      await api.delete(`/products/${product._id}`);
      navigate('/products');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete product.');
    }
  };

  if (loading) return <div className="card card-body">Loading product details...</div>;
  if (!product) {
    return (
      <div className="card card-body">
        <p>{error || 'Product not found.'}</p>
        <Link to="/products" className="btn btn-secondary">
          Back to Products
        </Link>
      </div>
    );
  }

  const isOwner = user?._id === product.seller?._id;

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Link to="/products" className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} />
          Back to Products
        </Link>
      </div>

      {toast && <div className="alert alert-success">{toast}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="detail-grid">
        <div className="detail-image-box">
          <SmartImage
            src={product.image}
            alt={product.title}
            category={product.category}
          />
        </div>

        <div className="card card-body">
          <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <span className="badge badge-neutral">{product.category}</span>
            <span className="badge badge-available">{product.condition}</span>
            <span className="badge badge-neutral">{product.status}</span>
          </div>

          <h1 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 700 }}>{product.title}</h1>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
            <span style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)' }}>
              {formatINR(product.price)}
            </span>
            <span className="delivery-note">Inclusive of campus handling</span>
          </div>

          <p style={{ color: 'var(--text-secondary)', marginBottom: 18, whiteSpace: 'pre-line' }}>
            {product.description}
          </p>

          <div
            style={{
              padding: '13px 15px',
              background: 'var(--bg-subtle)',
              borderRadius: 6,
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              marginBottom: 18,
              fontSize: 13,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <MapPin size={15} color="var(--accent)" />
              <span>
                <strong>Pickup Point:</strong> {product.location}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <BadgeCheck size={15} color="var(--accent)" />
              <span>
                <strong>Seller:</strong> {product.seller?.name} ({product.seller?.campusLocation})
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Truck size={15} color="var(--success)" />
              <span>
                <strong>Availability:</strong>{' '}
                {product.stock > 0
                  ? `${product.stock} unit(s) ready for same-day campus pickup`
                  : 'Currently out of stock'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={15} color="var(--accent)" />
              <span>Pay securely with saved UPI, RuPay, or Debit/Credit Card</span>
            </div>
          </div>

          {product.stock > 0 && product.status === 'available' ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
              <input
                type="number"
                min={1}
                max={product.stock}
                className="input"
                style={{ width: 80 }}
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.min(product.stock, Math.max(1, Number(e.target.value) || 1)))
                }
              />
              <button
                type="button"
                className="btn btn-cta"
                style={{ flex: 1 }}
                onClick={handleAddToCart}
              >
                <ShoppingCart size={16} />
                Add to Cart
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={handleBuyNow}
              >
                Buy Now &middot; {formatINR(product.price * quantity)}
              </button>
            </div>
          ) : (
            <div className="alert alert-info">This product is currently out of stock.</div>
          )}

          {isOwner && (
            <div
              style={{
                display: 'flex',
                gap: 10,
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
              }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setShowEdit(true)}
              >
                <Pencil size={15} />
                Edit Listing
              </button>
              <button type="button" className="btn btn-danger" onClick={handleDelete}>
                <Trash2 size={15} />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {showEdit && (
        <ProductFormModal
          initialData={product}
          onClose={() => setShowEdit(false)}
          onSaved={fetchProduct}
        />
      )}
    </div>
  );
}
