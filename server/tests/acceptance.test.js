process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'lostlink_acceptance_test_secret_key';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/lostlink_acceptance_test';
process.env.CLIENT_URL = '*';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: Report } = await import('../models/Report.js');
const { default: Product } = await import('../models/Product.js');
const { default: Cart } = await import('../models/Cart.js');
const { default: Order } = await import('../models/Order.js');
const { default: Notification } = await import('../models/Notification.js');
const { default: ContactMessage } = await import('../models/ContactMessage.js');
const { uploadsDir } = await import('../middleware/uploadMiddleware.js');
const { default: generateToken } = await import('../utils/generateToken.js');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistDir = path.resolve(__dirname, '../../client/dist');

const ACCEPTANCE_MONGODB_URI = 'mongodb://127.0.0.1:27017/lostlink_acceptance_test';

// Minimal valid 1x1 PNG buffer for real multipart/form-data upload tests
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

const clearAcceptanceCollections = async () => {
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

const findBrowserBinary = () => {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
};

// Lightweight same-origin SPA static server for client/dist with /api & /uploads proxy to apiPort
const startFrontendProxyServer = (apiPort) =>
  new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];

      if (urlPath.startsWith('/api') || urlPath.startsWith('/uploads')) {
        const proxyReq = http.request(
          {
            hostname: '127.0.0.1',
            port: apiPort,
            path: req.url,
            method: req.method,
            headers: { ...req.headers, host: `127.0.0.1:${apiPort}` },
          },
          (proxyRes) => {
            res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
            proxyRes.pipe(res, { end: true });
          }
        );
        proxyReq.on('error', (err) => {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: `Proxy error: ${err.message}` }));
        });
        req.pipe(proxyReq, { end: true });
        return;
      }

      if (urlPath === '/favicon.ico') {
        const favPath = path.join(clientDistDir, 'favicon.ico');
        if (!fs.existsSync(favPath)) {
          res.writeHead(204);
          res.end();
          return;
        }
      }

      const safeRelPath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(clientDistDir, safeRelPath === '\\' || safeRelPath === '/' ? 'index.html' : safeRelPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(clientDistDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });

// Minimal Node 22 CDP client over built-in WebSocket
class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const onOpen = () => {
        cleanup();
        resolve();
      };
      const onErr = (err) => {
        cleanup();
        reject(err instanceof Error ? err : new Error('WebSocket connection failed'));
      };
      const cleanup = () => {
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onErr);
      };
      this.ws.addEventListener('open', onOpen);
      this.ws.addEventListener('error', onErr);
    });

    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        } else {
          resolve(msg.result || {});
        }
        return;
      }
      if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) {
          fn(msg.params || {});
        }
      }
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) {
      this.listeners.set(method, []);
    }
    this.listeners.get(method).push(fn);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Evaluation exception'
      );
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // Ignore close errors
    }
  }
}

const launchHeadlessBrowser = async () => {
  const binary = findBrowserBinary();
  if (!binary) return null;

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lostlink-cdp-'));
  const proc = spawn(
    binary,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsBrowserUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out launching headless browser. stderr=${stderr}`));
    }, 10000);

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });

    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Browser exited early with code ${code}: ${stderr}`));
    });
  });

  const portMatch = wsBrowserUrl.match(/:(\d+)\//);
  const debugPort = portMatch[1];
  const pagesRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
  const pages = await pagesRes.json();
  const pageTarget = pages.find((p) => p.type === 'page') || pages[0];
  assert.ok(pageTarget?.webSocketDebuggerUrl, 'Expected CDP page target');

  const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  return {
    cdp,
    close: async () => {
      cdp.close();
      proc.kill();
      await new Promise((r) => setTimeout(r, 200));
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // Ignore locked temp cleanup on Windows
      }
    },
  };
};

describe('LostLink Black-Box Acceptance Suite', () => {
  let apiServer;
  let apiBaseUrl;
  let apiPort;
  const uploadedFiles = [];

  const apiRequest = async (endpoint, { method = 'GET', token, body, headers = {} } = {}) => {
    const reqHeaders = { ...headers };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;

    let payload = body;
    if (body && !(body instanceof FormData) && typeof body === 'object') {
      reqHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    const res = await fetch(`${apiBaseUrl}${endpoint}`, {
      method,
      headers: reqHeaders,
      body: payload,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    return { status: res.status, ok: res.ok, body: json, headers: res.headers };
  };

  const registerViaApi = async (overrides = {}) => {
    const payload = {
      name: 'Acceptance Member',
      email: `acc-${Date.now()}-${Math.random().toString(16).slice(2)}@lostlink.edu`,
      password: 'password123',
      phone: '+91 98765 00001',
      campusLocation: 'North Campus',
      ...overrides,
    };
    const res = await apiRequest('/api/auth/register', { method: 'POST', body: payload });
    assert.equal(res.status, 201, `Register failed: ${JSON.stringify(res.body)}`);
    return { token: res.body.token, user: res.body.user, password: payload.password };
  };

  const createAdminInDb = async (overrides = {}) => {
    const admin = await User.create({
      name: 'Acceptance Admin',
      email: `acc-admin-${Date.now()}-${Math.random().toString(16).slice(2)}@lostlink.edu`,
      password: 'admin123',
      role: 'admin',
      isActive: true,
      campusLocation: 'Admin Block',
      ...overrides,
    });
    return { user: admin, token: generateToken(admin._id) };
  };

  before(async () => {
    await mongoose.connect(ACCEPTANCE_MONGODB_URI);
    await clearAcceptanceCollections();

    apiServer = http.createServer(app);
    await new Promise((resolve) => apiServer.listen(0, '127.0.0.1', resolve));
    apiPort = apiServer.address().port;
    apiBaseUrl = `http://127.0.0.1:${apiPort}`;
  });

  after(async () => {
    await clearAcceptanceCollections();
    for (const relPath of uploadedFiles) {
      const fullPath = path.join(uploadsDir, path.basename(relPath));
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    await new Promise((resolve) => apiServer.close(resolve));
    await mongoose.disconnect();
  });

  describe('Part A: Real HTTP + MongoDB Black-Box Acceptance (12 Features)', () => {
    beforeEach(async () => {
      await clearAcceptanceCollections();
    });

    it('F1: Public landing summary returns live DB counts without PII or claims', async () => {
      const owner = await registerViaApi({
        name: 'Landing Reporter',
        email: 'landing-pii@lostlink.edu',
        phone: '+91 99999 88888',
      });

      await apiRequest('/api/reports', {
        method: 'POST',
        token: owner.token,
        body: {
          type: 'lost',
          title: 'Leather Wallet',
          description: 'Lost near Gate 2',
          category: 'Accessories',
          location: 'Main Gate',
          dateOccurred: new Date().toISOString(),
          identifyingDetails: 'Contains student ID 99123',
          contactPreference: 'email',
        },
      });
      await apiRequest('/api/reports', {
        method: 'POST',
        token: owner.token,
        body: {
          type: 'found',
          title: 'USB-C Charger',
          description: 'Found in Lab 3',
          category: 'Electronics',
          location: 'CS Building',
          dateOccurred: new Date().toISOString(),
        },
      });
      const rec = await apiRequest('/api/reports', {
        method: 'POST',
        token: owner.token,
        body: {
          type: 'lost',
          title: 'Recovered Umbrella',
          description: 'Found and returned',
          category: 'Other',
          location: 'Library',
          dateOccurred: new Date().toISOString(),
        },
      });
      await apiRequest(`/api/reports/${rec.body.report._id}/status`, {
        method: 'PATCH',
        token: owner.token,
        body: { status: 'recovered', recoveryNote: 'Picked up' },
      });

      await Product.create({
        title: 'Engineering Notebook',
        description: 'Ruled 200 pages',
        category: 'Stationery',
        price: 150,
        stock: 5,
        seller: owner.user._id,
      });

      const pub = await apiRequest('/api/reports/public-summary');
      assert.equal(pub.status, 200);
      assert.deepEqual(pub.body.stats, {
        openLostCount: 1,
        openFoundCount: 1,
        recoveredCount: 1,
        productsCount: 1,
      });
      assert.equal(pub.body.recentReports.length, 2);
      for (const item of pub.body.recentReports) {
        assert.equal(item.email, undefined);
        assert.equal(item.phone, undefined);
        assert.equal(item.claims, undefined);
        assert.equal(item.identifyingDetails, undefined);
        assert.equal(item.reporter, undefined);
      }
    });

    it('F2: Register, Login, /api/auth/me, and suspended user 403 block', async () => {
      const { token, user, password } = await registerViaApi({
        name: 'Auth Flow User',
        email: 'authflow@lostlink.edu',
      });

      const login = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email: 'authflow@lostlink.edu', password },
      });
      assert.equal(login.status, 200);
      assert.ok(login.body.token);

      const me = await apiRequest('/api/auth/me', { token: login.body.token });
      assert.equal(me.status, 200);
      assert.equal(me.body.user.email, 'authflow@lostlink.edu');
      assert.equal(me.body.user.isActive, true);

      await User.findByIdAndUpdate(user._id, { isActive: false });

      const blockedLogin = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email: 'authflow@lostlink.edu', password },
      });
      assert.equal(blockedLogin.status, 403);

      const blockedMe = await apiRequest('/api/auth/me', { token });
      assert.equal(blockedMe.status, 403);
    });

    it('F3: Dashboard stats reflect real DB counts for reports, notifications, and messages', async () => {
      const owner = await registerViaApi({ email: 'dashowner@lostlink.edu' });
      const peer = await registerViaApi({ email: 'dashpeer@lostlink.edu' });

      await apiRequest('/api/reports', {
        method: 'POST',
        token: owner.token,
        body: {
          type: 'lost',
          title: 'Dash Lost Watch',
          description: 'Lost at stadium',
          category: 'Accessories',
          location: 'Sports Ground',
          dateOccurred: new Date().toISOString(),
        },
      });
      const foundRep = await apiRequest('/api/reports', {
        method: 'POST',
        token: owner.token,
        body: {
          type: 'found',
          title: 'Dash Found Bottle',
          description: 'Found in Cafeteria',
          category: 'Other',
          location: 'Cafeteria',
          dateOccurred: new Date().toISOString(),
        },
      });
      const recRep = await apiRequest('/api/reports', {
        method: 'POST',
        token: owner.token,
        body: {
          type: 'lost',
          title: 'Dash Recovered ID',
          description: 'ID card',
          category: 'ID & Keys',
          location: 'Admin Desk',
          dateOccurred: new Date().toISOString(),
        },
      });
      await apiRequest(`/api/reports/${recRep.body.report._id}/status`, {
        method: 'PATCH',
        token: owner.token,
        body: { status: 'recovered' },
      });

      // Trigger both a claim notification and a message notification + open message
      await apiRequest(`/api/reports/${foundRep.body.report._id}/claims`, {
        method: 'POST',
        token: peer.token,
        body: { note: 'Blue insulated steel bottle' },
      });
      await apiRequest('/api/messages', {
        method: 'POST',
        token: peer.token,
        body: {
          reportId: foundRep.body.report._id,
          message: 'Can I pick this up at 3 PM?',
        },
      });

      const dash = await apiRequest('/api/reports/dashboard', { token: owner.token });
      assert.equal(dash.status, 200);
      assert.equal(dash.body.personal.myLostCount, 2);
      assert.equal(dash.body.personal.myFoundCount, 1);
      assert.equal(dash.body.personal.myRecoveredCount, 1);
      assert.equal(dash.body.personal.unreadNotificationsCount, 2);
      assert.equal(dash.body.personal.unreadMessagesCount, 1);
      assert.equal(dash.body.community.openLostCount, 1);
      assert.equal(dash.body.community.openFoundCount, 1);
      assert.equal(dash.body.community.recoveredTotalCount, 1);
    });

    it('F4 & F5: Report Lost/Found with real multipart PNG upload, 400 on invalid MIME, and image preservation on edit', async () => {
      const user = await registerViaApi({ email: 'mediauser@lostlink.edu' });

      // Invalid MIME upload -> HTTP 400
      const badForm = new FormData();
      badForm.append('type', 'lost');
      badForm.append('title', 'Invalid Upload');
      badForm.append('description', 'Should fail');
      badForm.append('category', 'Electronics');
      badForm.append('location', 'Library');
      badForm.append('dateOccurred', new Date().toISOString());
      badForm.append('image', new Blob(['plain text'], { type: 'text/plain' }), 'bad.txt');

      const badRes = await apiRequest('/api/reports', {
        method: 'POST',
        token: user.token,
        body: badForm,
      });
      assert.equal(badRes.status, 400);

      // Report Lost with valid PNG upload
      const lostForm = new FormData();
      lostForm.append('type', 'lost');
      lostForm.append('title', 'Sony Headphones');
      lostForm.append('description', 'Black over-ear');
      lostForm.append('category', 'Electronics');
      lostForm.append('location', 'Library 2nd Floor');
      lostForm.append('dateOccurred', new Date().toISOString());
      lostForm.append('image', new Blob([TINY_PNG_BUFFER], { type: 'image/png' }), 'lost.png');

      const lostRes = await apiRequest('/api/reports', {
        method: 'POST',
        token: user.token,
        body: lostForm,
      });
      assert.equal(lostRes.status, 201);
      const lostImage = lostRes.body.report.image;
      assert.ok(lostImage.startsWith('/uploads/'));
      uploadedFiles.push(lostImage);

      const imgFetch = await fetch(`${apiBaseUrl}${lostImage}`);
      assert.equal(imgFetch.status, 200);
      const imgBytes = Buffer.from(await imgFetch.arrayBuffer());
      assert.ok(imgBytes.length > 0);

      // Report Found with valid PNG upload
      const foundForm = new FormData();
      foundForm.append('type', 'found');
      foundForm.append('title', 'Lab Keychain');
      foundForm.append('description', 'Silver key ring');
      foundForm.append('category', 'ID & Keys');
      foundForm.append('location', 'Chemistry Block');
      foundForm.append('dateOccurred', new Date().toISOString());
      foundForm.append('image', new Blob([TINY_PNG_BUFFER], { type: 'image/png' }), 'found.png');

      const foundRes = await apiRequest('/api/reports', {
        method: 'POST',
        token: user.token,
        body: foundForm,
      });
      assert.equal(foundRes.status, 201);
      const foundImage = foundRes.body.report.image;
      assert.ok(foundImage.startsWith('/uploads/'));
      uploadedFiles.push(foundImage);

      // Edit report without a new image (and empty imageUrl) preserves existing /uploads/... image
      const editRes = await apiRequest(`/api/reports/${foundRes.body.report._id}`, {
        method: 'PUT',
        token: user.token,
        body: {
          title: 'Lab Keychain Updated',
          description: 'Silver key ring with blue tag',
          imageUrl: '',
        },
      });
      assert.equal(editRes.status, 200);
      assert.equal(editRes.body.report.title, 'Lab Keychain Updated');
      assert.equal(editRes.body.report.image, foundImage);
    });

    it('F6: Search & filter by name (with regex metacharacters), category, location, and status', async () => {
      const user = await registerViaApi({ email: 'filteruser@lostlink.edu' });

      await apiRequest('/api/reports', {
        method: 'POST',
        token: user.token,
        body: {
          type: 'lost',
          title: 'Calculator [test]+ (FX)',
          description: 'Scientific calc',
          category: 'Electronics',
          location: 'Block [A]* Room 2',
          dateOccurred: new Date().toISOString(),
        },
      });
      await apiRequest('/api/reports', {
        method: 'POST',
        token: user.token,
        body: {
          type: 'lost',
          title: 'Physics Textbook',
          description: 'Hardcover',
          category: 'Books',
          location: 'Main Library',
          dateOccurred: new Date().toISOString(),
        },
      });

      const query = new URLSearchParams({
        type: 'lost',
        search: '[test]',
        category: 'Electronics',
        location: 'Block [A]*',
        status: 'open',
      });
      const res = await apiRequest(`/api/reports?${query.toString()}`, { token: user.token });
      assert.equal(res.status, 200);
      assert.equal(res.body.reports.length, 1);
      assert.equal(res.body.reports[0].title, 'Calculator [test]+ (FX)');
    });

    it('F7 & F8 & F9: Item details, claim privacy, owner contact messaging without email leak, recovery & reopen', async () => {
      const owner = await registerViaApi({
        name: 'Item Owner',
        email: 'private-owner@lostlink.edu',
      });
      const claimantA = await registerViaApi({
        name: 'Claimant Alpha',
        email: 'claimant-alpha@lostlink.edu',
      });
      const claimantB = await registerViaApi({
        name: 'Claimant Beta',
        email: 'claimant-beta@lostlink.edu',
      });

      const created = await apiRequest('/api/reports', {
        method: 'POST',
        token: owner.token,
        body: {
          type: 'found',
          title: 'Black Leather Wallet',
          description: 'Found near Auditorium',
          category: 'Accessories',
          location: 'Auditorium Lobby',
          dateOccurred: new Date().toISOString(),
          contactPreference: 'platform',
        },
      });
      assert.equal(created.status, 201);
      const reportId = created.body.report._id;

      // Two users submit claims
      await apiRequest(`/api/reports/${reportId}/claims`, {
        method: 'POST',
        token: claimantA.token,
        body: { note: 'Secret note A: metro card inside' },
      });
      await apiRequest(`/api/reports/${reportId}/claims`, {
        method: 'POST',
        token: claimantB.token,
        body: { note: 'Secret note B: library slip inside' },
      });

      // F7: Claim privacy — Claimant A only sees their own claim, never Claimant B's note or emails
      const detailA = await apiRequest(`/api/reports/${reportId}`, { token: claimantA.token });
      assert.equal(detailA.status, 200);
      assert.equal(detailA.body.report.title, 'Black Leather Wallet');
      assert.equal(detailA.body.report.reporter.email, undefined);
      assert.equal(detailA.body.report.claims.length, 1);
      assert.equal(detailA.body.report.claims[0].note, 'Secret note A: metro card inside');
      assert.equal(detailA.body.report.claims[0].claimant.email, undefined);

      // F8: Contact owner -> owner views thread & replies -> email never leaked
      const sentMsg = await apiRequest('/api/messages', {
        method: 'POST',
        token: claimantA.token,
        body: {
          reportId,
          subject: 'Wallet pickup check',
          message: 'Could we meet at the Auditorium security desk?',
        },
      });
      assert.equal(sentMsg.status, 201);
      assert.equal(sentMsg.body.contactMessage.sender.email, undefined);
      assert.equal(sentMsg.body.contactMessage.recipient.email, undefined);
      const messageId = sentMsg.body.contactMessage._id;

      const ownerThread = await apiRequest(`/api/messages/report/${reportId}`, {
        token: owner.token,
      });
      assert.equal(ownerThread.status, 200);
      assert.equal(ownerThread.body.messages.length, 1);
      assert.equal(ownerThread.body.messages[0].sender.email, undefined);
      assert.equal(ownerThread.body.messages[0].recipient.email, undefined);

      const replyRes = await apiRequest(`/api/messages/${messageId}/reply`, {
        method: 'PATCH',
        token: owner.token,
        body: { reply: 'Yes, meet at 4 PM with your ID.' },
      });
      assert.equal(replyRes.status, 200);
      assert.equal(replyRes.body.contactMessage.status, 'replied');
      assert.equal(replyRes.body.contactMessage.reply, 'Yes, meet at 4 PM with your ID.');
      assert.equal(replyRes.body.contactMessage.sender.email, undefined);
      assert.equal(replyRes.body.contactMessage.recipient.email, undefined);

      // F9: Mark as Recovered with recoveryNote -> Reopen clears recoveredAt/recoveredBy -> Claim submit & approve
      const markRec = await apiRequest(`/api/reports/${reportId}/status`, {
        method: 'PATCH',
        token: owner.token,
        body: { status: 'recovered', recoveryNote: 'Returned at security desk' },
      });
      assert.equal(markRec.status, 200);
      assert.equal(markRec.body.report.status, 'recovered');
      assert.equal(markRec.body.report.recoveryNote, 'Returned at security desk');
      assert.ok(markRec.body.report.recoveredAt);

      const reopen = await apiRequest(`/api/reports/${reportId}/status`, {
        method: 'PATCH',
        token: owner.token,
        body: { status: 'open' },
      });
      assert.equal(reopen.status, 200);
      assert.equal(reopen.body.report.status, 'open');
      assert.equal(reopen.body.report.recoveredAt, null);
      assert.equal(reopen.body.report.recoveredBy, null);

      const newClaim = await apiRequest(`/api/reports/${reportId}/claims`, {
        method: 'POST',
        token: claimantA.token,
        body: { note: 'Confirmed photo ID match' },
      });
      assert.equal(newClaim.status, 201);
      assert.equal(newClaim.body.report.status, 'claimed');
      const approvedClaimId = newClaim.body.report.claims.at(-1)._id;

      const approve = await apiRequest(
        `/api/reports/${reportId}/claims/${approvedClaimId}`,
        {
          method: 'PUT',
          token: owner.token,
          body: { action: 'approved' },
        }
      );
      assert.equal(approve.status, 200);
      assert.equal(approve.body.report.status, 'recovered');
      assert.ok(approve.body.report.recoveredAt);
      assert.equal(approve.body.report.recoveredBy._id, claimantA.user._id);
    });

    it('F10: User profile management updates bio, department, campusLocation, phone while preserving isActive', async () => {
      const member = await registerViaApi({ email: 'profile@lostlink.edu' });

      const upd = await apiRequest('/api/account/profile', {
        method: 'PUT',
        token: member.token,
        body: {
          bio: 'Available in CS Block 9am-5pm',
          department: 'Computer Science',
          campusLocation: 'South Wing',
          phone: '+91 91234 56789',
        },
      });
      assert.equal(upd.status, 200);
      assert.equal(upd.body.user.bio, 'Available in CS Block 9am-5pm');
      assert.equal(upd.body.user.department, 'Computer Science');
      assert.equal(upd.body.user.campusLocation, 'South Wing');
      assert.equal(upd.body.user.phone, '+91 91234 56789');
      assert.equal(upd.body.user.isActive, true);

      const me = await apiRequest('/api/auth/me', { token: member.token });
      assert.equal(me.status, 200);
      assert.equal(me.body.user.bio, 'Available in CS Block 9am-5pm');
      assert.equal(me.body.user.department, 'Computer Science');
      assert.equal(me.body.user.isActive, true);
    });

    it('F11 & F12: Admin management, last-admin guard, deterministic user cleanup, and notifications lifecycle', async () => {
      const admin = await createAdminInDb({ email: 'chief-admin@lostlink.edu' });
      const reporter = await registerViaApi({
        name: 'Reporter User',
        email: 'notif-reporter@lostlink.edu',
      });
      const claimant = await registerViaApi({
        name: 'Claimant User',
        email: 'notif-claimant@lostlink.edu',
      });

      // Last-active-admin guard blocks self-demotion and self-suspension
      const selfDemote = await apiRequest(`/api/admin/users/${admin.user._id}`, {
        method: 'PATCH',
        token: admin.token,
        body: { role: 'member' },
      });
      assert.equal(selfDemote.status, 400);

      // Overview & users list
      const ov = await apiRequest('/api/admin/overview', { token: admin.token });
      assert.equal(ov.status, 200);
      assert.equal(ov.body.stats.totalUsers, 3);

      const usersList = await apiRequest('/api/admin/users', { token: admin.token });
      assert.equal(usersList.status, 200);
      assert.equal(usersList.body.users.length, 3);

      // Create report + claim + message to generate notifications
      const repRes = await apiRequest('/api/reports', {
        method: 'POST',
        token: reporter.token,
        body: {
          type: 'lost',
          title: 'Admin Tracked Tablet',
          description: 'Lost in Lecture Hall',
          category: 'Electronics',
          location: 'Hall 1',
          dateOccurred: new Date().toISOString(),
        },
      });
      const reportId = repRes.body.report._id;

      await apiRequest(`/api/reports/${reportId}/claims`, {
        method: 'POST',
        token: claimant.token,
        body: { note: 'Turned in to security' },
      });
      await apiRequest('/api/messages', {
        method: 'POST',
        token: claimant.token,
        body: { reportId, message: 'Left at Hall 1 desk' },
      });

      // Admin views reports & updates status with adminNote -> triggers admin notifications
      const adminReports = await apiRequest('/api/admin/reports', { token: admin.token });
      assert.equal(adminReports.status, 200);
      assert.equal(adminReports.body.reports.length, 1);

      const adminUpd = await apiRequest(`/api/admin/reports/${reportId}/status`, {
        method: 'PATCH',
        token: admin.token,
        body: { status: 'recovered', adminNote: 'Verified at Security Office' },
      });
      assert.equal(adminUpd.status, 200);
      assert.equal(adminUpd.body.report.adminNote, 'Verified at Security Office');

      // F12: Reporter received notifications from claim, message, and admin status update
      const notifs = await apiRequest('/api/notifications', { token: reporter.token });
      assert.equal(notifs.status, 200);
      assert.equal(notifs.body.unreadCount, 3);
      const types = new Set(notifs.body.notifications.map((n) => n.type));
      assert.ok(types.has('claim'));
      assert.ok(types.has('message'));
      assert.ok(types.has('admin'));

      const firstId = notifs.body.notifications[0]._id;
      const markOne = await apiRequest(`/api/notifications/${firstId}/read`, {
        method: 'PATCH',
        token: reporter.token,
      });
      assert.equal(markOne.status, 200);
      assert.equal(markOne.body.unreadCount, 2);

      const markAll = await apiRequest('/api/notifications/read-all', {
        method: 'PATCH',
        token: reporter.token,
      });
      assert.equal(markAll.status, 200);
      assert.equal(markAll.body.unreadCount, 0);

      const delNotif = await apiRequest(`/api/notifications/${firstId}`, {
        method: 'DELETE',
        token: reporter.token,
      });
      assert.equal(delNotif.status, 200);

      // Admin suspends & deletes claimant -> deterministically pulls dangling claim
      const suspendClaimant = await apiRequest(`/api/admin/users/${claimant.user._id}`, {
        method: 'PATCH',
        token: admin.token,
        body: { isActive: false },
      });
      assert.equal(suspendClaimant.status, 200);
      assert.equal(suspendClaimant.body.user.isActive, false);

      const delClaimant = await apiRequest(`/api/admin/users/${claimant.user._id}`, {
        method: 'DELETE',
        token: admin.token,
      });
      assert.equal(delClaimant.status, 200);

      const repAfterUserDel = await Report.findById(reportId);
      assert.equal(repAfterUserDel.claims.length, 0);
    });
  });

  describe('Part B: Headless Browser UI & Responsiveness Verification (Edge CDP)', () => {
    let uiServer;
    let uiBaseUrl;
    let browser;
    let seededReportId;
    let adminCreds;

    before(async () => {
      assert.ok(
        fs.existsSync(path.join(clientDistDir, 'index.html')),
        'client/dist/index.html must exist before running browser acceptance checks'
      );

      await clearAcceptanceCollections();

      // Seed isolated acceptance DB with real data for UI rendering
      const admin = await createAdminInDb({
        name: 'UI Admin',
        email: 'ui-admin@lostlink.edu',
        password: 'admin123',
        department: 'Administration',
        bio: 'Campus Lost & Found Coordinator',
      });
      adminCreds = { email: 'ui-admin@lostlink.edu', password: 'admin123' };

      const member = await registerViaApi({
        name: 'UI Member',
        email: 'ui-member@lostlink.edu',
      });

      const uploadForm = new FormData();
      uploadForm.append('type', 'lost');
      uploadForm.append('title', 'UI Blue Campus Backpack');
      uploadForm.append('description', 'Lost near Central Library reading room.');
      uploadForm.append('category', 'Bags');
      uploadForm.append('location', 'Central Library');
      uploadForm.append('dateOccurred', new Date().toISOString());
      uploadForm.append(
        'image',
        new Blob([TINY_PNG_BUFFER], { type: 'image/png' }),
        'ui-backpack.png'
      );

      const repRes = await apiRequest('/api/reports', {
        method: 'POST',
        token: admin.token,
        body: uploadForm,
      });
      assert.equal(repRes.status, 201);
      seededReportId = repRes.body.report._id;
      uploadedFiles.push(repRes.body.report.image);

      await apiRequest('/api/messages', {
        method: 'POST',
        token: member.token,
        body: {
          reportId: seededReportId,
          subject: 'Backpack found near stairs',
          message: 'Is there a keychain attached?',
        },
      });

      await Product.create({
        title: 'LostLink Campus Lanyard',
        description: 'Blue & white woven lanyard',
        category: 'Accessories',
        price: 99,
        stock: 10,
        seller: admin.user._id,
      });

      uiServer = await startFrontendProxyServer(apiPort);
      uiBaseUrl = uiServer.baseUrl;
      browser = await launchHeadlessBrowser();
    });

    after(async () => {
      if (browser) await browser.close();
      if (uiServer) await new Promise((r) => uiServer.server.close(r));
    });

    it('renders public, auth, and all workspace/admin routes across desktop (1440x900) and mobile (390x844) with zero errors or overflow', async () => {
      if (!browser) {
        assert.fail('Headless Edge/Chrome binary not found on this machine.');
      }

      const { cdp } = browser;
      const consoleErrors = [];
      const pageErrors = [];
      const failedRequests = [];

      // Intercept any hardcoded VITE_API_URL (http://localhost:5000/*) calls in client/dist
      // and route them to our isolated acceptance API server on apiPort.
      await cdp.send('Fetch.enable', {
        patterns: [{ urlPattern: 'http://localhost:5000/*' }],
      });
      cdp.on('Fetch.requestPaused', async (params) => {
        try {
          const parsedUrl = new URL(params.request.url);
          const targetUrl = `${apiBaseUrl}${parsedUrl.pathname}${parsedUrl.search}`;
          const reqHeaders = { ...(params.request.headers || {}) };
          delete reqHeaders.Host;
          delete reqHeaders.host;

          let bodyBuf;
          if (params.request.postData) {
            bodyBuf = Buffer.from(params.request.postData, 'utf8');
          }

          const upstreamRes = await fetch(targetUrl, {
            method: params.request.method,
            headers: reqHeaders,
            body:
              params.request.method === 'GET' || params.request.method === 'HEAD'
                ? undefined
                : bodyBuf,
          });
          const resBuf = Buffer.from(await upstreamRes.arrayBuffer());
          const responseHeaders = [];
          upstreamRes.headers.forEach((value, name) => {
            if (name.toLowerCase() !== 'transfer-encoding') {
              responseHeaders.push({ name, value });
            }
          });

          await cdp.send('Fetch.fulfillRequest', {
            requestId: params.requestId,
            responseCode: upstreamRes.status,
            responseHeaders,
            body: resBuf.toString('base64'),
          });
        } catch (err) {
          try {
            await cdp.send('Fetch.failRequest', {
              requestId: params.requestId,
              errorReason: 'Failed',
            });
          } catch {
            // Ignore cleanup errors
          }
          failedRequests.push(`CDP proxy error: ${err.message}`);
        }
      });

      cdp.on('Runtime.consoleAPICalled', (params) => {
        if (params.type === 'error') {
          consoleErrors.push(
            params.args?.map((a) => a.value || a.description || '').join(' ') || 'console.error'
          );
        }
      });
      cdp.on('Runtime.exceptionThrown', (params) => {
        pageErrors.push(
          params.exceptionDetails?.exception?.description ||
            params.exceptionDetails?.text ||
            'Uncaught page exception'
        );
      });
      cdp.on('Network.responseReceived', (params) => {
        const { url, status } = params.response || {};
        if (
          url &&
          (url.startsWith(uiBaseUrl) || url.startsWith('http://localhost:5000')) &&
          status >= 400
        ) {
          failedRequests.push(`${status} ${url}`);
        }
      });

      const navigateAndWait = async (routePath, expectedText) => {
        await cdp.send('Page.navigate', { url: `${uiBaseUrl}${routePath}` });
        const deadline = Date.now() + 10000;
        while (Date.now() < deadline) {
          const state = await cdp.evaluate(`(() => {
            const text = document.body?.innerText || '';
            const ready = document.readyState === 'complete';
            return { ready, textLen: text.trim().length, hasExpected: ${
              expectedText ? `text.includes(${JSON.stringify(expectedText)})` : 'true'
            } };
          })()`);
          if (state?.ready && state.textLen > 20 && state.hasExpected) {
            await new Promise((r) => setTimeout(r, 250));
            return;
          }
          await new Promise((r) => setTimeout(r, 150));
        }
        const fallbackText = await cdp.evaluate('document.body?.innerText || ""');
        assert.fail(
          `Timed out waiting for route ${routePath} (expected: ${expectedText}). Body: ${fallbackText.slice(
            0,
            300
          )}`
        );
      };

      const setViewport = async (width, height) => {
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: width < 768,
        });
      };

      // 1. Desktop Landing Page (/) + Blue/White Theme + Public Navbar & Footer
      await setViewport(1440, 900);
      await navigateAndWait('/', 'UI Blue Campus Backpack');
      const landingCheck = await cdp.evaluate(`(() => {
        const nav = document.querySelector('nav.navbar');
        const footer = document.querySelector('footer.ll-footer');
        const hero = document.querySelector('.ll-hero');
        const bodyText = document.body.innerText;
        const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
        return {
          hasNav: Boolean(nav),
          hasFooter: Boolean(footer),
          hasHero: Boolean(hero),
          hasBackpack: bodyText.includes('UI Blue Campus Backpack'),
          overflow,
        };
      })()`);
      assert.equal(landingCheck.hasNav, true, 'Landing page missing Bootstrap navbar');
      assert.equal(landingCheck.hasFooter, true, 'Landing page missing footer');
      assert.equal(landingCheck.hasHero, true, 'Landing page missing hero section');
      assert.equal(landingCheck.hasBackpack, true, 'Landing page missing live MongoDB report');
      assert.equal(landingCheck.overflow, false, 'Landing page horizontal overflow on desktop');

      // 2. Real UI Login on /login -> navigates to /dashboard
      await navigateAndWait('/login', 'Sign in to LostLink');
      await cdp.evaluate(`(() => {
        const setVal = (el, val) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        setVal(document.querySelector('input[type="email"]'), ${JSON.stringify(adminCreds.email)});
        setVal(document.querySelector('input[type="password"]'), ${JSON.stringify(adminCreds.password)});
        document.querySelector('form button[type="submit"]').click();
      })()`);

      const loginDeadline = Date.now() + 10000;
      let loggedIn = false;
      while (Date.now() < loginDeadline) {
        const check = await cdp.evaluate(
          '({ path: location.pathname, hasToken: Boolean(localStorage.getItem("lostlink_token")), text: document.body.innerText })'
        );
        if (check?.path === '/dashboard' && check.hasToken && check.text.includes('Welcome back')) {
          loggedIn = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 150));
      }
      assert.equal(loggedIn, true, 'UI login did not redirect to /dashboard with persisted token');

      // 3. Check all authenticated routes across Desktop (1440x900) and Mobile (390x844)
      const routesToVerify = [
        { path: '/dashboard', expected: 'Active Lost Reports' },
        { path: '/lost-items', expected: 'UI Blue Campus Backpack' },
        { path: '/report-lost', expected: 'Report a Lost Item' },
        { path: `/reports/${seededReportId}`, expected: 'UI Blue Campus Backpack' },
        { path: '/messages', expected: 'Backpack found near stairs' },
        { path: '/notifications', expected: 'Notifications' },
        { path: '/account', expected: 'Profile & Account Management' },
        { path: '/admin', expected: 'Admin Dashboard' },
      ];

      for (const vp of [
        { name: 'desktop', width: 1440, height: 900 },
        { name: 'mobile', width: 390, height: 844 },
      ]) {
        await setViewport(vp.width, vp.height);

        // Verify landing page on mobile as well
        if (vp.name === 'mobile') {
          await navigateAndWait('/', 'UI Blue Campus Backpack');
          const mobLand = await cdp.evaluate(
            'document.documentElement.scrollWidth <= window.innerWidth + 1'
          );
          assert.equal(mobLand, true, 'Landing page horizontal overflow on mobile');
        }

        for (const route of routesToVerify) {
          await navigateAndWait(route.path, route.expected);
          const layout = await cdp.evaluate(`(() => {
            const navbar = document.querySelector('.top-navbar');
            const sidebar = document.querySelector('aside.sidebar');
            const footer = document.querySelector('footer.ll-footer');
            const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
            const bg = getComputedStyle(document.body).backgroundColor;
            return {
              hasNavbar: Boolean(navbar),
              hasSidebar: Boolean(sidebar),
              hasFooter: Boolean(footer),
              overflow,
              scrollWidth: document.documentElement.scrollWidth,
              innerWidth: window.innerWidth,
              bg,
            };
          })()`);
          assert.equal(layout.hasNavbar, true, `${route.path} (${vp.name}) missing navbar`);
          assert.equal(layout.hasSidebar, true, `${route.path} (${vp.name}) missing sidebar`);
          assert.equal(layout.hasFooter, true, `${route.path} (${vp.name}) missing footer`);
          assert.equal(
            layout.overflow,
            false,
            `${route.path} (${vp.name}) horizontal overflow: scrollWidth=${layout.scrollWidth} > innerWidth=${layout.innerWidth}`
          );
        }
      }

      assert.deepEqual(consoleErrors, [], `Browser console errors: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Uncaught page errors: ${pageErrors.join('; ')}`);
      assert.deepEqual(failedRequests, [], `Failed HTTP requests: ${failedRequests.join('; ')}`);
    });
  });
});
