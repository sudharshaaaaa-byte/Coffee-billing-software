// Read-only data retrieval for the assistant. Every query here is fixed code chosen by intent;
// nothing the user or the model writes is ever turned into a database query.
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { summary, paymentBreakdown, topProducts, resolveRange } from '../services/reportService.js';
import { zonedYmd, addDays, dayRange } from '../lib/time.js';
import { computeBill } from '../../shared/billing.js';
import { CATEGORIES, LOW_STOCK_THRESHOLD, ORDER_STATUSES } from '../../shared/constants.js';

const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function loadProducts() {
  return Product.find().select('name category price description availability stockQuantity').sort({ category: 1, name: 1 }).lean();
}

const stockLabel = (p) => {
  if (!p.availability) return 'unavailable';
  if (p.stockQuantity <= 0) return 'out of stock';
  if (p.stockQuantity <= LOW_STOCK_THRESHOLD) return 'low stock';
  return 'in stock';
};

function formatWhen(date, timeZone) {
  return new Intl.DateTimeFormat('en-IN', { timeZone, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

// "three cappuccinos and a croissant", "2 x latte", "latte x 2" -> [{ product, quantity }]
export function parseQuantities(text, products, mentionedNames) {
  const lines = [];
  for (const name of mentionedNames) {
    const product = products.find((p) => p.name === name);
    if (!product) continue;
    const n = escapeRe(name.toLowerCase());
    const before = new RegExp(`(\\d{1,3}|${Object.keys(NUMBER_WORDS).join('|')})\\s*(?:x\\s*)?(?:(?:cups?|glass(?:es)?|plates?|pieces?|portions?|orders?) of\\s+)?${n}(?:s|es)?\\b`).exec(text);
    const after = new RegExp(`${n}(?:s|es)?\\s*(?:x|×|\\*)\\s*(\\d{1,3})\\b`).exec(text);
    const raw = before?.[1] ?? after?.[1];
    const quantity = raw ? (NUMBER_WORDS[raw] ?? Number(raw)) : 1;
    if (quantity >= 1 && quantity <= 100) lines.push({ product, quantity });
  }
  return lines;
}

// Same split as the printed receipt (Receipt.jsx / receiptPdf.js).
function gstSplit(taxAmount) {
  const cgst = Math.round(taxAmount * 50) / 100;
  return { cgst, sgst: Math.round((taxAmount - cgst) * 100) / 100 };
}

function parseDiscount(text) {
  const pct = /(\d{1,2}(?:\.\d+)?)\s*%\s*(?:discount|off)/.exec(text) || /discount of (\d{1,2}(?:\.\d+)?)\s*%/.exec(text);
  if (pct) return { discountType: 'percent', discountValue: Number(pct[1]) };
  const flat = /(?:₹|rs\.?\s*|inr\s*)(\d{1,5})\s*(?:discount|off)/.exec(text) || /discount of (?:₹|rs\.?\s*|inr\s*)?(\d{1,5})\b/.exec(text);
  if (flat) return { discountType: 'amount', discountValue: Number(flat[1]) };
  return { discountType: 'amount', discountValue: 0 };
}

// A deterministic quote for the items named in a question, from menu prices and the shop's GST.
export function quoteFor(text, products, mentioned, taxPercentage) {
  const lines = parseQuantities(text, products, mentioned);
  if (!lines.length) return null;
  const bill = computeBill(lines.map((l) => ({ price: l.product.price, quantity: l.quantity })), { ...parseDiscount(text), taxPercentage });
  return {
    note: 'Pre-calculated by the billing engine for the items in the question. Quote these figures exactly.',
    items: lines.map((l, i) => ({ name: l.product.name, quantity: l.quantity, unitPrice: l.product.price, lineTotal: bill.lineTotals[i], status: stockLabel(l.product) })),
    subtotal: bill.subtotal,
    discount: bill.discount,
    gstPercent: bill.taxPercentage,
    gstAmount: bill.taxAmount,
    ...gstSplit(bill.taxAmount),
    total: bill.total,
  };
}

function orderView(o, timeZone) {
  return {
    invoice: o.orderNumber,
    placedAt: formatWhen(o.createdAt, timeZone),
    status: o.orderStatus,
    type: o.orderType,
    payment: `${o.paymentMethod} (${o.paymentStatus})`,
    cashier: o.createdBy?.name,
    items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, lineTotal: i.lineTotal })),
    subtotal: o.subtotal,
    discount: o.discount,
    gstPercent: o.taxPercentage,
    gstAmount: o.taxAmount,
    total: o.total,
  };
}

async function salesData(timeZone) {
  const today = zonedYmd(new Date(), timeZone);
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const thisWeekStart = addDays(today, -weekday);
  const periods = {
    today: [today, today],
    yesterday: [addDays(today, -1), addDays(today, -1)],
    thisWeek: [thisWeekStart, today],
    lastWeek: [addDays(thisWeekStart, -7), addDays(thisWeekStart, -1)],
    last7Days: [addDays(today, -6), today],
    thisMonth: [`${today.slice(0, 8)}01`, today],
    last30Days: [addDays(today, -29), today],
  };
  const out = {};
  await Promise.all(
    Object.entries(periods).map(async ([key, [from, to]]) => {
      const r = dayRange(from, to, timeZone);
      out[key] = { from, to, ...(await summary({ createdAt: { $gte: r.from, $lt: r.to } })) };
    }),
  );
  const match = (preset) => {
    const r = resolveRange({ range: preset }, timeZone);
    return { createdAt: { $gte: r.from, $lt: r.to } };
  };
  const [topToday, top7, top30, payToday, pay30] = await Promise.all([
    topProducts(match('today'), 5),
    topProducts(match('7d'), 5),
    topProducts(match('30d'), 5),
    paymentBreakdown(match('today')),
    paymentBreakdown(match('30d')),
  ]);
  const strip = (rows) => rows.map(({ name, quantity, revenue }) => ({ name, quantitySold: quantity, revenue }));
  return {
    note: 'Revenue excludes cancelled orders. "orders" counts billed (non-cancelled) orders. Top products are ranked by revenue.',
    periods: out,
    topProductsByRevenue: { today: strip(topToday), last7Days: strip(top7), last30Days: strip(top30) },
    paymentsByMethod: { today: payToday, last30Days: pay30 },
  };
}

async function ordersData(timeZone, text) {
  const t = dayRange(zonedYmd(new Date(), timeZone), zonedYmd(new Date(), timeZone), timeZone);
  const [all, today, open] = await Promise.all([
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: t.from, $lt: t.to } } }, { $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Order.find({ orderStatus: { $in: ['Pending', 'In Progress', 'Ready'] } }).sort({ createdAt: 1 }).limit(10).select('orderNumber orderStatus total createdAt').lean(),
  ]);
  const counts = (rows) => Object.fromEntries(ORDER_STATUSES.map((s) => [s, rows.find((r) => r._id === s)?.count ?? 0]));
  const data = {
    statusCountsAllTime: counts(all),
    statusCountsToday: counts(today),
    openOrdersOldestFirst: open.map((o) => ({ invoice: o.orderNumber, status: o.orderStatus, total: o.total, placedAt: formatWhen(o.createdAt, timeZone) })),
  };
  const inv = /\binv-\d{6}-\d{4}\b/.exec(text);
  if (inv) {
    const o = await Order.findOne({ orderNumber: inv[0].toUpperCase() }).lean();
    data.requestedInvoice = o ? orderView(o, timeZone) : { invoice: inv[0].toUpperCase(), found: false };
  }
  return data;
}

// Builds the SHOP DATA object for one question.
export async function buildContext({ intents, products: mentioned = [], text, quote: wantQuote = true }, { settings, products }) {
  const tz = settings.timezone;
  const data = {
    shop: { name: settings.shopName, currency: 'INR (₹)', timezone: tz, now: formatWhen(new Date(), tz) },
  };
  const want = new Set(intents);
  const tasks = [];

  if (want.has('menu') || want.has('inventory') || want.has('billing')) {
    data.menu = {
      categories: CATEGORIES,
      items: products.map((p) => ({
        name: p.name,
        category: p.category,
        price: p.price,
        ...(want.has('menu') && p.description ? { description: p.description } : {}),
        status: stockLabel(p),
        ...(want.has('inventory') ? { stockQuantity: p.stockQuantity } : {}),
      })),
    };
  }
  if (want.has('inventory')) {
    data.inventory = {
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      lowStock: products.filter((p) => stockLabel(p) === 'low stock').map((p) => ({ name: p.name, stockQuantity: p.stockQuantity })),
      outOfStock: products.filter((p) => stockLabel(p) === 'out of stock').map((p) => p.name),
      unavailable: products.filter((p) => !p.availability).map((p) => p.name),
      totalUnitsInStock: products.reduce((s, p) => s + p.stockQuantity, 0),
    };
  }
  if (want.has('billing')) {
    data.billing = {
      gstPercent: settings.taxPercentage,
      howBillsAreCalculated: [
        'Subtotal = sum of (unit price x quantity) for each item.',
        'Discount (optional, flat ₹ or %) is taken off the subtotal.',
        `GST at ${settings.taxPercentage}% is charged on the subtotal after discount; it is shown as CGST and SGST, half each.`,
        'Total = subtotal - discount + GST, rounded to the paisa. Prices are always taken from the menu on the server.',
      ],
    };
    const quote = wantQuote && quoteFor(text, products, mentioned, settings.taxPercentage);
    if (quote) data.billing.quote = quote;
    if (/\b(last|latest|previous|recent) (bill|order|invoice|receipt)\b/.test(text)) {
      tasks.push(Order.findOne().sort({ createdAt: -1 }).lean().then((o) => { data.billing.lastBill = o ? orderView(o, tz) : null; }));
    }
  }
  if (want.has('orders')) tasks.push(ordersData(tz, text).then((d) => { data.orders = d; }));
  if (want.has('sales')) tasks.push(salesData(tz).then((d) => { data.sales = d; }));

  await Promise.all(tasks);
  return data;
}
