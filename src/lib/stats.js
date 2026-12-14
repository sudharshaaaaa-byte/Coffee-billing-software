// Client-side aggregation over sample orders for Phase 1. The backend computes these in Phase 3-4.
import { startOfDay } from './format.js';

export const countsTowardRevenue = (o) => o.orderStatus !== 'Cancelled';

export function summarize(orders) {
  const valid = orders.filter(countsTowardRevenue);
  const revenue = valid.reduce((s, o) => s + o.total, 0);
  return {
    revenue,
    orders: valid.length,
    completed: valid.filter((o) => o.orderStatus === 'Completed').length,
    avgOrderValue: valid.length ? revenue / valid.length : 0,
  };
}

export function topProducts(orders, limit = 5) {
  const map = new Map();
  for (const o of orders.filter(countsTowardRevenue)) {
    for (const i of o.items) {
      const row = map.get(i.name) ?? { name: i.name, quantity: 0, revenue: 0 };
      row.quantity += i.quantity;
      row.revenue += i.lineTotal;
      map.set(i.name, row);
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

export function paymentBreakdown(orders) {
  const map = { Cash: 0, UPI: 0, Card: 0 };
  for (const o of orders.filter(countsTowardRevenue)) map[o.paymentMethod] += o.total;
  return Object.entries(map).map(([method, amount]) => ({ method, amount }));
}

export function dailySeries(orders, days) {
  const out = [];
  const today = startOfDay();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push({ key: d.toDateString(), label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), revenue: 0, orders: 0 });
  }
  const index = new Map(out.map((r) => [r.key, r]));
  for (const o of orders.filter(countsTowardRevenue)) {
    const row = index.get(new Date(o.createdAt).toDateString());
    if (row) {
      row.revenue += o.total;
      row.orders += 1;
    }
  }
  return out.map((r) => ({ ...r, revenue: Math.round(r.revenue) }));
}

export function filterByRange(orders, from, to) {
  return orders.filter((o) => {
    const t = new Date(o.createdAt);
    return t >= from && t <= to;
  });
}

export function lastNDays(orders, n) {
  const from = startOfDay();
  from.setDate(from.getDate() - (n - 1));
  return orders.filter((o) => new Date(o.createdAt) >= from);
}

export function seriesBetween(orders, from, to) {
  const out = [];
  for (let d = startOfDay(from); d <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    out.push({ key: d.toDateString(), label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), revenue: 0, orders: 0 });
  }
  const index = new Map(out.map((r) => [r.key, r]));
  for (const o of orders.filter(countsTowardRevenue)) {
    const row = index.get(new Date(o.createdAt).toDateString());
    if (row) {
      row.revenue += o.total;
      row.orders += 1;
    }
  }
  return out.map((r) => ({ ...r, revenue: Math.round(r.revenue) }));
}
