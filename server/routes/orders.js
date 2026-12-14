import { Order } from '../models/Order.js';
import { getSettings } from '../models/Settings.js';
import { ok, readJsonBody, HttpError } from '../lib/http.js';
import { requireAuth } from '../lib/auth.js';
import { str, num, oneOf, objectId, ymd, escapeRegex } from '../lib/validate.js';
import { dayRange } from '../lib/time.js';
import { createOrder, updateOrderStatus } from '../services/orderService.js';
import { ORDER_STATUSES } from '../../shared/constants.js';

export function registerOrderRoutes(router) {
  router.get('/orders', requireAuth(), async (req, res) => {
    const q = req.query;
    const filter = {};
    const status = oneOf(q.status, 'status', ORDER_STATUSES);
    if (status) filter.orderStatus = status;
    const search = str(q.search, 'search', { max: 40 });
    if (search) filter.orderNumber = { $regex: escapeRegex(search), $options: 'i' };
    const date = ymd(q.date, 'date');
    const from = ymd(q.from, 'from');
    const to = ymd(q.to, 'to');
    if (date || from || to) {
      const { timezone } = await getSettings();
      const r = dayRange(date || from || to, date || to || from, timezone);
      if (r.from >= r.to) throw new HttpError(400, 'The start date must be on or before the end date');
      filter.createdAt = { $gte: r.from, $lt: r.to };
    }
    const limit = num(q.limit ?? 50, 'limit', { integer: true, min: 1, max: 200 });
    const page = num(q.page ?? 1, 'page', { integer: true, min: 1, max: 10000 });

    const [items, total, counts] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Order.countDocuments(filter),
      Order.aggregate([{ $group: { _id: '$orderStatus', n: { $sum: 1 } } }]),
    ]);
    const statusCounts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, counts.find((c) => c._id === s)?.n ?? 0]));
    ok(res, { items, total, page, limit, statusCounts });
  });

  router.get('/orders/:id', requireAuth(), async (req, res) => {
    const order = await Order.findById(objectId(req.params.id, 'order id')).lean();
    if (!order) throw new HttpError(404, 'Order not found');
    ok(res, order);
  });

  router.post('/orders', requireAuth(), async (req, res) => {
    const { order, replayed } = await createOrder(await readJsonBody(req), req.user);
    ok(res, order, replayed ? 200 : 201);
  });

  router.patch('/orders/:id/status', requireAuth(), async (req, res) => {
    ok(res, await updateOrderStatus(req.params.id, await readJsonBody(req), req.user));
  });
}
