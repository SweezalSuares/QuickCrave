# QuickCrave

**Your break. Your bite. Your time.**

QuickCrave is a full-stack **MERN** (MongoDB, Express.js, React, Node.js — implemented strictly in JavaScript `.js` files) campus dining pre-order, kitchen batching, and live QR pickup platform designed for Students, Faculty, Campus Vendors, and Campus Operations Admins.

---

## Tech Stack

- **Frontend:** React 19 (`.js`), Vite, Tailwind CSS v4, Motion (`motion/react`), Chart.js (`react-chartjs-2`), Lucide Icons, Socket.IO Client
- **Backend:** Node.js, Express.js (`server.js`), Socket.IO, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `qrcode`
- **Database:** MongoDB via Mongoose (`server/models/index.js`), with automatic embedded `mongodb-memory-server` fallback and atomic snapshot persistence (`data/quickcrave-store.json`) so registered shops, menus, and orders survive server restarts and page reloads
- **AI Assistance:** `@google/genai` (with deterministic campus heuristic fallback when `GEMINI_API_KEY` is not provided)

---

## How to Run the Application

### Prerequisites
- **Node.js** v20+ (`npm` included)
- **MongoDB** (optional — if `MONGODB_URI` or local `mongodb://127.0.0.1:27017/quickcrave` is unavailable, QuickCrave automatically starts an embedded MongoDB server and persists data locally in `data/quickcrave-store.json`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables (Optional for Local Dev)
Copy `.env.example` to `.env` and fill in values if desired:
```bash
cp .env.example .env
```
| Variable | Purpose | Default / Dev Behavior |
| --- | --- | --- |
| `MONGODB_URI` | External MongoDB Atlas / local connection string | Tries `127.0.0.1:27017`, else launches embedded MongoDB + `data/quickcrave-store.json` |
| `JWT_SECRET` | Secret key for signing 7-day JWT auth tokens | Automatically generated & persisted in `data/.jwt-secret` |
| `GEMINI_API_KEY` | Google Gemini API key for the built-in AI Assistant | Falls back to live campus context-aware helper |
| `APP_URL` | Hosted application URL | `http://localhost:3000` |
| `SMTP_SERVICE` | Optional Nodemailer service name, such as `gmail` | SMTP delivery disabled when not configured |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | Custom SMTP server settings | Used when `SMTP_SERVICE` is blank |
| `SMTP_USER` / `SMTP_PASS` | SMTP account or app credentials | Required for email delivery |
| `EMAIL_FROM` | Sender name and address | Defaults to `SMTP_USER` |

### Gmail / Google Workspace Email Verification Setup

For Inbox delivery with `QuickCrave@campus.in`:

1. Use a Google Workspace account for `QuickCrave@campus.in`, or verify that address as a send-as alias in Gmail.
2. Enable two-step verification for the account.
3. Create a Gmail app password.
4. Set these values in `.env`:

```env
APP_URL="http://localhost:3000"
SMTP_SERVICE="gmail"
SMTP_USER="QuickCrave@campus.in"
SMTP_PASS="<your Google app password>"
EMAIL_FROM="QuickCrave <QuickCrave@campus.in>"
```

5. Restart the server with `npm start`.

Do not commit `.env` or place the app password in chat. Gmail Inbox placement also requires correct SPF, DKIM, and DMARC records for `campus.in`. Domain DNS configuration cannot be handled by the application.

### 3. Start the Development Server
Runs Express, Socket.IO, MongoDB initialization, and Vite dev middleware together on **port 3000**:
```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

### 4. Production Build & Start
```bash
npm run build
npm start
```

### 5. Lint Check
```bash
npm run lint
```

---

## Default Account

The app keeps one pre-seeded Campus Admin account. Demo student and faculty accounts are not created.

| Role | Name | Email | Capabilities |
| --- | --- | --- | --- |
| **Admin** | Campus Ops Admin | `admin@campus.edu` | Manage shops, daily economy pricing, campus analytics, users & exports |

Student and faculty accounts must register. A verification link is sent to the registered email address and must be opened before login.

---

## Features Overview

### 1. Landing Page & Interactive Experience
- **5-Second Branded Reload Animation:** Smooth animated QuickCrave entry screen on page load/reload.
- **Sticky Scrolling Navigation Bar & Cursor Effects:** Floating navbar follows scroll, paired with a cursor-reactive ambient glow and spring hover card lift animations.
- **Hero Showcase & Fill-Your-Bowl Game:** Toggle between the **Chef's Gourmet Bowl** showcase and the interactive **Fill Your Bowl** builder where users tap ingredients with sound feedback to preview calories, prep time, and pricing.
- **Fresh From Campus Counters:** Visual menu gallery showcasing Grilled Club Sandwich, Crispy Gourmet Burger, Masala Cheese Maggi, and Cold Brew Iced Coffee.
- **Theme, Audio & AI Assistant:** Light/Dark theme toggle, sound chime toggle for ready alerts, and an interactive floating AI Assistant accessible across guest and signed-in views.

### 2. Student & Faculty Portals
- **Shop-First Menu Browsing:** View registered campus vendor shops with optional shop logos, live wait times, crowd rush meters, and category/veg/search filters.
- **Daily Economy Price Transparency:** Automatically reflects active daily economy pricing with strikethrough original base prices when adjusted.
- **10-Minute Slot Pre-Ordering & Group Orders:** Reserve upcoming break slots, customize dishes, start or join a shared `GRP-XXXX` group order, and pay via UPI, Card, or Campus Wallet.
- **Live Order Tracking & QR Pickup:** Real-time 4-stage progress bar (`Scheduled -> In Queue -> Cooking -> Ready`), live countdown timer, ready sound chimes, and scannable QR pickup token modal.
- **Order History & Quick Reorder:** Filter past orders by **All**, **Pending / Active**, **Done**, and **Cancelled** with live counts, search, dish ratings, and 1-click reorder.
- **Personal Order Analytics:** Highlights **Favorite Food**, **My Highest Order** (with gold chart bar & table highlight), and **Breakfast / Lunch / Dinner / Beverages** category breakdowns.

### 3. Vendor Shop Portal (`1 Account = 1 Shop`)
- **Priority Prep Queue & Batching:** Orders ranked by slot urgency, prep time, and AI batch grouping; progress items through `Queued -> Cooking -> Ready -> Collected` with automated delay buffer controls.
- **Counter QR Scanner / Token Verifier:** Verify student/faculty pickup QR tokens or group codes at the counter.
- **Order History Filters:** Track Pending, Done, and Cancelled orders with counts and token search.
- **Menu CRUD & Stock Controls:** Add, edit, or delete shop dishes with custom image URLs/uploads, veg tags, prep times, stock limits, and active Daily Economy pricing indicators.
- **Perishable Inventory & Shop Analytics:** Monitor ingredient reorder thresholds plus shop-specific revenue, net profit estimates, top-ordered dishes, and Breakfast/Lunch/Dinner/Beverages charts.

### 4. Campus Admin Portal
- **Daily Economy Pricing Section:** Set a daily economic adjustment (`-50%` to `+100%` or quick presets like Student Relief, Supply Inflation, Peak Cost), preview live impact, and update prices across **all dishes in all registered vendor shops** simultaneously with one click—or reset back to baseline prices at any time—with full update history tracking and live Socket.IO notifications.
- **Vendor Shop Registration (with Optional Logo):** Register new vendor shops under campus canteens with counter codes, slot capacity, optional custom logo upload/URL, and vendor owner login credentials. Shops persist permanently until deleted by the admin.
- **Scoped Shop & Campus Analytics:** Switch between **All Shops Overall** and any specific vendor shop to inspect gross revenue, net profit, top ordered dish, highest single order, and mealtime (Breakfast / Lunch / Dinner / Beverages) performance charts.
- **Break Windows, Live Orders, Users & Exports:** Add campus canteens and break windows, monitor/clear live order queues, activate/deactivate users or assign roles (`Student`, `Faculty`, `Vendor`, `Admin`), and export campus reports in **CSV** or **JSON**.

---

## Project Structure

```text
├── server.js                  # Express + Socket.IO server, REST APIs & background slot scheduler
├── server/
│   ├── db.js                  # MongoDB connection, seeding & atomic snapshot persistence
│   ├── ml.js                  # Demand forecasting, congestion, batching & AI assistant logic
│   └── models/index.js        # Mongoose schemas (Users, Vendors, MenuItems, Orders, Economy, etc.)
├── src/
│   ├── App.js                 # Root router, auth state, Socket.IO sync & theme/sound state
│   ├── components/
│   │   ├── LandingPage.js     # Hero, Fill-Your-Bowl game, food showcase & portal cards
│   │   ├── AuthView.js        # Student, Faculty & Admin login/registration views
│   │   ├── StudentPortal.js   # Student & Faculty ordering, QR pickup, history & analytics
│   │   ├── VendorPortal.js    # Vendor kitchen queue, QR verify, menu CRUD & shop analytics
│   │   ├── AdminPortal.js     # Admin ops, Daily Economy pricing, vendor registry & analytics
│   │   ├── AiAssistant.js     # Context-aware floating AI dining & ops helper
│   │   └── QuickCraveLogo.js  # Brand emblem & 5-second reload splash animation
│   └── lib/
│       ├── api.js             # Authenticated fetch helper & Socket.IO client
│       ├── analytics.js       # Shared Breakfast/Lunch/Dinner/Beverages analytics aggregator
│       └── sound.js           # Web Audio ready chimes & bowl drop sounds
└── vite.config.js             # Vite + React + Tailwind CSS v4 configuration
```
