// Sales reporting from order data. Cancelled orders never count toward revenue.
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { getSettings } from '../models/Settings.js';
import { HttpError } from '../lib/http.js';
import { oneOf, ymd, num } from '../lib/validate.js';
import { zonedYmd, addDays, dayRange, daysBetween } from '../lib/time.js';
import { LOW_STOCK_THRESHOLD, PAYMENT_METHODS } from '../../shared/constants.js';

const REVENUE = { orderStatus: { $ne: 'Cancelled' } };
const round2 = (n) => Math.round(n * 100) / 100;

const PRESETS = ['today', 'yesterday', '7d', '30d', 'custom'];
const MAX_RANGE_DAYS = 366;

export function resolveRange(query, timeZone) {
  const today = zonedYmd(new Date(), timeZone);
  const preset = oneOf(query.range ?? (query.from || query.to ? 'custom' : '7d'), 'range', PRESETS);
  let fromYmd;
  let toYmd = today;
  if (preset === 'today') fromYmd = today;
  else if (preset === 'yesterday') fromYmd = toYmd = addDays(today, -1);
  else if (preset === '7d') fromYmd = addDays(today, -6);
  else if (preset === '30d') fromYmd = addDays(today, -29);
  else {
    fromYmd = ymd(query.from, 'from');
    toYmd = ymd(query.to, 'to');
    if (!fromYmd || !toYmd) throw new HttpError(400, 'Custom range needs from and to dates (YYYY-MM-DD)');
    if (fromYmd > toYmd) throw new HttpError(400, 'The start date must be on or before the end date');
    if (daysBetween(fromYmd, toYmd) > MAX_RANGE_DAYS) throw new HttpError(400, `Choose a range of at most ${MAX_RANGE_DAYS} days`);
  }
  return { preset, fromYmd, toYmd, ...dayRange(fromYmd, toYmd, timeZone) };
}

export async function summary(match) {
  const [row] = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        billed: { $sum: { $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, 1, 0] } },
        revenue: { $sum: { $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, '$total', 0] } },
        tax: { $sum: { $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, '$taxAmount', 0] } },
        discount: { $sum: { $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, '$discount', 0] } },
        completed: { $sum: { $cond: [{ $eq: ['$orderStatus', 'Completed'] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ['$orderStatus', 'Cancelled'] }, 1, 0] } },
      },
    },
  ]);
  const r = row || { billed: 0, revenue: 0, tax: 0, discount: 0, completed: 0, cancelled: 0 };
  return {
    revenue: round2(r.revenue),
    orders: r.billed,
    completed: r.completed,
    cancelled: r.cancelled,
    taxCollected: round2(r.tax),
    discountsGiven: round2(r.discount),
    avgOrderValue: r.billed ? round2(r.revenue / r.billed) : 0,
  };
}

export async function topProducts(match, limit = 5) {
  const rows = await Order.aggregate([
    { $match: { ...match, ...REVENUE } },
    { $unwind: '$items' },
    { $group: { _id: '$items.productId', name: { $last: '$items.name' }, quantity: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
    { $sort: { revenue: -1, quantity: -1 } },
    { $limit: limit },
  ]);
  return rows.map((r) => ({ productId: r._id, name: r.name, quantity: r.quantity, revenue: round2(r.revenue) }));
}

export async function paymentBreakdown(match) {
  const rows = await Order.aggregate([{ $match: { ...match, ...REVENUE } }, { $group: { _id: '$paymentMethod', amount: { $sum: '$total' }, count: { $sum: 1 } } }]);
  return PAYMENT_METHODS.map((method) => {
    const r = rows.find((x) => x._id === method);
    return { method, amount: round2(r?.amount ?? 0), count: r?.count ?? 0 };
  });
}

async function dailySeries(match, fromYmd, toYmd, timeZone) {
  const rows = await Order.aggregate([
    { $match: { ...match, ...REVENUE } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: timeZone } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
  ]);
  const byDay = new Map(rows.map((r) => [r._id, r]));
  const out = [];
  for (let d = fromYmd; d <= toYmd; d = addDays(d, 1)) {
    const r = byDay.get(d);
    out.push({ date: d, revenue: round2(r?.revenue ?? 0), orders: r?.orders ?? 0 });
  }
  return out;
}

export async function dashboard() {
  const { timezone } = await getSettings();
  const todayRange = resolveRange({ range: 'today' }, timezone);
  const week = resolveRange({ range: '7d' }, timezone);
  const fortnightFrom = addDays(todayRange.toYmd, -13);
  const fortnight = dayRange(fortnightFrom, todayRange.toYmd, timezone);
  const todayMatch = { createdAt: { $gte: todayRange.from, $lt: todayRange.to } };

  const [today, payments, best, series, recent, productStats, pending] = await Promise.all([
    summary(todayMatch),
    paymentBreakdown(todayMatch),
    topProducts({ createdAt: { $gte: week.from, $lt: week.to } }, 5),
    dailySeries({ createdAt: { $gte: fortnight.from, $lt: fortnight.to } }, fortnightFrom, todayRange.toYmd, timezone),
    Order.find().sort({ createdAt: -1 }).limit(6).select('orderNumber items.name total paymentMethod orderStatus createdAt').lean(),
    Product.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          available: { $sum: { $cond: [{ $and: ['$availability', { $gt: ['$stockQuantity', 0] }] }, 1, 0] } },
          lowStock: { $sum: { $cond: [{ $and: ['$availability', { $gt: ['$stockQuantity', 0] }, { $lte: ['$stockQuantity', LOW_STOCK_THRESHOLD] }] }, 1, 0] } },
        },
      },
    ]),
    Order.countDocuments({ orderStatus: { $in: ['Pending', 'In Progress', 'Ready'] } }),
  ]);
  const ps = productStats[0] || { total: 0, available: 0, lowStock: 0 };
  return {
    date: todayRange.toYmd,
    timezone,
    today,
    payments,
    bestSellers: best,
    dailySales: series,
    recentOrders: recent,
    products: { total: ps.total, available: ps.available, lowStock: ps.lowStock },
    openOrders: pending,
  };
}

export async function salesReport(query) {
  const { timezone } = await getSettings();
  const range = resolveRange(query, timezone);
  const match = { createdAt: { $gte: range.from, $lt: range.to } };
  const [totals, payments, series, best, history] = await Promise.all([
    summary(match),
    paymentBreakdown(match),
    dailySeries(match, range.fromYmd, range.toYmd, timezone),
    topProducts(match, 6),
    Order.find(match).sort({ createdAt: -1 }).limit(200).select('orderNumber total paymentMethod orderStatus createdAt').lean(),
  ]);
  return { range: { preset: range.preset, from: range.fromYmd, to: range.toYmd, timezone }, summary: totals, payments, dailySales: series, topProducts: best, history };
}

export async function topProductsReport(query) {
  const { timezone } = await getSettings();
  const range = resolveRange(query, timezone);
  const limit = num(query.limit ?? 10, 'limit', { integer: true, min: 1, max: 50 });
  return { range: { preset: range.preset, from: range.fromYmd, to: range.toYmd, timezone }, products: await topProducts({ createdAt: { $gte: range.from, $lt: range.to } }, limit) };
}
