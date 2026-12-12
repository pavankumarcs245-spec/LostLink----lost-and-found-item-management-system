process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'challenger_regression_secret_key';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';

const CHALLENGER_MONGODB_URI =
  process.env.CHALLENGER_MONGODB_URI || 'mongodb://127.0.0.1:27017/lostlink_challenger_test';

async function cleanChallengerDb() {
  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    Cart.deleteMany({}),
    Order.deleteMany({}),
  ]);
}

async function postJson(baseUrl, pathStr, token, body) {
  const res = await fetch(`${baseUrl}${pathStr}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  return { status: res.status, body: json };
}

async function patchJson(baseUrl, pathStr, token, body) {
  const res = await fetch(`${baseUrl}${pathStr}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  return { status: res.status, body: json };
}

describe('Gate 2 Challenger Regression Tests', () => {
  let server;
  let baseUrl;

  before(async () => {
    await mongoose.connect(CHALLENGER_MONGODB_URI);
    await cleanChallengerDb();
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(async () => {
    await cleanChallengerDb();
  });

  after(async () => {
    await cleanChallengerDb();
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  });

  it('prevents overselling when two users concurrently checkout the last stock item (stock=1)', async () => {
    const [seller, buyer1, buyer2] = await User.create([
      { name: 'Seller', email: 'seller@lostlink.edu', password: 'password123' },
      {
        name: 'Buyer 1',
        email: 'buyer1@lostlink.edu',
        password: 'password123',
        paymentMethods: [
          {
            label: 'UPI',
            brand: 'UPI',
            last4: 'b1@upi',
            cardHolderName: 'Buyer 1',
            tokenHash: 'hash1',
            isDefault: true,
          },
        ],
      },
      {
        name: 'Buyer 2',
        email: 'buyer2@lostlink.edu',
        password: 'password123',
        paymentMethods: [
          {
            label: 'UPI',
            brand: 'UPI',
            last4: 'b2@upi',
            cardHolderName: 'Buyer 2',
            tokenHash: 'hash2',
            isDefault: true,
          },
        ],
      },
    ]);

    const product = await Product.create({
      title: 'Last Graphing Calculator',
      description: 'TI-84 Plus',
      category: 'Electronics',
      price: 1500,
      stock: 1,
      status: 'available',
      seller: seller._id,
    });

    await Cart.create([
      { user: buyer1._id, items: [{ product: product._id, quantity: 1 }] },
      { user: buyer2._id, items: [{ product: product._id, quantity: 1 }] },
    ]);

    const t1 = jwt.sign({ id: buyer1._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    const t2 = jwt.sign({ id: buyer2._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

    const [o1, o2] = await Promise.all([
      postJson(baseUrl, '/api/cart/checkout', t1, {}),
      postJson(baseUrl, '/api/cart/checkout', t2, {}),
    ]);

    const successes = [o1, o2].filter((r) => r.status === 201);
    const ordersCount = await Order.countDocuments();
    const refreshedProduct = await Product.findById(product._id);

    assert.equal(
      successes.length,
      1,
      `Expected exactly 1 successful order for stock=1, got ${successes.length} (statuses: ${o1.status}, ${o2.status})`
    );
    assert.equal(ordersCount, 1);
    assert.equal(refreshedProduct.stock, 0);
    assert.equal(refreshedProduct.status, 'sold');
  });

  it('returns 400 (never 500 TypeError) when checkout receives non-string pickupLocation or notes', async () => {
    const buyer = await User.create({
      name: 'Edge Buyer',
      email: 'edgebuyer@lostlink.edu',
      password: 'password123',
      paymentMethods: [
        {
          label: 'UPI',
          brand: 'UPI',
          last4: 'eb@upi',
          cardHolderName: 'Edge Buyer',
          tokenHash: 'hash_edge',
          isDefault: true,
        },
      ],
    });

    const product = await Product.create({
      title: 'Notebook',
      description: 'Plain grid notebook',
      category: 'Stationery',
      price: 100,
      stock: 5,
      seller: buyer._id,
    });

    await Cart.create({ user: buyer._id, items: [{ product: product._id, quantity: 1 }] });
    const token = jwt.sign({ id: buyer._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

    const res = await postJson(baseUrl, '/api/cart/checkout', token, {
      pickupLocation: { bad: true },
      notes: 12345,
    });

    assert.equal(
      res.status,
      400,
      `Expected HTTP 400 for non-string pickupLocation/notes, got ${res.status}: ${JSON.stringify(res.body)}`
    );
  });

  it('preserves at least one active admin when two active admins concurrently demote each other', async () => {
    const [adminA, adminB] = await User.create([
      {
        name: 'Admin A',
        email: 'admina@lostlink.edu',
        password: 'password123',
        role: 'admin',
        isActive: true,
      },
      {
        name: 'Admin B',
        email: 'adminb@lostlink.edu',
        password: 'password123',
        role: 'admin',
        isActive: true,
      },
    ]);

    const tA = jwt.sign({ id: adminA._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    const tB = jwt.sign({ id: adminB._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

    const [r1, r2] = await Promise.all([
      patchJson(baseUrl, `/api/admin/users/${adminB._id}`, tA, { role: 'member' }),
      patchJson(baseUrl, `/api/admin/users/${adminA._id}`, tB, { role: 'member' }),
    ]);

    const remainingActiveAdmins = await User.countDocuments({
      role: 'admin',
      isActive: { $ne: false },
    });

    assert.ok(
      remainingActiveAdmins >= 1,
      `Last-active-admin race allowed both concurrent demotions (${r1.status}, ${r2.status}), leaving ${remainingActiveAdmins} active admins`
    );
  });
});
