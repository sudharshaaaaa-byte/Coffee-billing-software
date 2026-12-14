// Seeds MongoDB with settings, menu products, staff accounts and 30 days of sample orders.
//
//   npm run seed            add whatever is missing (safe to re-run; never overwrites)
//   npm run seed -- --reset wipe products, orders, counters and settings first (keeps users)
//
// Staff passwords come from SEED_ADMIN_PASSWORD / SEED_CASHIER_PASSWORD, or are generated
// and printed once. Reads MONGODB_URI from .env.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../server/lib/db.js';
import { Product } from '../server/models/Product.js';
import { Order } from '../server/models/Order.js';
import { User } from '../server/models/User.js';
import { Settings } from '../server/models/Settings.js';
import { Counter } from '../server/models/Counter.js';
import { zonedYmd } from '../server/lib/time.js';
import { computeBill } from '../shared/billing.js';
import { SAMPLE_PRODUCTS, SAMPLE_SETTINGS } from '../src/data/sample.js';

try {
  process.loadEnvFile?.('.env');
} catch {
  /* no .env file: rely on real environment variables */
}

const RESET = process.argv.includes('--reset');
const log = (...a) => console.log('  ', ...a);

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

async function seedSettings() {
  if (await Settings.exists({ key: 'shop' })) return log('settings: already present');
  const { shopName, logo, address, phone, gstin, currency, taxPercentage, receiptFooter } = SAMPLE_SETTINGS;
  await Settings.create({ key: 'shop', shopName, logo, address, phone, gstin, currency, taxPercentage, receiptFooter, timezone: 'Asia/Kolkata' });
  log('settings: created');
}

async function seedProducts() {
  if ((await Product.estimatedDocumentCount()) > 0) return log('products: already present');
  await Product.create(SAMPLE_PRODUCTS.map(({ _id, ...p }) => p));
  log(`products: created ${SAMPLE_PRODUCTS.length}`);
}

async function seedUsers() {
  const accounts = [
    { name: 'Admin', email: 'admin@coffeeshop.local', role: 'admin', env: 'SEED_ADMIN_PASSWORD' },
    { name: 'Asha', email: 'cashier@coffeeshop.local', role: 'cashier', env: 'SEED_CASHIER_PASSWORD' },
  ];
  for (const a of accounts) {
    if (await User.exists({ email: a.email })) {
      log(`user ${a.email}: already present`);
      continue;
    }
    const fromEnv = process.env[a.env];
    if (fromEnv && fromEnv.length < 8) throw new Error(`${a.env} must be at least 8 characters`);
    const password = fromEnv || crypto.randomBytes(9).toString('base64url');
    await User.create({ name: a.name, email: a.email, role: a.role, passwordHash: await bcrypt.hash(password, 10) });
    log(`user ${a.email} (${a.role}): created` + (fromEnv ? ` with the password from ${a.env}` : `, password: ${password}   <- save this now, it is not shown again`));
  }
}

async function seedOrders(timezone, taxPercentage) {
  if ((await Order.estimatedDocumentCount()) > 0) return log('orders: already present');
  const products = await Product.find({ availability: true }).lean();
  const admin = await User.findOne({ role: 'admin' }).lean();
  const cashier = (await User.findOne({ role: 'cashier' }).lean()) || admin;
  const rand = rng(7);
  const now = new Date();
  const drafts = [];
  for (let day = 29; day >= 0; day--) {
    const count = 4 + Math.floor(rand() * 7);
    for (let k = 0; k < count; k++) {
      const at = new Date(now.getTime() - day * 864e5);
      // Spread across 08:00-20:00 shop time (IST is UTC+5:30).
      at.setUTCHours(2, 30, 0, 0);
      at.setTime(at.getTime() + Math.floor(rand() * 12 * 3600e3));
      if (at > now) at.setTime(now.getTime() - (count - k) * 7 * 60e3);
      const chosen = new Map();
      const lines = 1 + Math.floor(rand() * 3);
      for (let l = 0; l < lines; l++) {
        const p = products[Math.floor(rand() * products.length)];
        chosen.set(String(p._id), { product: p, quantity: (chosen.get(String(p._id))?.quantity ?? 0) + 1 + Math.floor(rand() * 2) });
      }
      const items = [...chosen.values()];
      const discountValue = rand() < 0.15 ? 10 : 0;
      const bill = computeBill(items.map((i) => ({ price: i.product.price, quantity: i.quantity })), { discountType: 'percent', discountValue, taxPercentage });
      const r = rand();
      const status = day === 0 ? ['Pending', 'In Progress', 'Ready', 'Completed', 'Completed'][Math.floor(r * 5)] : r < 0.05 ? 'Cancelled' : 'Completed';
      const method = ['Cash', 'UPI', 'UPI', 'Card'][Math.floor(rand() * 4)];
      const actor = rand() < 0.6 ? cashier : admin;
      const amountReceived = method === 'Cash' ? Math.ceil(bill.total / 100) * 100 : bill.total;
      drafts.push({
        at,
        doc: {
          items: items.map((i, idx) => ({ productId: i.product._id, name: i.product.name, unitPrice: i.product.price, quantity: i.quantity, lineTotal: bill.lineTotals[idx] })),
          subtotal: bill.subtotal,
          discountType: 'percent',
          discountValue,
          discount: bill.discount,
          taxPercentage: bill.taxPercentage,
          taxAmount: bill.taxAmount,
          total: bill.total,
          paymentMethod: method,
          paymentStatus: status === 'Cancelled' ? 'Refunded' : 'Paid',
          amountReceived,
          changeDue: Math.round((amountReceived - bill.total) * 100) / 100,
          paidAt: at,
          orderStatus: status,
          orderType: rand() < 0.65 ? 'Dine In' : 'Takeaway',
          createdBy: { id: actor._id, name: actor.name },
          statusHistory: [{ status, at, by: { id: actor._id, name: actor.name } }],
          createdAt: at,
          updatedAt: at,
        },
      });
    }
  }
  drafts.sort((a, b) => a.at - b.at);
  const seq = new Map();
  const docs = drafts.map(({ at, doc }) => {
    const period = zonedYmd(at, timezone).slice(0, 7).replace('-', '');
    const n = (seq.get(period) ?? 0) + 1;
    seq.set(period, n);
    return { ...doc, orderNumber: `INV-${period}-${String(n).padStart(4, '0')}` };
  });
  await Order.insertMany(docs, { timestamps: false });
  for (const [period, n] of seq) await Counter.updateOne({ _id: `invoice-${period}` }, { $max: { seq: n } }, { upsert: true });
  log(`orders: created ${docs.length} over 30 days`);
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set. Add it to .env first.');
  await connectDB();
  console.log(`Seeding database "${mongoose.connection.name}"${RESET ? ' (reset)' : ''}`);
  if (RESET) {
    await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({}), Settings.deleteMany({})]);
    log('cleared products, orders, counters and settings');
  }
  await Promise.all([Product, Order, User, Settings].map((m) => m.syncIndexes()));
  await seedSettings();
  await seedProducts();
  await seedUsers();
  const s = await Settings.findOne({ key: 'shop' }).lean();
  await seedOrders(s.timezone, s.taxPercentage);
  console.log('Done.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
