# CoffeeShop POS

A responsive point-of-sale web app for a coffee shop: billing with GST, PDF receipts, products and
stock, orders, sales reports, and a read-only AI assistant powered by Google Gemini. Built with React
and Node.js, data in MongoDB Atlas, hosted on Vercel.

The shop name, logo, address and GST rate are set in the app under **Settings**.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [MongoDB Atlas setup](#mongodb-atlas-setup)
- [Gemini setup](#gemini-setup)
- [Deploy to Vercel](#deploy-to-vercel)
- [Scripts and tests](#scripts-and-tests)
- [API reference](#api-reference)
- [AI assistant](#ai-assistant)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

## Features

| Area | What it does |
| --- | --- |
| Dashboard | Today's revenue, orders, average order value, payment split, 14-day sales chart, best sellers, recent orders, stock alerts |
| Billing | Product grid with search and categories, cart, flat or % discount, GST, Cash/UPI/Card with change due, hold and resume orders |
| Receipts | 80 mm receipt: view, print, download PDF (with the ₹ sign), CGST/SGST split |
| Products | Add, edit, delete (with confirmation), price, category, image URL, stock, availability |
| Orders | Search, filter by status and date, status changes (Pending, In Progress, Ready, Completed, Cancelled) with history |
| Reports | Today, Yesterday, Last 7 days, Last 30 days or a custom range; revenue chart, top products, payments, order history |
| AI assistant | Answers questions about menu, prices, bills, orders, sales and stock from live data; refuses everything else |
| Settings | Shop details, GST %, receipt message, your profile and password |
| Roles | **Admin**: everything. **Cashier**: billing, orders (no cancelling), read-only products, reports and settings |

Money rules:

- The server calculates every bill from database prices. Prices sent by the browser are ignored.
- Amounts are calculated in paise (whole numbers) so totals never drift.
- Invoice numbers are unique and sequential per month (`INV-202612-0001`).
- A double-click or network retry cannot create a second order: each checkout carries an idempotency key.
- Stock is reserved atomically, so two tills cannot sell the last item twice.
- Cancelled orders are refunded, restocked and left out of all revenue figures.

## Tech stack

- **Frontend:** React 19 + Vite, Tailwind CSS 4, React Router, Lucide icons, Recharts, jsPDF
- **Backend:** Node.js (20.12+) serverless function on Vercel (`api/index.js`) with a small REST router
- **Database:** MongoDB Atlas with Mongoose
- **AI:** Google Gemini through the official `@google/genai` SDK (a Flash model)
- **Auth:** JWT (12-hour sessions), bcrypt password hashes, admin and cashier roles

## Project structure

```
api/index.js          The single Vercel serverless function; all /api/* requests go here
server/
  app.js              Routes, error handling, database connection
  routes/             auth, products, orders, reports, settings, ai, health
  services/           orderService (billing, stock, invoices), reportService, aiService
  models/             Product, Order, User, Settings, Counter (Mongoose)
  ai/                 guard (topic check), context (read-only data), gemini (client), prompt (checks)
  lib/                auth, validation, rate limits, time zones, HTTP helpers
shared/               Bill calculation and constants used by both browser and server
src/                  React app: pages, components, hooks, context
scripts/              seed, check:ai (live Gemini check), smoke (deployed-site check)
tests/                Unit tests (AI) and end-to-end API tests
vercel.json           Build, function, rewrite and header settings for Vercel
```

All API routes share one function. This keeps the app inside the Vercel Hobby plan's function limit,
and lets warm requests reuse one database connection.

## Run it locally

You need **Node.js 20.12 or newer** (22 recommended), a **MongoDB Atlas** database (free tier is fine) and, for the
assistant, a **Gemini API key**.

1. Clone the repository and install packages:
   ```bash
   git clone https://github.com/sudharshaaaaa-byte/Coffee-billing-software.git
   ```
   ```bash
   cd Coffee-billing-software
   ```
   ```bash
   npm install
   ```
2. Create your `.env` from the example (on Windows PowerShell use `copy` instead of `cp`):
   ```bash
   cp .env.example .env
   ```
   Fill in the values (see [Environment variables](#environment-variables)). Never commit `.env`;
   it is already in `.gitignore`.
3. Load the starter menu, staff accounts and 30 days of sample orders:
   ```bash
   npm run seed
   ```
   This creates `admin@coffeeshop.local` and `cashier@coffeeshop.local`. Their passwords are the
   `SEED_ADMIN_PASSWORD` and `SEED_CASHIER_PASSWORD` values in `.env`. If those are empty, the
   script generates passwords and prints them once. Running it again is safe: it doesn't add
   duplicates. `npm run seed -- --reset` clears products, orders and settings, keeps the staff
   accounts, and loads the sample data again.
4. Start the app (the API runs inside the same dev server):
   ```bash
   npm run dev
   ```
   Open http://localhost:5173 and sign in.
5. Optional: check the AI connection.
   ```bash
   npm run check:ai
   ```

Change the seeded passwords after the first sign-in: **Settings → Your profile**.

## Environment variables

All of these are **server-only**. Never give them a `VITE_` prefix: Vite copies `VITE_` variables
into the browser code, where anyone can read them.

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | Atlas connection string including the database name, e.g. `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/coffee_shop?retryWrites=true&w=majority` |
| `JWT_SECRET` | Yes | At least 32 random characters. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `GEMINI_API_KEY` | For the assistant | Google AI Studio key. Without it, the rest of the app works and the assistant shows "not configured" |
| `GEMINI_MODEL` | No | Gemini Flash model id. Default `gemini-3.5-flash`. `npm run check:ai` lists the models your key can use |
| `SEED_ADMIN_PASSWORD` | No | Admin password for `npm run seed` (8+ characters). Local only |
| `SEED_CASHIER_PASSWORD` | No | Cashier password for `npm run seed`. Local only |
| `VITE_API_BASE_URL` | No | Leave empty. The app calls `/api` on the same site |

On Vercel you only need `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY` and `GEMINI_MODEL`.
Changing `JWT_SECRET` signs everyone out.

## MongoDB Atlas setup

1. Create a free account at https://www.mongodb.com/cloud/atlas and create a free **M0** cluster.
   Pick the region closest to your shop (for India, Mumbai).
2. **Database Access** → Add New Database User → password authentication. Give it
   "Read and write to any database". Avoid special characters like `@ : / ?` in the password, or
   URL-encode them in the connection string.
3. **Network Access** → Add IP Address → **Allow access from anywhere** (`0.0.0.0/0`). Vercel's
   servers have no fixed IP addresses, so this is needed for the deployed app; the database
   password still protects it.
4. **Database** → Connect → Drivers → copy the connection string. Replace `<password>`, and add
   the database name `coffee_shop` before the `?`:
   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/coffee_shop?retryWrites=true&w=majority
   ```
5. Put it in `.env` as `MONGODB_URI`, then run `npm run seed`.

The app creates its collections and indexes itself.

## Gemini setup

1. Go to https://aistudio.google.com/apikey and create an API key (the free tier is enough for a
   shop).
2. Put it in `.env`:
   ```
   GEMINI_API_KEY=your-key
   GEMINI_MODEL=gemini-3.5-flash
   ```
3. Run `npm run check:ai`. It checks the key, lists the Flash models your key can use, sends a test
   prompt, and asks the assistant four questions against your database. If the model isn't
   available to your account, it tries the others and tells you which value to use.

Google retires older models (for example, `gemini-2.5-flash` is closed to new users). If the
assistant reports "The configured AI model is unavailable", run `npm run check:ai` and update
`GEMINI_MODEL`.

## Deploy to Vercel

1. Push the code to GitHub (already done if you cloned this repository).
2. Sign in at https://vercel.com with GitHub → **Add New… → Project** → import the repository.
3. Vercel detects Vite. Leave the build settings as they are (`vercel.json` sets them: build
   `npm run build`, output `dist`).
4. Open **Environment Variables** and add, for Production (and Preview if you use it):
   - `MONGODB_URI`
   - `JWT_SECRET` (a new random value, not the one from your laptop)
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` = `gemini-3.5-flash`
5. Click **Deploy**. When it finishes, open the site URL and sign in.
6. Check the deployment from your computer (read-only; it changes nothing):
   ```bash
   npm run smoke -- https://your-app.vercel.app
   ```
   It checks the server settings, page routing, security headers, that no secrets are in the
   browser code, sign-in, every main API and both AI behaviours.

Later pushes to `main` deploy automatically. After changing an environment variable, redeploy
(**Deployments → … → Redeploy**) for it to take effect.

Tips:

- **Region:** functions run in Washington, D.C. (`iad1`) by default. If your Atlas cluster is in
  Mumbai, set **Settings → Functions → Function Region** to Mumbai (`bom1`) so database calls are
  faster.
- **Timeouts:** `vercel.json` allows the API function 30 seconds, enough for a slow first Gemini
  reply (the app itself stops waiting for Gemini after 25 seconds).

## Scripts and tests

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with the API at http://localhost:5173 |
| `npm run build` | Production build into `dist/` |
| `npm run lint` | Lint with oxlint |
| `npm run seed` | Load sample data (`-- --reset` to start over) |
| `npm test` | Unit tests for the AI topic check, answer checks and Gemini client (no key or database needed) |
| `npm run test:api` | End-to-end API tests: start `npm run dev` first. **Use a test database**: they create orders and products |
| `npm run check:ai` | Live Gemini check using your `.env` |
| `npm run smoke -- <url>` | Read-only check of a deployed site |

## API reference

Base path `/api`. Requests and responses are JSON.

Responses:

- Success: `{ "success": true, "data": ... }`
- Error: `{ "success": false, "error": { "message": "...", "details": [...] } }`

Error responses never include stack traces or server details.

Authentication: send `Authorization: Bearer <token>` (from `/auth/login`). Roles: **any** = admin or
cashier; **admin** = admin only.

Status codes:

| Code | Meaning |
| --- | --- |
| 400 | Invalid input |
| 401 | Not signed in, or session expired |
| 403 | Wrong role |
| 404 | Not found |
| 409 | Conflict (duplicate name, not enough stock, invalid status change) |
| 429 | Too many requests |
| 503 | Database or AI unavailable or not configured |

### Health and auth

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| GET | `/health` | public | `{status, time, config:{database, auth, ai}}` (true/false only, never values) |
| POST | `/auth/login` | public | Body `{email, password}` → `{token, user}`. 8 failed attempts per email, or 30 per IP, in 15 minutes locks sign-in for 15 minutes |
| GET | `/auth/me` | any | Current user |
| PATCH | `/auth/me` | any | Body `{name?}` and/or `{currentPassword, newPassword}` (new password 8+ characters) |

### Products

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| GET | `/products` | any | Query `category`, `search`, `available=true` |
| GET | `/products/:id` | any | |
| POST | `/products` | admin | Body below; 201 |
| PUT | `/products/:id` | admin | Any subset of the fields |
| DELETE | `/products/:id` | admin | Past orders keep their own copy of name and price |

Product body:

- **Required:** `name` (unique, up to 80 characters), `price` (0.01–100000, 2 decimals), `category`, `stockQuantity` (whole number, 0 or more).
- **Optional:** `description` (up to 500 characters), `image` (http/https URL), `availability` (true/false).
- **Categories:** Coffee, Hot Beverages, Cold Drinks, Snacks, Desserts, Combos.

### Orders

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| GET | `/orders` | any | Query `status`, `search` (invoice number), `date` or `from`/`to` (YYYY-MM-DD, shop time zone), `limit` (up to 200), `page` → `{items, total, page, limit, statusCounts}` |
| GET | `/orders/:id` | any | |
| POST | `/orders` | any | Checkout; see below. 201 when created, 200 when the same `idempotencyKey` is sent again (returns the original order) |
| PATCH | `/orders/:id/status` | any | Body `{status}`. Only admins can set `Cancelled` |

Checkout body. The server looks up prices and calculates every amount:

```json
{
  "idempotencyKey": "6f1c2e8a-3b0d-4c5e-9f1a-2b3c4d5e6f70",
  "items": [{ "productId": "665f...", "quantity": 2 }],
  "discountType": "percent",
  "discountValue": 10,
  "orderType": "Dine In",
  "payment": { "method": "Cash", "amountReceived": 500 }
}
```

- `discountType`: `amount` (₹) or `percent`.
- `orderType`: `Dine In` or `Takeaway`.
- Payment `method`: `Cash` (needs `amountReceived` of at least the total), `UPI` or `Card` (optional `reference`).
- Limits: up to 50 different items, quantities 1–100.

Status changes allowed:

| From | Can move to |
| --- | --- |
| Pending | In Progress, Ready, Completed, Cancelled |
| In Progress | Ready, Completed, Cancelled |
| Ready | Completed, Cancelled |
| Completed, Cancelled | Nothing (final) |

Cancelling marks the payment Refunded and puts the stock back.

### Reports

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| GET | `/reports/dashboard` | any | Today's summary, payments, best sellers (7 days), 14-day series, recent orders, stock counts, open orders |
| GET | `/reports/sales` | any | Query `range` = `today`, `yesterday`, `7d`, `30d`, or `custom` with `from`, `to` (up to 366 days) → `{range, summary, payments, dailySales, topProducts, history}` |
| GET | `/reports/top-products` | any | Same ranges plus `limit` (up to 50) |

Days follow the shop's time zone (Asia/Kolkata). Revenue excludes cancelled orders.

### Settings

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| GET | `/settings` | any | Shop settings |
| PUT | `/settings` | admin | Any of the fields below |

Settings fields:

- `shopName`
- `logo` (URL)
- `address`
- `phone`
- `gstin` (15 characters)
- `currency` (`INR`)
- `taxPercentage` (0–28)
- `receiptFooter`

A new GST rate applies to the next bill.

### AI

| Method | Path | Role | Notes |
| --- | --- | --- | --- |
| POST | `/ai/chat` | any | Body `{messages:[{role:"user"\|"assistant", content}]}`, last message is the question (up to 500 characters) → `{reply, type}` |

The reply `type` is one of:

| Type | Meaning |
| --- | --- |
| `answer` | Answered from shop data |
| `rejected` | Off-topic, or a request to change data |
| `canned` | Greeting or thanks |
| `unverified` | The answer could not be checked against shop data, so it was withheld |

Limits: 12 questions a minute and 300 a day per user.

## AI assistant

The assistant answers questions like "What are today's total sales?", "How many orders are pending?",
"What is the total for three Cappuccinos with 10% off?" or "Which products are low in stock?".

How it stays safe and accurate, in layers:

1. **Topic check on the server, before Gemini is called.** Questions not about this shop get:
   > I'm CoffeeShop AI. I can only assist with coffee shop-related questions, including menu, billing, orders, sales and inventory.

   So do attempts to override its rules, ask for keys or settings, or run database commands.
   Requests to change data ("cancel order…", "delete…") get a short read-only explanation pointing
   to the right page.
2. **Read-only data.** Fixed queries pick the data each question needs (menu, billing rules,
   orders, sales periods, stock). Nothing the user or the model writes becomes a database query,
   and the assistant cannot create, change or delete anything.
3. **Gemini answers from that data only**, with the CoffeeShop AI system instructions. Bill quotes
   are calculated by the same billing engine as checkout; the model only repeats the figures.
4. **Answer check after Gemini replies.**
   - Every ₹ amount must exist in the shop data. If one doesn't, Gemini gets one stricter retry,
     and after that the answer is withheld.
   - Replies that show raw data, code or system details are blocked.
   - Earlier assistant messages sent from the browser are never passed back to the model.

The Gemini key is used only inside the serverless function. The browser talks to `/api/ai/chat`,
never to Google.

## Security

| Area | How it's handled |
| --- | --- |
| Secrets | Only in `.env` (git-ignored) or Vercel environment variables; nothing secret has a `VITE_` prefix. `npm run smoke` checks the deployed browser code for leaks |
| Passwords | bcrypt hashes; generic sign-in errors; equal timing for unknown emails; failed-attempt lockouts |
| Access | Every business endpoint needs a valid JWT; admin-only actions are checked on the server; deactivated users are refused |
| Input | All requests validated (types, ranges, lengths, ObjectIds); regex input escaped; bodies limited to 1 MB |
| Money | Totals always recalculated on the server; idempotent checkout; atomic stock updates |
| Errors | No stack traces or internal messages in responses |
| AI | Topic check, read-only data, answer check, per-user rate limits; the AI is read-only |
| Headers | `nosniff`, `X-Frame-Options: DENY`, referrer and permissions policies; API responses are never cached |

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm install` fails with ENOENT | You are in the wrong folder. `cd` into the folder that contains `package.json` |
| "Found another Vite dev process" | A dev server is already running. Stop it (Ctrl+C in its terminal) or end that process |
| Seed or app: IP not whitelisted / server selection timeout | Add `0.0.0.0/0` (or your IP for local only) in Atlas → Network Access |
| "Database is not configured" | `MONGODB_URI` is missing (in `.env`, or in Vercel's variables, then redeploy) |
| Can't sign in | Use `admin@coffeeshop.local` and the `SEED_ADMIN_PASSWORD` from `.env`. After 8 wrong tries wait 15 minutes |
| Signed out after deploying | `JWT_SECRET` changed; sign in again |
| Assistant: "not configured" | Set `GEMINI_API_KEY` and redeploy |
| Assistant: "model is unavailable" | Run `npm run check:ai` and set `GEMINI_MODEL` to a model it reports working |
| Assistant: "busy or its quota is used up" | Gemini free-tier limit reached; wait a minute, or check your quota in Google AI Studio |
| Product images missing | Image URLs must be public http(s) links; a placeholder shows when one fails to load |

## Known limitations

- Rate limits are kept in each serverless instance's memory. They slow down abuse but are not a
  global quota.
- Changing a password does not sign out sessions that are already open on other devices; they stay
  valid until they expire (12 hours). Changing `JWT_SECRET` signs everyone out.
- Staff accounts are created by `npm run seed`; there is no screen for adding more users yet.
- The app is online-only: billing needs the internet connection to the server.
- One shop per deployment; no multi-branch support.
