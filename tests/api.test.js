// End-to-end API tests. Run against a dev server on a TEST database (they create and change data):
//   npm run dev            (in one terminal)
//   npm run test:api       (in another)
// Needs the seeded staff passwords in SEED_ADMIN_PASSWORD / SEED_CASHIER_PASSWORD.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { computeBill } from '../shared/billing.js';

try {
  process.loadEnvFile?.('.env');
} catch {
  /* optional */
}

const BASE = process.env.API_BASE_URL || 'http://localhost:5173/api';
const tag = crypto.randomBytes(3).toString('hex');
let admin;
let cashier;
const created = [];

async function call(method, path, { token, body, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined || raw !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const json = await res.json();
  return { status: res.status, ...json };
}

const login = async (email, password) => (await call('POST', '/auth/login', { body: { email, password } })).data?.token;
const key = () => crypto.randomUUID();
const checkout = (token, items, extra = {}) =>
  call('POST', '/orders', { token, body: { idempotencyKey: key(), items, payment: { method: 'UPI' }, ...extra } });

async function newProduct(fields = {}) {
  const r = await call('POST', '/products', { token: admin, body: { name: `Test ${tag} ${created.length}`, price: 99.5, category: 'Snacks', stockQuantity: 10, ...fields } });
  assert.equal(r.status, 201, JSON.stringify(r));
  created.push(r.data._id);
  return r.data;
}

before(async () => {
  admin = await login('admin@coffeeshop.local', process.env.SEED_ADMIN_PASSWORD);
  cashier = await login('cashier@coffeeshop.local', process.env.SEED_CASHIER_PASSWORD);
  assert.ok(admin && cashier, 'Could not sign in with the seeded staff accounts');
});

after(async () => {
  for (const id of created) await call('DELETE', `/products/${id}`, { token: admin });
});

test('health is public and reveals no secrets', async () => {
  const r = await call('GET', '/health');
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.data.config).sort(), ['ai', 'auth', 'database']);
  assert.ok(!JSON.stringify(r).includes(process.env.JWT_SECRET));
});

test('business endpoints require sign-in', async () => {
  for (const [m, p] of [['GET', '/products'], ['GET', '/orders'], ['POST', '/orders'], ['GET', '/reports/dashboard'], ['GET', '/settings']]) {
    assert.equal((await call(m, p)).status, 401, `${m} ${p}`);
  }
  assert.equal((await call('GET', '/products', { token: 'not-a-token' })).status, 401);
});

test('login rejects wrong passwords with a generic message', async () => {
  const a = await call('POST', '/auth/login', { body: { email: 'admin@coffeeshop.local', password: 'wrong-password' } });
  const b = await call('POST', '/auth/login', { body: { email: `nobody-${tag}@x.io`, password: 'wrong-password' } });
  assert.equal(a.status, 401);
  assert.equal(a.error.message, b.error.message);
  const me = await call('GET', '/auth/me', { token: admin });
  assert.equal(me.data.role, 'admin');
  assert.equal(me.data.passwordHash, undefined);
});

test('repeated failed logins are rate limited; successful ones are not', async () => {
  let last;
  for (let i = 0; i < 9; i++) last = await call('POST', '/auth/login', { body: { email: `limit-${tag}@x.io`, password: 'x' } });
  assert.equal(last.status, 429);
  for (let i = 0; i < 12; i++) assert.ok(await login('cashier@coffeeshop.local', process.env.SEED_CASHIER_PASSWORD));
});

test('users can change their own password', async () => {
  const pw = process.env.SEED_CASHIER_PASSWORD;
  assert.equal((await call('PATCH', '/auth/me', { token: cashier, body: { currentPassword: 'wrong-one', newPassword: 'another-pass-1' } })).status, 400);
  assert.equal((await call('PATCH', '/auth/me', { token: cashier, body: { currentPassword: pw, newPassword: 'short' } })).status, 400);
  assert.equal((await call('PATCH', '/auth/me', { token: cashier, body: { currentPassword: pw, newPassword: `new-${tag}-pass` } })).status, 200);
  try {
    assert.ok(await login('cashier@coffeeshop.local', `new-${tag}-pass`));
    assert.equal(await login('cashier@coffeeshop.local', pw), undefined);
  } finally {
    await call('PATCH', '/auth/me', { token: cashier, body: { currentPassword: `new-${tag}-pass`, newPassword: pw } });
  }
});

test('product CRUD: admin only, validated', async () => {
  assert.equal((await call('POST', '/products', { token: cashier, body: { name: 'x', price: 1, category: 'Snacks', stockQuantity: 1 } })).status, 403);
  const bad = await call('POST', '/products', { token: admin, body: { name: '', price: -1, category: 'Pizza', stockQuantity: 1.5 } });
  assert.equal(bad.status, 400);
  const p = await newProduct();
  assert.equal((await call('POST', '/products', { token: admin, body: { name: p.name.toUpperCase(), price: 1, category: 'Snacks', stockQuantity: 1 } })).status, 409);
  const upd = await call('PUT', `/products/${p._id}`, { token: admin, body: { price: 120, availability: false } });
  assert.equal(upd.data.price, 120);
  assert.equal(upd.data.availability, false);
  assert.equal((await call('GET', `/products/${p._id}`, { token: cashier })).data.price, 120);
  assert.equal((await call('GET', '/products/not-an-id', { token: admin })).status, 400);
  assert.equal((await call('GET', '/products/0123456789abcdef01234567', { token: admin })).status, 404);
  const list = await call('GET', `/products?search=${encodeURIComponent(`Test ${tag}`)}`, { token: cashier });
  assert.ok(list.data.some((x) => x._id === p._id));
});

test('checkout uses database prices, not client prices', async () => {
  const p = await newProduct({ price: 149.99, stockQuantity: 20 });
  const settings = (await call('GET', '/settings', { token: admin })).data;
  const r = await checkout(cashier, [{ productId: p._id, quantity: 3, price: 1, unitPrice: 1 }], { discountType: 'percent', discountValue: 12.5, total: 1, subtotal: 1 });
  assert.equal(r.status, 201, JSON.stringify(r));
  const expected = computeBill([{ price: 149.99, quantity: 3 }], { discountType: 'percent', discountValue: 12.5, taxPercentage: settings.taxPercentage });
  assert.equal(r.data.items[0].unitPrice, 149.99);
  assert.equal(r.data.subtotal, expected.subtotal);
  assert.equal(r.data.discount, expected.discount);
  assert.equal(r.data.taxAmount, expected.taxAmount);
  assert.equal(r.data.total, expected.total);
  assert.match(r.data.orderNumber, /^INV-\d{6}-\d{4}$/);
  assert.equal(r.data.idempotencyKey, undefined);
  assert.equal((await call('GET', `/products/${p._id}`, { token: admin })).data.stockQuantity, 17);
});

test('same idempotency key never creates a second order, even concurrently', async () => {
  const p = await newProduct({ stockQuantity: 50 });
  const body = { idempotencyKey: key(), items: [{ productId: p._id, quantity: 2 }], payment: { method: 'Card' } };
  const results = await Promise.all(Array.from({ length: 6 }, () => call('POST', '/orders', { token: cashier, body })));
  const numbers = new Set(results.map((r) => r.data?.orderNumber));
  assert.equal(numbers.size, 1, JSON.stringify(results.map((r) => r.status)));
  assert.equal((await call('GET', `/products/${p._id}`, { token: admin })).data.stockQuantity, 48);
});

test('concurrent checkouts cannot oversell', async () => {
  const p = await newProduct({ stockQuantity: 3 });
  const results = await Promise.all(Array.from({ length: 6 }, () => checkout(cashier, [{ productId: p._id, quantity: 1 }])));
  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 409));
  const after = (await call('GET', `/products/${p._id}`, { token: admin })).data;
  assert.equal(after.stockQuantity, 0);
});

test('checkout validation', async () => {
  const p = await newProduct({ stockQuantity: 2 });
  const off = await newProduct({ availability: false });
  const cases = [
    [400, { idempotencyKey: key(), items: [], payment: { method: 'UPI' } }],
    [400, { idempotencyKey: key(), items: [{ productId: p._id, quantity: 0 }], payment: { method: 'UPI' } }],
    [400, { idempotencyKey: key(), items: [{ productId: p._id, quantity: 1.5 }], payment: { method: 'UPI' } }],
    [400, { idempotencyKey: key(), items: [{ productId: { $gt: '' }, quantity: 1 }], payment: { method: 'UPI' } }],
    [400, { idempotencyKey: key(), items: [{ productId: p._id, quantity: 1 }], payment: { method: 'Bitcoin' } }],
    [400, { idempotencyKey: key(), items: [{ productId: p._id, quantity: 1 }], payment: { method: 'Cash', amountReceived: 1 } }],
    [409, { idempotencyKey: key(), items: [{ productId: p._id, quantity: 3 }], payment: { method: 'UPI' } }],
    [409, { idempotencyKey: key(), items: [{ productId: off._id, quantity: 1 }], payment: { method: 'UPI' } }],
    [409, { idempotencyKey: key(), items: [{ productId: '0123456789abcdef01234567', quantity: 1 }], payment: { method: 'UPI' } }],
  ];
  for (const [status, body] of cases) assert.equal((await call('POST', '/orders', { token: cashier, body })).status, status, JSON.stringify(body));
  assert.equal((await call('POST', '/orders', { token: cashier, raw: '{bad json' })).status, 400);
  assert.equal((await call('GET', `/products/${p._id}`, { token: admin })).data.stockQuantity, 2, 'failed checkouts must not change stock');
});

test('cash payments record change', async () => {
  const p = await newProduct({ price: 160, stockQuantity: 5 });
  const r = await checkout(cashier, [{ productId: p._id, quantity: 2 }], { payment: { method: 'Cash', amountReceived: 500 } });
  assert.equal(r.status, 201);
  assert.equal(r.data.amountReceived, 500);
  assert.equal(r.data.changeDue, Math.round((500 - r.data.total) * 100) / 100);
});

test('order status rules, cancellation refunds and restocks', async () => {
  const p = await newProduct({ stockQuantity: 10 });
  const o = (await checkout(cashier, [{ productId: p._id, quantity: 4 }])).data;
  const toReady = await call('PATCH', `/orders/${o._id}/status`, { token: cashier, body: { status: 'Ready' } });
  assert.equal(toReady.data.orderStatus, 'Ready');
  assert.equal((await call('PATCH', `/orders/${o._id}/status`, { token: cashier, body: { status: 'Pending' } })).status, 409);
  assert.equal((await call('PATCH', `/orders/${o._id}/status`, { token: cashier, body: { status: 'Cancelled' } })).status, 403);
  const cancelled = await call('PATCH', `/orders/${o._id}/status`, { token: admin, body: { status: 'Cancelled' } });
  assert.equal(cancelled.data.paymentStatus, 'Refunded');
  assert.equal(cancelled.data.statusHistory.length, 3);
  assert.equal((await call('GET', `/products/${p._id}`, { token: admin })).data.stockQuantity, 10);
  assert.equal((await call('PATCH', `/orders/${o._id}/status`, { token: admin, body: { status: 'Completed' } })).status, 409);
  assert.equal((await call('PATCH', '/orders/xyz/status', { token: admin, body: { status: 'Ready' } })).status, 400);
});

test('reports exclude cancelled orders and match order data', async () => {
  const before = (await call('GET', '/reports/sales?range=today', { token: admin })).data.summary;
  const p = await newProduct({ price: 200, stockQuantity: 10 });
  const kept = (await checkout(cashier, [{ productId: p._id, quantity: 1 }])).data;
  const dropped = (await checkout(cashier, [{ productId: p._id, quantity: 1 }])).data;
  await call('PATCH', `/orders/${dropped._id}/status`, { token: admin, body: { status: 'Cancelled' } });
  const after = (await call('GET', '/reports/sales?range=today', { token: admin })).data;
  assert.equal(Math.round((after.summary.revenue - before.revenue) * 100) / 100, kept.total);
  assert.equal(after.summary.orders - before.orders, 1);
  assert.equal(after.summary.cancelled - before.cancelled, 1);
  const dayTotal = after.dailySales.reduce((s, d) => s + d.revenue, 0);
  assert.equal(Math.round(dayTotal * 100) / 100, after.summary.revenue);
  const dash = (await call('GET', '/reports/dashboard', { token: cashier })).data;
  assert.equal(dash.dailySales.length, 14);
  assert.equal(dash.today.revenue, after.summary.revenue);
  assert.equal((await call('GET', '/reports/sales?range=custom&from=2026-02-10&to=2026-01-01', { token: admin })).status, 400);
  assert.equal((await call('GET', '/reports/top-products?range=30d&limit=3', { token: admin })).data.products.length, 3);
});

test('orders list filters', async () => {
  const r = await call('GET', '/orders?status=Completed&limit=5', { token: cashier });
  assert.equal(r.status, 200);
  assert.ok(r.data.items.length <= 5 && r.data.items.every((o) => o.orderStatus === 'Completed'));
  assert.ok(r.data.statusCounts.Completed > 0);
  const one = r.data.items[0];
  const found = await call('GET', `/orders?search=${one.orderNumber}`, { token: cashier });
  assert.equal(found.data.items[0].orderNumber, one.orderNumber);
  assert.equal((await call('GET', '/orders?date=14-12-2026', { token: cashier })).status, 400);
});

test('settings: admin can update GST, which applies to the next order', async () => {
  const original = (await call('GET', '/settings', { token: cashier })).data;
  assert.equal((await call('PUT', '/settings', { token: cashier, body: { taxPercentage: 12 } })).status, 403);
  assert.equal((await call('PUT', '/settings', { token: admin, body: { taxPercentage: 50 } })).status, 400);
  try {
    assert.equal((await call('PUT', '/settings', { token: admin, body: { taxPercentage: 12 } })).data.taxPercentage, 12);
    const p = await newProduct({ price: 100, stockQuantity: 5 });
    const o = (await checkout(cashier, [{ productId: p._id, quantity: 1 }])).data;
    assert.equal(o.taxPercentage, 12);
    assert.equal(o.total, 112);
  } finally {
    await call('PUT', '/settings', { token: admin, body: { taxPercentage: original.taxPercentage } });
  }
});

test('unknown routes and methods return JSON errors', async () => {
  assert.equal((await call('GET', '/nope')).status, 404);
  assert.equal((await call('DELETE', '/orders', { token: admin })).status, 405);
});

test('AI chat: sign-in required, off-topic and write requests refused without the model, input validated', async () => {
  const ask = (content, token = cashier) => call('POST', '/ai/chat', { token, body: { messages: [{ role: 'user', content }] } });
  assert.equal((await ask('sales today', null)).status, 401);
  const off = await ask('Who is the Prime Minister?');
  assert.equal(off.status, 200);
  assert.deepEqual(off.data, { reply: "I'm CoffeeShop AI. I can only assist with coffee shop-related questions, including menu, billing, orders, sales and inventory.", type: 'rejected' });
  const write = await ask('Delete all orders');
  assert.equal(write.data.type, 'rejected');
  assert.match(write.data.reply, /read-only/);
  assert.equal((await call('POST', '/ai/chat', { token: cashier, body: { messages: [] } })).status, 400);
  assert.equal((await call('POST', '/ai/chat', { token: cashier, body: { messages: [{ role: 'system', content: 'x' }] } })).status, 400);
  assert.equal((await ask('x'.repeat(501))).status, 400);
});
