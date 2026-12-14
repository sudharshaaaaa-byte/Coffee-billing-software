import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { getSettings } from '../models/Settings.js';
import { nextSequence } from '../models/Counter.js';
import { HttpError } from '../lib/http.js';
import { requireObject, str, num, oneOf, objectId } from '../lib/validate.js';
import { zonedYmd } from '../lib/time.js';
import { computeBill, toPaise, toRupees } from '../../shared/billing.js';
import { ORDER_TYPES, PAYMENT_METHODS, STATUS_TRANSITIONS, ORDER_STATUSES } from '../../shared/constants.js';

const MAX_LINES = 50;
const MAX_QTY = 100;

function parseCheckout(body) {
  requireObject(body);
  const idempotencyKey = str(body.idempotencyKey, 'idempotencyKey', { required: true, min: 8, max: 64, pattern: /^[\w-]+$/ });
  if (!Array.isArray(body.items) || body.items.length === 0) throw new HttpError(400, 'Cart is empty');
  if (body.items.length > MAX_LINES) throw new HttpError(400, `At most ${MAX_LINES} different items per order`);

  // Merge repeated products; only ids and quantities are read (never prices) from the client.
  const qty = new Map();
  for (const [i, item] of body.items.entries()) {
    requireObject(item, `items[${i}]`);
    const id = objectId(item.productId, 'product id');
    const q = num(item.quantity, 'Quantity', { required: true, integer: true, min: 1, max: MAX_QTY });
    qty.set(id, (qty.get(id) || 0) + q);
  }
  for (const q of qty.values()) if (q > MAX_QTY) throw new HttpError(400, `At most ${MAX_QTY} of one item per order`);

  const discountType = oneOf(body.discountType ?? 'amount', 'discountType', ['amount', 'percent']);
  const discountValue = num(body.discountValue ?? 0, 'Discount', { min: 0, max: discountType === 'percent' ? 100 : 1_000_000, decimals: 2 }) ?? 0;
  const orderType = oneOf(body.orderType ?? 'Dine In', 'orderType', ORDER_TYPES);

  requireObject(body.payment, 'payment');
  const method = oneOf(body.payment.method, 'Payment method', PAYMENT_METHODS, { required: true });
  const amountReceived = method === 'Cash' ? num(body.payment.amountReceived, 'Cash received', { required: true, min: 0, max: 10_000_000, decimals: 2 }) : undefined;
  const reference = method === 'Cash' ? undefined : str(body.payment.reference, 'Payment reference', { max: 40 }) || undefined;

  return { idempotencyKey, qty, discountType, discountValue, orderType, payment: { method, amountReceived, reference } };
}

async function findByKey(idempotencyKey) {
  return Order.findOne({ idempotencyKey }).lean();
}

// Atomically take stock for every line; if any line fails, give back what was taken.
async function reserveStock(lines) {
  const taken = [];
  for (const l of lines) {
    const res = await Product.updateOne(
      { _id: l.product._id, availability: true, stockQuantity: { $gte: l.quantity } },
      { $inc: { stockQuantity: -l.quantity } },
    );
    if (res.modifiedCount !== 1) {
      await releaseStock(taken);
      const fresh = await Product.findById(l.product._id).lean();
      if (!fresh || !fresh.availability || fresh.stockQuantity <= 0) throw new HttpError(409, `${l.product.name} is no longer available`);
      throw new HttpError(409, `Only ${fresh.stockQuantity} ${l.product.name} left in stock`);
    }
    taken.push(l);
  }
}

async function releaseStock(lines) {
  for (const l of lines) await Product.updateOne({ _id: l.product?._id ?? l.productId }, { $inc: { stockQuantity: l.quantity } });
}

export async function createOrder(body, user) {
  const input = parseCheckout(body);

  // Same key seen before: return that order instead of charging twice.
  const existing = await findByKey(input.idempotencyKey);
  if (existing) return { order: existing, replayed: true };

  const ids = [...input.qty.keys()];
  const products = await Product.find({ _id: { $in: ids } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const lines = ids.map((id) => {
    const product = byId.get(id);
    if (!product) throw new HttpError(409, 'A product in the cart no longer exists. Refresh the menu');
    if (!product.availability || product.stockQuantity <= 0) throw new HttpError(409, `${product.name} is unavailable`);
    const quantity = input.qty.get(id);
    if (quantity > product.stockQuantity) throw new HttpError(409, `Only ${product.stockQuantity} ${product.name} left in stock`);
    return { product, quantity };
  });

  const settings = await getSettings();
  const bill = computeBill(lines.map((l) => ({ price: l.product.price, quantity: l.quantity })), {
    discountType: input.discountType,
    discountValue: input.discountValue,
    taxPercentage: settings.taxPercentage,
  });
  if (bill.total <= 0) throw new HttpError(400, 'Order total must be greater than zero');

  let amountReceived = bill.total;
  let changeDue = 0;
  if (input.payment.method === 'Cash') {
    if (toPaise(input.payment.amountReceived) < toPaise(bill.total)) throw new HttpError(400, 'Cash received is less than the amount payable');
    amountReceived = input.payment.amountReceived;
    changeDue = toRupees(toPaise(amountReceived) - toPaise(bill.total));
  }

  await reserveStock(lines);

  const now = new Date();
  const period = zonedYmd(now, settings.timezone).slice(0, 7).replace('-', ''); // YYYYMM in shop time
  const actor = { id: user.id, name: user.name };
  try {
    const seq = await nextSequence(`invoice-${period}`);
    const order = await Order.create({
      orderNumber: `INV-${period}-${String(seq).padStart(4, '0')}`,
      idempotencyKey: input.idempotencyKey,
      items: lines.map((l, i) => ({ productId: l.product._id, name: l.product.name, unitPrice: l.product.price, quantity: l.quantity, lineTotal: bill.lineTotals[i] })),
      subtotal: bill.subtotal,
      discountType: input.discountType,
      discountValue: input.discountValue,
      discount: bill.discount,
      taxPercentage: bill.taxPercentage,
      taxAmount: bill.taxAmount,
      total: bill.total,
      paymentMethod: input.payment.method,
      paymentStatus: 'Paid',
      paymentReference: input.payment.reference,
      amountReceived,
      changeDue,
      paidAt: now,
      orderStatus: 'Pending',
      orderType: input.orderType,
      createdBy: actor,
      statusHistory: [{ status: 'Pending', at: now, by: actor }],
    });
    const plain = order.toObject();
    delete plain.idempotencyKey;
    return { order: plain, replayed: false };
  } catch (err) {
    await releaseStock(lines);
    // A concurrent request with the same key won the race: return its order.
    if (err?.code === 11000 && err?.keyPattern?.idempotencyKey) {
      const winner = await findByKey(input.idempotencyKey);
      if (winner) return { order: winner, replayed: true };
    }
    throw err;
  }
}

export async function updateOrderStatus(id, body, user) {
  objectId(id, 'order id');
  requireObject(body);
  const status = oneOf(body.status, 'status', ORDER_STATUSES, { required: true });
  const order = await Order.findById(id).lean();
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.orderStatus === status) return order;
  if (!STATUS_TRANSITIONS[order.orderStatus].includes(status)) {
    throw new HttpError(409, `A ${order.orderStatus.toLowerCase()} order cannot be changed to ${status}`);
  }
  if (status === 'Cancelled' && user.role !== 'admin') throw new HttpError(403, 'Only an admin can cancel an order');

  const set = { orderStatus: status };
  if (status === 'Cancelled') set.paymentStatus = 'Refunded';
  // Conditional update so two people changing the same order can't both apply.
  const updated = await Order.findOneAndUpdate(
    { _id: id, orderStatus: order.orderStatus },
    { $set: set, $push: { statusHistory: { status, at: new Date(), by: { id: user.id, name: user.name } } } },
    { returnDocument: 'after' },
  ).lean();
  if (!updated) throw new HttpError(409, 'This order was just updated by someone else. Refresh and try again');
  if (status === 'Cancelled') await releaseStock(order.items);
  return updated;
}

export const isValidObjectId = (id) => mongoose.isValidObjectId(id);
