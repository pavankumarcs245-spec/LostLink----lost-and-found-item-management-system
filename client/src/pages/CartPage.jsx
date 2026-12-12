import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Plus, Minus, CreditCard, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/formatters';
import { useCart } from '../context/CartContext';
import SmartImage from '../components/SmartImage';

export default function CartPage() {
  const { cart, cartLoading, updateQuantity, removeItem, clearCart, fetchCart } = useCart();
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState('');
  const [pickupLocation, setPickupLocation] = useState('LostLink Campus Desk - Main Hall');
  const [notes, setNotes] = useState('');
  const [orders, setOrders] = useState([]);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadCheckoutData = useCallback(async () => {
    try {
      const [pmRes, ordersRes] = await Promise.all([
        api.get('/account/payment-methods'),
        api.get('/orders'),
      ]);
      const methods = pmRes.data.paymentMethods || [];
      setPaymentMethods(methods);
      const def = methods.find((m) => m.isDefault) || methods[0];
      if (def) setSelectedPaymentId(def._id);
      setOrders(ordersRes.data.orders || []);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    loadCheckoutData();
  }, [loadCheckoutData]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setCheckingOut(true);

    try {
      const { data } = await api.post('/cart/checkout', {
        paymentMethodId: selectedPaymentId,
        pickupLocation,
        notes,
      });
      setSuccess(`Order #${data.order._id.slice(-6).toUpperCase()} confirmed!`);
      setNotes('');
      await fetchCart();
      await loadCheckoutData();
    } catch (err) {
      setError(err.response?.data?.message || 'Checkout failed.');
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Shopping Cart</h1>
          <p className="page-subtitle">
            Review items saved in your cart and complete pickup checkout in INR (₹).
          </p>
        </div>
        {cart.items.length > 0 && (
          <button type="button" className="btn btn-secondary" onClick={clearCart}>
            Clear Cart
          </button>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="two-col-layout" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Cart Items ({cart.totalItems})</h2>
          </div>
          <div className="card-body">
            {cartLoading ? (
              <div>Loading cart...</div>
            ) : cart.items.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-secondary)' }}>
                <p style={{ marginBottom: 12 }}>Your cart is currently empty.</p>
                <Link to="/products" className="btn btn-cta">
                  Browse Products
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {cart.items.map(({ product, quantity }) => (
                  <div
                    key={product._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      paddingBottom: 14,
                      borderBottom: '1px solid var(--border)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        flex: 1,
                        minWidth: 200,
                      }}
                    >
                      <Link
                        to={`/products/${product._id}`}
                        style={{
                          width: 64,
                          height: 64,
                          borderRadius: 6,
                          background: '#ffffff',
                          border: '1px solid var(--border)',
                          overflow: 'hidden',
                          flexShrink: 0,
                          padding: 4,
                        }}
                      >
                        <SmartImage
                          src={product.image}
                          alt={product.title}
                          category={product.category}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                      </Link>
                      <div>
                        <Link to={`/products/${product._id}`} style={{ fontWeight: 600 }}>
                          {product.title}
                        </Link>
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          {formatINR(product.price)} each &middot; {product.category}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateQuantity(product._id, quantity - 1)}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={13} />
                      </button>
                      <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 600 }}>
                        {quantity}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={quantity >= product.stock}
                        onClick={() => updateQuantity(product._id, quantity + 1)}
                        aria-label="Increase quantity"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <strong style={{ minWidth: 78, textAlign: 'right', fontSize: 15 }}>
                        {formatINR(product.price * quantity)}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => removeItem(product._id)}
                        aria-label="Remove item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Price Details &amp; Checkout</h2>
          </div>
          <div className="card-body">
            <form onSubmit={handleCheckout}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                  color: 'var(--text-secondary)',
                }}
              >
                <span>Price ({cart.totalItems} items)</span>
                <span>{formatINR(cart.subtotal)}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                  color: 'var(--text-secondary)',
                }}
              >
                <span>Campus Pickup Charges</span>
                <span style={{ color: 'var(--success)', fontWeight: 600 }}>FREE</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                  paddingTop: 10,
                  paddingBottom: 14,
                  borderTop: '1px dashed var(--border)',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 17,
                  fontWeight: 700,
                }}
              >
                <span>Total Payable</span>
                <span>{formatINR(cart.subtotal)}</span>
              </div>

              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label">Saved Payment Method (UPI / Card)</label>
                {paymentMethods.length === 0 ? (
                  <div className="alert alert-info" style={{ marginBottom: 4 }}>
                    No saved payment method found.{' '}
                    <Link to="/account" style={{ fontWeight: 600, textDecoration: 'underline' }}>
                      Add UPI or Card in Account
                    </Link>
                  </div>
                ) : (
                  <select
                    className="select"
                    value={selectedPaymentId}
                    onChange={(e) => setSelectedPaymentId(e.target.value)}
                  >
                    {paymentMethods.map((pm) => (
                      <option key={pm._id} value={pm._id}>
                        {pm.label} ({pm.brand} •••• {pm.last4}) {pm.isDefault ? '— Default' : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label">Campus Pickup Point</label>
                <input
                  className="input"
                  value={pickupLocation}
                  onChange={(e) => setPickupLocation(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Order Note (Optional)</label>
                <input
                  className="input"
                  placeholder="Preferred pickup time..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn btn-cta"
                style={{ width: '100%' }}
                disabled={
                  checkingOut || cart.items.length === 0 || paymentMethods.length === 0
                }
              >
                <CreditCard size={16} />
                {checkingOut
                  ? 'Processing Order...'
                  : `Pay ${formatINR(cart.subtotal)} & Place Order`}
              </button>
            </form>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Your Order History ({orders.length})</h2>
        </div>
        <div className="card-body">
          {orders.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              No completed orders yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {orders.map((order) => (
                <div
                  key={order._id}
                  style={{
                    padding: 14,
                    border: '1px solid var(--border)',
                    borderRadius: 6,
                    background: 'var(--bg-hover)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <CheckCircle2 size={16} color="var(--success)" />
                      <strong>Order #{order._id.slice(-6).toUpperCase()}</strong>
                      <span className="badge badge-available">{order.status}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>
                      {formatINR(order.totalAmount)}
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {order.items.map((i) => `${i.title} ×${i.quantity}`).join(', ')}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    Paid via {order.paymentSummary?.brand} •••• {order.paymentSummary?.last4} &middot;
                    Pickup: {order.pickupLocation} &middot;{' '}
                    {new Date(order.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
