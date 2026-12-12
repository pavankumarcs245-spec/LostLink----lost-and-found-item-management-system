process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_lostlink_verification';

import fs from 'fs';
import path from 'path';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.js';
import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';
import Report from '../models/Report.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Notification from '../models/Notification.js';
import ContactMessage from '../models/ContactMessage.js';
import { adminOnly } from '../middleware/authMiddleware.js';
import { uploadsDir } from '../middleware/uploadMiddleware.js';
import generateToken from '../utils/generateToken.js';

const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/lostlink_test';

// Minimal valid 1x1 PNG buffer for real multipart upload tests
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

describe('LostLink API & Models Verification', () => {
  it('GET /api/health returns service ok status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.service, 'LostLink API');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nonexistent-endpoint');
    assert.equal(res.status, 404);
    assert.match(res.body.message, /Route not found/);
  });

  it('enforces JWT authentication on all protected routes', async () => {
    const protectedEndpoints = [
      ['get', '/api/auth/me'],
      ['get', '/api/products'],
      ['get', '/api/reports'],
      ['get', '/api/reports/dashboard'],
      ['get', '/api/cart'],
      ['get', '/api/orders'],
      ['get', '/api/account/payment-methods'],
      ['put', '/api/account/profile'],
      ['get', '/api/notifications'],
      ['get', '/api/messages/mine'],
      ['post', '/api/messages'],
      ['get', '/api/admin/overview'],
      ['get', '/api/admin/users'],
      ['get', '/api/admin/reports'],
    ];

    for (const [method, endpoint] of protectedEndpoints) {
      const res = await request(app)[method](endpoint);
      assert.equal(res.status, 401, `Expected 401 for ${method.toUpperCase()} ${endpoint}`);
    }
  });

  it('enforces adminOnly middleware for non-admin users', () => {
    let statusCode = 200;
    let body = null;
    let nextCalled = false;
    const req = { user: { role: 'member' } };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        body = payload;
        return this;
      },
    };
    adminOnly(req, res, () => {
      nextCalled = true;
    });
    assert.equal(statusCode, 403);
    assert.equal(nextCalled, false);
    assert.match(body.message, /administrator/i);

    let adminNextCalled = false;
    adminOnly({ user: { role: 'admin' } }, res, () => {
      adminNextCalled = true;
    });
    assert.equal(adminNextCalled, true);
  });

  it('rejects invalid JWT tokens', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    assert.equal(res.status, 401);
  });

  it('generates verifiable JWTs', () => {
    const id = new mongoose.Types.ObjectId();
    const token = generateToken(id);
    assert.equal(typeof token, 'string');
    assert.equal(token.split('.').length, 3);
  });

  it('validates Mongoose schemas for User, Product, Report, Cart, Order, Notification, and ContactMessage', async () => {
    assert.ok(PRODUCT_CATEGORIES.includes('Stationery'));
    assert.ok(PRODUCT_CATEGORIES.includes('Books'));
    assert.ok(PRODUCT_CATEGORIES.includes('Electronics'));
    assert.ok(PRODUCT_CATEGORIES.includes('Bags'));
    assert.ok(PRODUCT_CATEGORIES.includes('Clothing'));
    assert.ok(PRODUCT_CATEGORIES.includes('Accessories'));

    const user = new User({
      name: 'Test Student',
      email: 'student@lostlink.edu',
      password: 'password123',
      phone: '+91 90000 00000',
      bio: 'CS undergrad',
      department: 'Computer Science',
    });
    assert.equal(user.validateSync(), undefined);

    const product = new Product({
      title: 'Scientific Calculator',
      description: 'Clean condition',
      category: 'Electronics',
      price: 1299,
      stock: 2,
      seller: user._id,
    });
    assert.equal(product.validateSync(), undefined);

    const report = new Report({
      type: 'lost',
      title: 'Blue Backpack',
      description: 'Lost in library',
      category: 'Bags',
      location: 'Main Library',
      dateOccurred: new Date(),
      reporter: user._id,
      recoveryNote: 'Returned at desk',
      adminNote: 'Verified',
    });
    assert.equal(report.validateSync(), undefined);

    const cart = new Cart({
      user: user._id,
      items: [{ product: product._id, quantity: 2 }],
    });
    assert.equal(cart.validateSync(), undefined);

    const order = new Order({
      user: user._id,
      items: [
        {
          product: product._id,
          title: product.title,
          price: product.price,
          quantity: 1,
        },
      ],
      totalAmount: 1299,
      paymentSummary: { label: 'Campus UPI', brand: 'UPI', last4: 'st***@okicici' },
    });
    assert.equal(order.validateSync(), undefined);

    const notification = new Notification({
      recipient: user._id,
      title: 'Status Updated',
      message: 'Your item was marked recovered.',
      type: 'status_update',
      relatedReport: report._id,
    });
    assert.equal(notification.validateSync(), undefined);

    const contactMessage = new ContactMessage({
      report: report._id,
      sender: user._id,
      recipient: new mongoose.Types.ObjectId(),
      subject: 'Found near library desk',
      message: 'Please meet at the library security counter.',
    });
    assert.equal(contactMessage.validateSync(), undefined);
  });
});

describe('LostLink Real MongoDB Integration Suite', () => {
  const uploadedFiles = [];

  const clearTestCollections = async () => {
    await Promise.all([
      User.deleteMany({}),
      Product.deleteMany({}),
      Report.deleteMany({}),
      Cart.deleteMany({}),
      Order.deleteMany({}),
      Notification.deleteMany({}),
      ContactMessage.deleteMany({}),
    ]);
  };

  before(async () => {
    await mongoose.connect(TEST_MONGODB_URI);
    await clearTestCollections();
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  after(async () => {
    await clearTestCollections();
    for (const relPath of uploadedFiles) {
      const fullPath = path.join(uploadsDir, path.basename(relPath));
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    await mongoose.disconnect();
  });

  const registerMember = async (overrides = {}) => {
    const payload = {
      name: 'Member User',
      email: `member-${Date.now()}-${Math.random().toString(16).slice(2)}@lostlink.edu`,
      password: 'password123',
      phone: '+91 90000 11111',
      campusLocation: 'North Block',
      ...overrides,
    };
    const res = await request(app).post('/api/auth/register').send(payload);
    assert.equal(res.status, 201);
    return { token: res.body.token, user: res.body.user, password: payload.password };
  };

  const createAdminUser = async (overrides = {}) => {
    const admin = await User.create({
      name: 'Admin User',
      email: `admin-${Date.now()}-${Math.random().toString(16).slice(2)}@lostlink.edu`,
      password: 'admin123',
      role: 'admin',
      isActive: true,
      campusLocation: 'Admin Desk',
      ...overrides,
    });
    return { user: admin, token: generateToken(admin._id) };
  };

  it('handles registration, login, profile updates with bio/department, and suspended users', async () => {
    const { token, user, password } = await registerMember({
      name: 'Rohan Mehta',
      email: 'rohan@lostlink.edu',
    });

    assert.equal(user.isActive, true);
    assert.ok(user.createdAt);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'rohan@lostlink.edu',
      password,
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.token);

    const profileRes = await request(app)
      .put('/api/account/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Rohan M.',
        bio: 'Senior Robotics Club lead',
        department: 'Mechanical Engineering',
        campusLocation: 'Workshop Block',
      });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.body.user.name, 'Rohan M.');
    assert.equal(profileRes.body.user.bio, 'Senior Robotics Club lead');
    assert.equal(profileRes.body.user.department, 'Mechanical Engineering');
    assert.equal(profileRes.body.user.isActive, true);
    assert.ok(profileRes.body.user.createdAt);

    await User.findByIdAndUpdate(user._id, { isActive: false });

    const suspendedLogin = await request(app).post('/api/auth/login').send({
      email: 'rohan@lostlink.edu',
      password,
    });
    assert.equal(suspendedLogin.status, 403);

    const suspendedMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(suspendedMe.status, 403);
  });

  it('supports multipart image upload, rejects invalid MIME with 400 JSON, and preserves images on edit', async () => {
    const { token } = await registerMember({ email: 'uploader@lostlink.edu' });

    // Invalid MIME type must return 400 JSON (never 500)
    const badUpload = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .field('type', 'lost')
      .field('title', 'Bad File Item')
      .field('description', 'Should fail upload validation')
      .field('category', 'Electronics')
      .field('location', 'Library')
      .field('dateOccurred', new Date().toISOString())
      .attach('image', Buffer.from('not an image'), {
        filename: 'payload.txt',
        contentType: 'text/plain',
      });
    assert.equal(badUpload.status, 400);
    assert.match(badUpload.body.message, /JPG, PNG, WEBP, or GIF/i);

    // Valid PNG upload
    const createRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .field('type', 'lost')
      .field('title', 'C++ Textbook (2nd Ed) [Lab]')
      .field('description', 'Left near Lab A?')
      .field('category', 'Books')
      .field('location', 'Block C (2nd Floor)')
      .field('dateOccurred', new Date().toISOString())
      .attach('image', TINY_PNG_BUFFER, {
        filename: 'book.png',
        contentType: 'image/png',
      });
    assert.equal(createRes.status, 201);
    const uploadedPath = createRes.body.report.image;
    assert.ok(uploadedPath.startsWith('/uploads/'));
    uploadedFiles.push(uploadedPath);

    // Update with empty imageUrl must preserve existing uploaded image
    const editRes = await request(app)
      .put(`/api/reports/${createRes.body.report._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'C++ Textbook (2nd Ed) [Lab] Updated',
        imageUrl: '',
      });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.report.image, uploadedPath);

    // Explicit removeImage clears image
    const removeRes = await request(app)
      .put(`/api/reports/${createRes.body.report._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ removeImage: true });
    assert.equal(removeRes.status, 200);
    assert.equal(removeRes.body.report.image, '');

    // Same preservation rule for Products
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .field('title', 'Graph Paper [A4]+')
      .field('description', 'Pack of 50')
      .field('category', 'Stationery')
      .field('price', '120')
      .attach('image', TINY_PNG_BUFFER, {
        filename: 'pad.png',
        contentType: 'image/png',
      });
    assert.equal(prodRes.status, 201);
    const prodImg = prodRes.body.product.image;
    assert.ok(prodImg.startsWith('/uploads/'));
    uploadedFiles.push(prodImg);

    const prodEdit = await request(app)
      .put(`/api/products/${prodRes.body.product._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ price: 150, imageUrl: '' });
    assert.equal(prodEdit.status, 200);
    assert.equal(prodEdit.body.product.image, prodImg);
  });

  it('escapes regex special characters in search and location filters across endpoints', async () => {
    const { token } = await registerMember({ email: 'searcher@lostlink.edu' });
    const { token: adminToken } = await createAdminUser();

    await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'found',
        title: 'C++ Lab Notebook [Vol. 2]*',
        description: 'Found in Lab (B)?',
        category: 'Books',
        location: 'Room [101]+',
        dateOccurred: new Date().toISOString(),
      });

    await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'TI-84+ (Silver) [Calc]',
        description: 'Works great',
        category: 'Electronics',
        price: 2500,
      });

    const specialQuery = encodeURIComponent('C++ Lab Notebook [Vol. 2]*');
    const specialLoc = encodeURIComponent('Room [101]+');

    const repSearch = await request(app)
      .get(`/api/reports?search=${specialQuery}&location=${specialLoc}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(repSearch.status, 200);
    assert.equal(repSearch.body.reports.length, 1);

    const prodSearch = await request(app)
      .get(`/api/products?search=${encodeURIComponent('TI-84+ (Silver) [Calc]')}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(prodSearch.status, 200);
    assert.equal(prodSearch.body.products.length, 1);

    const adminRepSearch = await request(app)
      .get(`/api/admin/reports?search=${specialQuery}&location=${specialLoc}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminRepSearch.status, 200);
    assert.equal(adminRepSearch.body.reports.length, 1);

    const adminUserSearch = await request(app)
      .get(`/api/admin/users?search=${encodeURIComponent('searcher@lostlink.edu')}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminUserSearch.status, 200);
    assert.equal(adminUserSearch.body.users.length, 1);
  });

  it('enforces public-summary PII exclusion and claim privacy on GET /api/reports/:id', async () => {
    const owner = await registerMember({ email: 'owner@lostlink.edu', name: 'Owner User' });
    const claimantA = await registerMember({ email: 'claima@lostlink.edu', name: 'Claimant A' });
    const claimantB = await registerMember({ email: 'claimb@lostlink.edu', name: 'Claimant B' });
    const admin = await createAdminUser();

    const repRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        type: 'found',
        title: 'Silver Keychain',
        description: 'Found near Library',
        category: 'ID & Keys',
        location: 'Central Library',
        dateOccurred: new Date().toISOString(),
        identifyingDetails: 'Secret engraved initials XYZ',
        contactPreference: 'platform',
      });
    assert.equal(repRes.status, 201);
    const reportId = repRes.body.report._id;

    // Public summary excludes PII & claims
    const pubRes = await request(app).get('/api/reports/public-summary');
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.body.stats.openFoundCount, 1);
    assert.equal(pubRes.body.recentReports.length, 1);
    assert.equal(pubRes.body.recentReports[0].identifyingDetails, undefined);
    assert.equal(pubRes.body.recentReports[0].claims, undefined);
    assert.equal(pubRes.body.recentReports[0].email, undefined);
    assert.equal(pubRes.body.recentReports[0].phone, undefined);

    // Two claimants submit claims
    await request(app)
      .post(`/api/reports/${reportId}/claims`)
      .set('Authorization', `Bearer ${claimantA.token}`)
      .send({ note: 'Claim A secret verification' });

    await request(app)
      .post(`/api/reports/${reportId}/claims`)
      .set('Authorization', `Bearer ${claimantB.token}`)
      .send({ note: 'Claim B secret verification' });

    // Claimant A sees ONLY their own claim and no claimant email
    const viewByA = await request(app)
      .get(`/api/reports/${reportId}`)
      .set('Authorization', `Bearer ${claimantA.token}`);
    assert.equal(viewByA.status, 200);
    assert.equal(viewByA.body.report.claims.length, 1);
    assert.equal(viewByA.body.report.claims[0].note, 'Claim A secret verification');
    assert.equal(viewByA.body.report.claims[0].claimant.email, undefined);

    // Owner sees all claims, still without claimant emails
    const viewByOwner = await request(app)
      .get(`/api/reports/${reportId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(viewByOwner.status, 200);
    assert.equal(viewByOwner.body.report.claims.length, 2);
    assert.equal(viewByOwner.body.report.claims[0].claimant.email, undefined);

    // Admin sees all claims
    const viewByAdmin = await request(app)
      .get(`/api/reports/${reportId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(viewByAdmin.status, 200);
    assert.equal(viewByAdmin.body.report.claims.length, 2);
  });

  it('enforces party authorization, email redaction, replies, and notifications on owner messaging', async () => {
    const owner = await registerMember({ email: 'msgowner@lostlink.edu', name: 'Owner' });
    const inquirer = await registerMember({ email: 'inquirer@lostlink.edu', name: 'Inquirer' });
    const outsider = await registerMember({ email: 'outsider@lostlink.edu', name: 'Outsider' });

    // Disable emailNotifications to verify in-app Notification always persists
    await User.findByIdAndUpdate(owner.user._id, {
      'settings.emailNotifications': false,
    });

    const repRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        type: 'lost',
        title: 'Blue Jacket',
        description: 'Lost in Gym',
        category: 'Clothing',
        location: 'Sports Complex',
        dateOccurred: new Date().toISOString(),
      });
    const reportId = repRes.body.report._id;

    // Non-owner trying to target someone other than report.reporter is rejected with 403
    const mismatchRes = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${inquirer.token}`)
      .send({
        reportId,
        recipientId: outsider.user._id,
        message: 'Trying to message wrong person',
      });
    assert.equal(mismatchRes.status, 403);

    // Owner trying to message an unrelated user (outsider) who has not inquired/claimed is rejected with 403
    const ownerOutsiderRes = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        reportId,
        recipientId: outsider.user._id,
        message: 'Random unsolicited message',
      });
    assert.equal(ownerOutsiderRes.status, 403);

    // Inquirer messages owner
    const msgRes = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${inquirer.token}`)
      .send({
        reportId,
        subject: 'Found a blue jacket',
        message: 'Is it size M?',
      });
    assert.equal(msgRes.status, 201);
    assert.equal(msgRes.body.contactMessage.sender.email, undefined);
    assert.equal(msgRes.body.contactMessage.recipient.email, undefined);
    const msgId = msgRes.body.contactMessage._id;

    // Owner now has in-app notification even with emailNotifications: false
    const ownerNotifs = await request(app)
      .get('/api/notifications?unreadOnly=true')
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(ownerNotifs.status, 200);
    assert.equal(ownerNotifs.body.unreadCount, 1);
    assert.equal(ownerNotifs.body.notifications[0].type, 'message');

    // Dashboard includes unread counts
    const dashRes = await request(app)
      .get('/api/reports/dashboard')
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.personal.unreadNotificationsCount, 1);
    assert.equal(dashRes.body.personal.unreadMessagesCount, 1);

    // Owner can now message the inquirer directly
    const followUpRes = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        reportId,
        recipientId: inquirer.user._id,
        message: 'Yes, it is size M with a white zipper.',
      });
    assert.equal(followUpRes.status, 201);

    // Report thread endpoint returns messages for parties only
    const threadInquirer = await request(app)
      .get(`/api/messages/report/${reportId}`)
      .set('Authorization', `Bearer ${inquirer.token}`);
    assert.equal(threadInquirer.status, 200);
    assert.equal(threadInquirer.body.messages.length, 2);

    const threadOutsider = await request(app)
      .get(`/api/messages/report/${reportId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    assert.equal(threadOutsider.status, 200);
    assert.equal(threadOutsider.body.messages.length, 0);

    // Reply to message
    const replyRes = await request(app)
      .patch(`/api/messages/${msgId}/reply`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ reply: 'Yes, meet me at Main Gate at 5 PM.' });
    assert.equal(replyRes.status, 200);
    assert.equal(replyRes.body.contactMessage.status, 'replied');
    assert.equal(replyRes.body.contactMessage.sender.email, undefined);

    // Inquirer received notification from reply and can mark read & delete
    const inqNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${inquirer.token}`);
    assert.equal(inqNotifs.status, 200);
    assert.equal(inqNotifs.body.unreadCount, 2);

    const firstNotifId = inqNotifs.body.notifications[0]._id;
    const markRead = await request(app)
      .patch(`/api/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${inquirer.token}`);
    assert.equal(markRead.status, 200);
    assert.equal(markRead.body.unreadCount, 1);

    const delNotif = await request(app)
      .delete(`/api/notifications/${firstNotifId}`)
      .set('Authorization', `Bearer ${inquirer.token}`);
    assert.equal(delNotif.status, 200);

    const markAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${inquirer.token}`);
    assert.equal(markAll.status, 200);
    assert.equal(markAll.body.unreadCount, 0);
  });

  it('handles full claim resolution and status/recovery transitions', async () => {
    const owner = await registerMember({ email: 'statowner@lostlink.edu' });
    const claimant = await registerMember({ email: 'statclaim@lostlink.edu' });

    const repRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        type: 'found',
        title: 'Wireless Mouse',
        description: 'Found in CS Lab',
        category: 'Electronics',
        location: 'CS Lab 1',
        dateOccurred: new Date().toISOString(),
      });
    const reportId = repRes.body.report._id;

    // Submit claim -> open -> claimed
    const claimRes = await request(app)
      .post(`/api/reports/${reportId}/claims`)
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({ note: 'Has my initials on the bottom' });
    assert.equal(claimRes.status, 201);
    assert.equal(claimRes.body.report.status, 'claimed');

    // Direct owner mark as recovered rejects pending claims & sets recoveredAt
    const recRes = await request(app)
      .patch(`/api/reports/${reportId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'recovered', recoveryNote: 'Handed over at reception' });
    assert.equal(recRes.status, 200);
    assert.equal(recRes.body.report.status, 'recovered');
    assert.equal(recRes.body.report.recoveryNote, 'Handed over at reception');
    assert.ok(recRes.body.report.recoveredAt);
    assert.equal(recRes.body.report.claims[0].status, 'rejected');

    // Reopen to open clears recoveredAt and recoveredBy
    const reopenRes = await request(app)
      .patch(`/api/reports/${reportId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'open' });
    assert.equal(reopenRes.status, 200);
    assert.equal(reopenRes.body.report.status, 'open');
    assert.equal(reopenRes.body.report.recoveredAt, null);
    assert.equal(reopenRes.body.report.recoveredBy, null);

    // Submit new claim and approve it
    const claimRes2 = await request(app)
      .post(`/api/reports/${reportId}/claims`)
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({ note: 'Verified serial number' });
    const claimId2 = claimRes2.body.report.claims[1]._id;

    const approveRes = await request(app)
      .put(`/api/reports/${reportId}/claims/${claimId2}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ action: 'approved' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.report.status, 'recovered');
    assert.ok(approveRes.body.report.recoveredAt);
    assert.equal(approveRes.body.report.recoveredBy._id, claimant.user._id);
  });

  it('enforces admin overview, last-admin guard, status notifications, and deterministic user cleanup', async () => {
    const admin1 = await createAdminUser({ email: 'admin1@lostlink.edu', name: 'Primary Admin' });
    const member1 = await registerMember({ email: 'mem1@lostlink.edu', name: 'Member One' });
    const member2 = await registerMember({ email: 'mem2@lostlink.edu', name: 'Member Two' });

    // Last-active-admin guard: cannot demote, suspend, or delete the only active admin
    const selfDemote = await request(app)
      .patch(`/api/admin/users/${admin1.user._id}`)
      .set('Authorization', `Bearer ${admin1.token}`)
      .send({ role: 'member' });
    assert.equal(selfDemote.status, 400);

    // Promote member2 to admin, then admin1 can demote member2, or if admin2 tries to demote admin1 when only 1 left
    const admin2 = await createAdminUser({ email: 'admin2@lostlink.edu', name: 'Second Admin' });
    const suspendAdmin1 = await request(app)
      .patch(`/api/admin/users/${admin1.user._id}`)
      .set('Authorization', `Bearer ${admin2.token}`)
      .send({ isActive: false });
    assert.equal(suspendAdmin1.status, 200);

    // Now admin2 is the ONLY active admin — admin1 cannot delete or demote admin2, and admin2 cannot self-demote
    const selfSuspend2 = await request(app)
      .patch(`/api/admin/users/${admin2.user._id}`)
      .set('Authorization', `Bearer ${admin2.token}`)
      .send({ isActive: false });
    assert.equal(selfSuspend2.status, 400);

    // Reactivate admin1
    await request(app)
      .patch(`/api/admin/users/${admin1.user._id}`)
      .set('Authorization', `Bearer ${admin2.token}`)
      .send({ isActive: true });

    // Create report by member1 and claim + message by member2
    const repRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${member1.token}`)
      .send({
        type: 'lost',
        title: 'Admin Managed Laptop Sleeve',
        description: 'Lost near Cafe',
        category: 'Bags',
        location: 'Campus Cafe',
        dateOccurred: new Date().toISOString(),
      });
    const reportId = repRes.body.report._id;

    await request(app)
      .post(`/api/reports/${reportId}/claims`)
      .set('Authorization', `Bearer ${member2.token}`)
      .send({ note: 'Found at counter' });

    // Admin updates status -> notifies both reporter and claimant with type 'admin'
    const adminStatus = await request(app)
      .patch(`/api/admin/reports/${reportId}/status`)
      .set('Authorization', `Bearer ${admin1.token}`)
      .send({ status: 'recovered', adminNote: 'Verified by campus desk' });
    assert.equal(adminStatus.status, 200);
    assert.equal(adminStatus.body.report.adminNote, 'Verified by campus desk');
    assert.ok(adminStatus.body.report.recoveredAt);

    const mem2Notifs = await Notification.find({ recipient: member2.user._id, type: 'admin' });
    assert.equal(mem2Notifs.length, 1);

    // Admin overview includes all required stats
    const ovRes = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${admin1.token}`);
    assert.equal(ovRes.status, 200);
    assert.ok('suspendedUsers' in ovRes.body.stats);
    assert.ok('claimedReports' in ovRes.body.stats);
    assert.ok('pendingClaimsCount' in ovRes.body.stats);

    // Deleting member2 cleans up their claims from member1's report
    const delUserRes = await request(app)
      .delete(`/api/admin/users/${member2.user._id}`)
      .set('Authorization', `Bearer ${admin1.token}`);
    assert.equal(delUserRes.status, 200);

    const updatedReport = await Report.findById(reportId);
    assert.equal(updatedReport.claims.length, 0);

    // Admin deleting report notifies reporter with relatedReport: null
    const delRepRes = await request(app)
      .delete(`/api/admin/reports/${reportId}`)
      .set('Authorization', `Bearer ${admin1.token}`);
    assert.equal(delRepRes.status, 200);

    const delNotif = await Notification.findOne({
      recipient: member1.user._id,
      type: 'admin',
      relatedReport: null,
    });
    assert.ok(delNotif);
  });

  it('rejects non-string / NoSQL operator payloads with 400 JSON instead of 500', async () => {
    const operatorRegister = await request(app).post('/api/auth/register').send({
      name: 'Operator Test',
      email: { $gt: '' },
      password: 'password123',
    });
    assert.equal(operatorRegister.status, 400);

    const operatorLogin = await request(app).post('/api/auth/login').send({
      email: { $gt: '' },
      password: 'password123',
    });
    assert.equal(operatorLogin.status, 400);

    const { token } = await registerMember({ email: 'typesafety@lostlink.edu' });

    const badProfile = await request(app)
      .put('/api/account/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ bio: { $ne: '' } });
    assert.equal(badProfile.status, 400);

    const badReport = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'lost',
        title: { $gt: '' },
        description: 'Valid desc',
        category: 'Books',
        location: 'Library',
        dateOccurred: new Date().toISOString(),
      });
    assert.equal(badReport.status, 400);

    const badMsg = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${token}`)
      .send({
        reportId: { $gt: '' },
        message: 'Hello',
      });
    assert.equal(badMsg.status, 400);
  });

  it('prevents TOCTOU race on concurrent claim approvals (exactly one 200 and one 409)', async () => {
    const owner = await registerMember({ email: 'raceowner@lostlink.edu', name: 'Race Owner' });
    const claimant1 = await registerMember({ email: 'racec1@lostlink.edu', name: 'Claimant One' });
    const claimant2 = await registerMember({ email: 'racec2@lostlink.edu', name: 'Claimant Two' });

    const repRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        type: 'found',
        title: 'Race Test Keys',
        description: 'Found near auditorium',
        category: 'ID & Keys',
        location: 'Auditorium',
        dateOccurred: new Date().toISOString(),
      });
    assert.equal(repRes.status, 201);
    const reportId = repRes.body.report._id;

    const claim1Res = await request(app)
      .post(`/api/reports/${reportId}/claims`)
      .set('Authorization', `Bearer ${claimant1.token}`)
      .send({ note: 'Silver keyring' });
    assert.equal(claim1Res.status, 201);
    const claim1Id = claim1Res.body.report.claims[0]._id;

    const claim2Res = await request(app)
      .post(`/api/reports/${reportId}/claims`)
      .set('Authorization', `Bearer ${claimant2.token}`)
      .send({ note: 'Blue tag' });
    assert.equal(claim2Res.status, 201);
    const claim2Id = claim2Res.body.report.claims.find(
      (c) => c._id !== claim1Id
    )._id;

    const [resA, resB] = await Promise.all([
      request(app)
        .put(`/api/reports/${reportId}/claims/${claim1Id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ action: 'approved' }),
      request(app)
        .put(`/api/reports/${reportId}/claims/${claim2Id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ action: 'approved' }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const finalReport = await Report.findById(reportId);
    assert.equal(finalReport.status, 'recovered');
    const approvedClaims = finalReport.claims.filter((c) => c.status === 'approved');
    const rejectedClaims = finalReport.claims.filter((c) => c.status === 'rejected');
    assert.equal(approvedClaims.length, 1);
    assert.equal(rejectedClaims.length, 1);

    const approvalNotifications = await Notification.find({
      relatedReport: reportId,
      type: 'status_update',
      title: /^Claim approved/,
    });
    assert.equal(approvalNotifications.length, 1);
  });
});
