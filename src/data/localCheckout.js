// TEMPORARY (Phase 2): records checkouts against the in-memory sample data.
// Phase 4 replaces this with POST /api/orders, where the server recomputes every amount.
import { SAMPLE_ORDERS, SAMPLE_PRODUCTS, SAMPLE_SETTINGS } from './sample.js';
import { computeBill } from '../../shared/billing.js';

const attempts = new Map(); // idempotencyKey -> Promise<order>: repeats share the first attempt

export function createOrderLocal(input) {
  if (!attempts.has(input.idempotencyKey)) {
    const attempt = createOnce(input);
    attempts.set(input.idempotencyKey, attempt);
    attempt.catch(() => attempts.delete(input.idempotencyKey)); // a failed attempt may be retried
  }
  return attempts.get(input.idempotencyKey);
}

async function createOnce({ items, discountType, discountValue, orderType, payment }) {
  await new Promise((r) => setTimeout(r, 400));

  if (!items?.length) throw new Error('Cart is empty');
  const lines = items.map(({ productId, quantity }) => {
    const p = SAMPLE_PRODUCTS.find((x) => x._id === productId);
    if (!p) throw new Error('A product in the cart no longer exists');
    if (!p.availability || p.stockQuantity <= 0) throw new Error(`${p.name} is unavailable`);
    if (!Number.isInteger(quantity) || quantity < 1) throw new Error(`Invalid quantity for ${p.name}`);
    if (quantity > p.stockQuantity) throw new Error(`Only ${p.stockQuantity} ${p.name} left in stock`);
    return { product: p, quantity };
  });

  const bill = computeBill(lines.map((l) => ({ price: l.product.price, quantity: l.quantity })), {
    discountType,
    discountValue,
    taxPercentage: SAMPLE_SETTINGS.taxPercentage,
  });

  if (!['Cash', 'UPI', 'Card'].includes(payment.method)) throw new Error('Choose a payment method');
  let amountReceived = bill.total;
  let changeDue = 0;
  if (payment.method === 'Cash') {
    amountReceived = Number(payment.amountReceived);
    if (!Number.isFinite(amountReceived) || amountReceived < bill.total) throw new Error('Cash received is less than the total');
    changeDue = Math.round((amountReceived - bill.total) * 100) / 100;
  }

  for (const l of lines) l.product.stockQuantity -= l.quantity;

  const now = new Date();
  const lastSeq = Math.max(1000, ...SAMPLE_ORDERS.map((o) => Number(o.orderNumber.split('-').pop()) || 0));
  const order = {
    _id: `local-${crypto.randomUUID()}`,
    orderNumber: `INV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${lastSeq + 1}`,
    items: lines.map(({ product, quantity }) => ({
      productId: product._id,
      name: product.name,
      unitPrice: product.price,
      quantity,
      lineTotal: Math.round(product.price * quantity * 100) / 100,
    })),
    subtotal: bill.subtotal,
    discount: bill.discount,
    taxPercentage: bill.taxPercentage,
    taxAmount: bill.taxAmount,
    total: bill.total,
    paymentMethod: payment.method,
    paymentStatus: 'Paid',
    paymentReference: payment.reference?.trim() || undefined,
    amountReceived,
    changeDue,
    paidAt: now.toISOString(),
    orderStatus: 'Pending',
    orderType,
    createdBy: 'Admin',
    createdAt: now.toISOString(),
  };
  SAMPLE_ORDERS.unshift(order);
  return order;
}
