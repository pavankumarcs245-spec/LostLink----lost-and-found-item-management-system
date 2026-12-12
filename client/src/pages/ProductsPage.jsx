import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, ShoppingCart, MapPin, BadgeCheck } from 'lucide-react';
import api, { CATEGORIES } from '../api/client';
import { formatINR } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import SmartImage from '../components/SmartImage';
import ProductFormModal from '../components/ProductFormModal';

export default function ProductsPage() {
  const { user } = useAuth();
  const { addToCart } = useCart();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [condition, setCondition] = useState('All');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('newest');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/products', {
        params: {
          search,
          category,
          condition,
          maxPrice: maxPrice || undefined,
          sort,
          status: 'available',
        },
      });
      setProducts(data.products || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [search, category, condition, maxPrice, sort]);

  useEffect(() => {
    const timer = setTimeout(fetchProducts, 200);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  const handleAddToCart = async (productId) => {
    try {
      await addToCart(productId, 1);
      setToast('Added to your cart.');
      setTimeout(() => setToast(''), 2200);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add item to cart.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">LostLink Campus Store</h1>
          <p className="page-subtitle">
            Stationery, textbooks, electronics, bags, and everyday campus essentials in INR (₹).
          </p>
        </div>
        <button type="button" className="btn btn-cta" onClick={() => setShowModal(true)}>
          <Plus size={16} />
          List Product
        </button>
      </div>

      {toast && <div className="alert alert-success">{toast}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="category-pills">
        {['All', ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            className={`category-pill ${category === cat ? 'active' : ''}`}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={16} className="search-input-icon" />
          <input
            className="input"
            placeholder="Search calculators, Classmate notebooks, Wildcraft bags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="select filter-select"
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
        >
          <option value="All">All Conditions</option>
          <option value="New">New</option>
          <option value="Like New">Like New</option>
          <option value="Good">Good</option>
          <option value="Fair">Fair</option>
          <option value="Unclaimed Recovery">Unclaimed Recovery</option>
        </select>

        <input
          type="number"
          min="0"
          className="input"
          style={{ width: 145 }}
          placeholder="Max price (₹)"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
        />

        <select
          className="select filter-select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="newest">Newest Arrivals</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {loading ? (
        <div className="card card-body">Loading products...</div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: '0 0 12px', fontWeight: 600 }}>No matching products found.</p>
          <button type="button" className="btn btn-cta" onClick={() => setShowModal(true)}>
            <Plus size={16} />
            List the First Product
          </button>
        </div>
      ) : (
        <div className={`items-grid ${user?.settings?.compactCards ? 'compact' : ''}`}>
          {products.map((product) => (
            <article key={product._id} className="item-card">
              <Link to={`/products/${product._id}`} className="item-thumb">
                <SmartImage
                  src={product.image}
                  alt={product.title}
                  category={product.category}
                />
              </Link>

              <div className="item-card-body">
                <div className="item-meta-row">
                  <span className="badge badge-neutral">{product.category}</span>
                  <span className="badge badge-available">{product.condition}</span>
                </div>

                <Link to={`/products/${product._id}`}>
                  <h3 className="item-title">{product.title}</h3>
                </Link>
                <p className="item-desc">{product.description}</p>

                <div className="item-details-list">
                  <div className="item-detail-row">
                    <span className="price-tag">{formatINR(product.price)}</span>
                    <span className="delivery-note">
                      {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                    </span>
                  </div>
                  <div className="item-detail-row">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={13} />
                      {product.location}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                      <BadgeCheck size={13} color="var(--accent)" />
                      {product.seller?.name || 'Member'}
                    </span>
                  </div>
                </div>

                <div className="item-actions">
                  <Link to={`/products/${product._id}`} className="btn btn-secondary btn-sm">
                    View Details
                  </Link>
                  <button
                    type="button"
                    className="btn btn-cta btn-sm"
                    disabled={product.stock < 1}
                    onClick={() => handleAddToCart(product._id)}
                  >
                    <ShoppingCart size={14} />
                    Add to Cart
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {showModal && (
        <ProductFormModal onClose={() => setShowModal(false)} onSaved={fetchProducts} />
      )}
    </div>
  );
}
