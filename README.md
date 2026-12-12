# LostLink — Lost & Found Management System (MERN + Bootstrap 5)

**LostLink** is a modern, full-stack **Lost and Found Management System** built with **React.js (Vite)**, **Bootstrap 5 & Bootstrap Icons**, **HTML/CSS**, **Node.js**, **Express.js**, and **MongoDB (Mongoose)**. It connects a responsive Blue & White frontend with a RESTful Express API and real MongoDB persistence for reporting lost or found items, uploading photos, verifying recovery claims, messaging item owners, receiving notifications, managing user profiles, administering users/reports, and browsing the preserved Campus Mart marketplace.

---

## Tech Stack

- **Frontend**: React 18 (`react-router-dom`), Vite, Bootstrap 5 (`bootstrap`), Bootstrap Icons (`bootstrap-icons`), Lucide React (`lucide-react`), Axios, HTML5 & CSS3
- **Backend**: Node.js (ESM), Express.js, Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Multer (`multer` for image uploads), CORS, Morgan
- **Database**: MongoDB (Local `mongodb://127.0.0.1:27017/lostlink`, MongoDB Atlas, or TLS-secured MongoDB)
- **Testing**: Node.js built-in test runner (`node --test`) + Supertest against an isolated `lostlink_test` database

---

## Implemented Features

### Core Lost & Found Features
1. **Modern Responsive Landing Page (`/`)**: Public Blue & White landing page displaying live non-PII community statistics (`Open Lost`, `Open Found`, `Recovered`, `Campus Store`) and recent item previews from `GET /api/reports/public-summary`.
2. **User Registration, Login & Logout (`/register`, `/login`)**: Secure JWT authentication with `bcryptjs` password hashing, active-account enforcement (`isActive`), and React Router `ProtectedRoute` / `PublicOnlyRoute` / `AdminRoute` guards.
3. **User Dashboard with Live Statistics (`/dashboard`)**: Community-wide and personal counters (lost/found reports, recoveries, unread notifications, unread messages, products, orders, cart items) plus recent activity feeds.
4. **Report Lost Items with Image Upload (`/report-lost`)**: Dedicated form with title, category, location, date occurred, optional reward (`₹`), identifying verification details, contact preference, and `multipart/form-data` image upload with preview.
5. **Report Found Items with Image Upload (`/report-found`)**: Dedicated form to post found belongings with photo upload (`server/uploads/`), verification prompt, and campus location details.
6. **Search & Filter Items (`/lost-items`, `/found-items`)**: Search by item name/description and filter by category, campus location, status (`open`, `claimed`, `recovered`), and sort order.
7. **Complete Item Details View (`/reports/:id`)**: Full item description, photo, location, date, reward, verification prompt, status badge, claim history (redacted for non-owners), and owner edit/delete controls.
8. **Contact Item Owners (`/reports/:id`, `/messages`)**: Send direct in-app inquiries (`ContactMessage`) to item reporters and manage conversations with inline replies in the Messages inbox.
9. **Claims & Mark as Recovered (`/reports/:id`)**: Community members submit verification claims on open reports; owners can approve/reject claims or directly mark items as `Recovered` (with optional recovery note) or reopen them.
10. **User Profile & Account Management (`/account`, `/profile`, `/settings`)**: Update profile fields (`name`, `email`, `phone`, `campusLocation`, `department`, `bio`), change password, manage tokenized payment methods, and toggle persistent user settings.
11. **Admin Dashboard (`/admin`)**: Role-protected administrative console to view platform overview stats, search/filter users, promote/demote roles, suspend/activate or delete users (with last-active-admin protection), and moderate/update/delete reports.
12. **Notifications & Report Status Updates (`/notifications` & Navbar Bell)**: Persistent MongoDB notifications (`Notification`) triggered automatically on new claims, claim resolutions, status updates, incoming messages/replies, and admin actions—with live unread count, mark-read, mark-all-read, and delete controls.

### Preserved Campus Mart Marketplace
- **Campus Store (`/products`, `/products/:id`)**: Search, filter, create, edit, and delete campus listings across `Electronics`, `Stationery`, `Books`, `Bags`, `Clothing`, `Accessories`, `ID & Keys`, `Sports Gear`, and `Other`.
- **MongoDB-Backed Cart & Orders (`/cart`)**: Persistent shopping cart, quantity updates, checkout using saved masked/tokenized payment methods, automatic stock deduction, and order history.

---

## Project Structure

```text
├── client/                              # React + Vite + Bootstrap 5 frontend
│   ├── public/images/                   # Category SVG fallbacks & seeded product/report images
│   ├── src/
│   │   ├── api/client.js                # Axios client & upload URL helpers
│   │   ├── components/
│   │   │   ├── AdminRoute.jsx           # Admin-only route guard
│   │   │   ├── AppNavbar.jsx            # Sticky Blue & White navbar (search, bell, profile menu)
│   │   │   ├── Footer.jsx               # Public & workspace footer
│   │   │   ├── ProductFormModal.jsx     # Create/edit marketplace product modal
│   │   │   ├── ProtectedRoute.jsx       # Authenticated route guard
│   │   │   ├── ReportFormModal.jsx      # Edit report modal with image preservation
│   │   │   ├── SidebarLayout.jsx        # Responsive collapsible sidebar + navbar + footer shell
│   │   │   └── SmartImage.jsx           # Image loader with category SVG fallback
│   │   ├── context/
│   │   │   ├── AuthContext.jsx          # JWT & user state
│   │   │   ├── CartContext.jsx          # Persistent cart state
│   │   │   └── NotificationContext.jsx  # Live notifications & unread count polling/actions
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx          # Public landing page (/)
│   │   │   ├── LoginPage.jsx            # Login (/login)
│   │   │   ├── RegisterPage.jsx         # Registration (/register)
│   │   │   ├── HomePage.jsx             # Authenticated dashboard (/dashboard)
│   │   │   ├── ReportsPage.jsx          # Lost & Found search/filter (/lost-items, /found-items)
│   │   │   ├── ReportCreatePage.jsx     # Report Lost / Post Found (/report-lost, /report-found)
│   │   │   ├── ReportDetailPage.jsx     # Details, claims, recovery, owner contact (/reports/:id)
│   │   │   ├── MyListingsPage.jsx       # User's reports, claims & products (/my-listings)
│   │   │   ├── MessagesPage.jsx         # Owner contact inbox & replies (/messages)
│   │   │   ├── NotificationsPage.jsx    # Notifications center (/notifications)
│   │   │   ├── AdminDashboardPage.jsx   # Admin users & reports console (/admin)
│   │   │   ├── AccountPage.jsx          # Profile, password & payment methods (/account, /profile)
│   │   │   ├── SettingsPage.jsx         # Notification & UI preferences (/settings)
│   │   │   ├── ProductsPage.jsx         # Campus Store (/products)
│   │   │   ├── ProductDetailPage.jsx    # Product detail & add-to-cart (/products/:id)
│   │   │   └── CartPage.jsx             # Cart, checkout & orders (/cart)
│   │   ├── utils/formatters.js          # Currency (INR), dates & category helpers
│   │   ├── App.jsx                      # Application routes
│   │   ├── index.css                    # Blue & White theme styles + Bootstrap 5 overrides
│   │   └── main.jsx                     # Bootstrap CSS/Icons/JS + app mount
│   ├── .env.example
│   ├── package.json
│   ├── vercel.json                      # SPA rewrite rules for Vercel
│   └── vite.config.js                   # Vite dev server (port 5173) & /api + /uploads proxy
├── server/                              # Node.js + Express + Mongoose backend
│   ├── config/db.js                     # MongoDB connection (supports optional TLS CA cert)
│   ├── controllers/
│   │   ├── accountController.js         # Profile, password, settings, payment methods
│   │   ├── adminController.js           # Admin overview, user management, report moderation
│   │   ├── authController.js            # Register, login, current user
│   │   ├── cartController.js            # Cart CRUD
│   │   ├── messageController.js         # ContactMessage send, inbox, thread & reply
│   │   ├── notificationController.js    # Notifications list, read, read-all, delete
│   │   ├── orderController.js           # Checkout & order history
│   │   ├── productController.js         # Marketplace products CRUD
│   │   └── reportController.js          # Public summary, dashboard, reports, claims & recovery
│   ├── middleware/
│   │   ├── authMiddleware.js            # protect (JWT + active check) & adminOnly
│   │   ├── errorMiddleware.js           # 404 & Multer/Express JSON error handler
│   │   └── uploadMiddleware.js          # Multer disk storage (5 MB, jpeg/png/webp/gif)
│   ├── models/
│   │   ├── Cart.js
│   │   ├── ContactMessage.js
│   │   ├── Notification.js
│   │   ├── Order.js
│   │   ├── Product.js
│   │   ├── Report.js
│   │   └── User.js
│   ├── routes/
│   │   ├── accountRoutes.js
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── cartRoutes.js
│   │   ├── messageRoutes.js
│   │   ├── notificationRoutes.js
│   │   ├── orderRoutes.js
│   │   ├── productRoutes.js
│   │   └── reportRoutes.js
│   ├── tests/api.test.js                # Unit & real-MongoDB integration tests
│   ├── utils/
│   │   ├── generateToken.js             # JWT generator
│   │   └── seed.js                      # Database seeder
│   ├── .env.example
│   ├── app.js                           # Express app & route mounting
│   ├── package.json
│   └── server.js                        # Entry point (port 5000)
├── render.yaml                          # Render deployment blueprint
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested with Node.js `v22.14.0`)
- **npm** v9+ (tested with `v10.9.2`)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/lostlink`) or a MongoDB Atlas / TLS-enabled connection URI

> **Windows PowerShell Note**: On Windows PowerShell, invoke `npm.cmd` (for example `npm.cmd install`, `npm.cmd run seed`, `npm.cmd test`, `npm.cmd run build`) or run `node` directly so script exit codes propagate reliably.

---

## Environment Variables

### Backend (`server/.env`)
Create `server/.env` from `server/.env.example`:

| Variable | Description | Default / Example |
|---|---|---|
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | Runtime environment (`development` \| `production` \| `test`) | `development` |
| `MONGODB_URI` | MongoDB connection URI | `mongodb://127.0.0.1:27017/lostlink` |
| `MONGODB_TLS_CA_PATH` | Optional CA certificate path for TLS-enabled MongoDB clusters | `./certs/ca.pem` |
| `JWT_SECRET` | Secret key for signing JWTs | `replace_with_a_strong_random_64_char_secret` |
| `JWT_EXPIRES_IN` | JWT token expiration lifetime | `7d` |
| `CLIENT_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |

### Frontend (`client/.env`)
Create `client/.env` from `client/.env.example`:

| Variable | Description | Default / Example |
|---|---|---|
| `VITE_API_URL` | Backend API base URL (no trailing slash) | `http://localhost:5000` |

---

## Installation, Seeding & Running Locally

### 1. Install Dependencies & Configure Environment

**Backend (`server/`)**:
```bash
cd server
cp .env.example .env
# Edit .env if using MongoDB Atlas or a custom JWT_SECRET
npm install
```

*(On Windows PowerShell, use `Copy-Item .env.example .env` and `npm.cmd install`.)*

**Frontend (`client/`)**:
```bash
cd client
cp .env.example .env
# VITE_API_URL=http://localhost:5000
npm install
```

### 2. Seed the Database (Recommended)

From the `server/` directory, populate sample users, 12 campus products, 6 lost/found reports, contact messages, and notifications:

```bash
cd server
npm run seed
# Windows PowerShell:
npm.cmd run seed
```

#### Seeded Demo Accounts (`server/utils/seed.js`)
| Role | Name | Email | Password |
|---|---|---|---|
| **Admin** | Campus Admin | `admin@lostlink.edu` | `admin123` |
| **Member** | Aarav Sharma | `aarav@lostlink.edu` | `password123` |
| **Member** | Ananya Iyer | `ananya@lostlink.edu` | `password123` |

### 3. Start Development Servers

Run the backend and frontend in separate terminals:

**Terminal 1 — Backend API (port `5000`)**:
```bash
cd server
npm run dev
# Or without watch mode:
npm start
```

**Terminal 2 — Frontend Vite App (port `5173`)**:
```bash
cd client
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Testing & Production Build

### Run Backend API & MongoDB Integration Tests
Tests run against an isolated database (`TEST_MONGODB_URI` or `mongodb://127.0.0.1:27017/lostlink_test`), leaving your `lostlink` development database untouched:

```bash
cd server
node --test tests/api.test.js
# Or:
npm test
# Windows PowerShell:
npm.cmd test
```

### Build Frontend for Production
```bash
cd client
npm run build
# Windows PowerShell:
npm.cmd run build
```

The production bundle is output to `client/dist/`. To preview the production build on port `5173` (matching `CLIENT_URL=http://localhost:5173`):
```bash
cd client
npx vite preview --port 5173
```

---

## REST API Summary

### Health & Public
- `GET /api/health` — API health check
- `GET /api/reports/public-summary` — Public landing page statistics and non-PII recent report previews

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new member account (`201`)
- `POST /api/auth/login` — Authenticate and receive JWT (`403` if suspended)
- `GET /api/auth/me` — Fetch current authenticated user *(protected)*

### Account & Settings (`/api/account`, *protected*)
- `PUT /api/account/profile` — Update `name`, `email`, `phone`, `campusLocation`, `bio`, `department`
- `PUT /api/account/password` — Verify current password and update password
- `PUT /api/account/settings` — Update email/recovery alerts, phone visibility, and compact layout preferences
- `GET / POST /api/account/payment-methods` — List or add masked/tokenized card or UPI methods
- `PUT /api/account/payment-methods/:methodId/default` — Set default payment method
- `DELETE /api/account/payment-methods/:methodId` — Remove payment method

### Lost & Found Reports (`/api/reports`, *protected*)
- `GET /api/reports/dashboard` — Community & personal dashboard statistics and recent items
- `GET /api/reports/mine` — Reports authored by or claimed by the current user
- `GET /api/reports` — List/search/filter reports (`type`, `category`, `status`, `search`, `location`, `sort`)
- `POST /api/reports` — Create lost/found report (`multipart/form-data`, `image` field up to 5 MB)
- `GET /api/reports/:id` — Get full report details (redacts other users' claims for non-owners/non-admins)
- `PUT /api/reports/:id` — Edit report (`multipart/form-data`, preserves existing image unless replaced or `removeImage=true`)
- `PATCH /api/reports/:id/status` — Owner transitions status (`open`, `claimed`, `recovered` with optional `recoveryNote`)
- `POST /api/reports/:id/claims` — Submit verification claim (`open` -> `claimed`) + notify reporter
- `PUT /api/reports/:id/claims/:claimId` — Owner approves (`recovered`) or rejects claim + notify claimant
- `DELETE /api/reports/:id` — Owner deletes report and cleans up related messages/notifications

### Owner Contact & Messaging (`/api/messages`, *protected*)
- `POST /api/messages` — Send inquiry regarding a report to its reporter (or reply as reporter to a claimant/inquirer) + notify recipient
- `GET /api/messages/mine` — Fetch `received` and `sent` messages
- `GET /api/messages/report/:reportId` — Fetch report-scoped message thread for participating users
- `PATCH /api/messages/:id/reply` — Recipient replies to an inquiry + notify sender

### Notifications (`/api/notifications`, *protected*)
- `GET /api/notifications` — List notifications (`?unreadOnly=true|false`) and `unreadCount`
- `PATCH /api/notifications/read-all` — Mark all notifications as read
- `PATCH /api/notifications/:id/read` — Mark single notification as read
- `DELETE /api/notifications/:id` — Delete notification

### Admin Console (`/api/admin`, *protected + `adminOnly`*)
- `GET /api/admin/overview` — Platform-wide counts (users, reports, claims, products, orders, messages)
- `GET /api/admin/users` — Search and filter users (`search`, `role`, `isActive`)
- `PATCH /api/admin/users/:id` — Update `role` (`member` | `admin`) or `isActive` (prevents self-lockout and last-active-admin removal)
- `DELETE /api/admin/users/:id` — Delete user and clean up owned resources & claim references
- `GET /api/admin/reports` — Search and filter all reports
- `PATCH /api/admin/reports/:id/status` — Update report status (`open` | `claimed` | `recovered`) with optional `adminNote` + notify reporter & claimants
- `DELETE /api/admin/reports/:id` — Delete report and notify reporter

### Campus Mart Marketplace (`/api/products`, `/api/cart`, `/api/orders`, *protected*)
- `GET / POST /api/products`, `GET /api/products/mine`, `GET / PUT / DELETE /api/products/:id` — Marketplace CRUD with search/filter and image upload
- `GET / POST / DELETE /api/cart`, `PUT / DELETE /api/cart/:productId`, `POST /api/cart/checkout` — Persistent cart and checkout
- `GET / POST /api/orders` — View order history or place order from cart

---

## Deployment Guide (MongoDB + Render + Vercel)

1. **Database (MongoDB Atlas / Managed MongoDB)**: Provision a database, allow outbound access from your host, and copy `MONGODB_URI` (plus set `MONGODB_TLS_CA_PATH` if custom TLS CA verification is required).
2. **Backend on Render**: Deploy using `render.yaml` (`rootDir: server`, `buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/health`) and configure `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL`.
3. **Frontend on Vercel**: Import the repo with Root Directory `client`, Framework Preset **Vite** (`npm run build`, output `dist`), and set `VITE_API_URL=https://<your-render-url>`. `client/vercel.json` handles React Router SPA rewrites.

> **Note on Production Image Uploads**: Render's free tier uses an ephemeral filesystem for `server/uploads/`. Mount a Persistent Disk or supply external image URLs for long-term upload persistence in production.
