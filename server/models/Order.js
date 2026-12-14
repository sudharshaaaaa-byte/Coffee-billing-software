import mongoose from 'mongoose';
import { ORDER_STATUSES, ORDER_TYPES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../../shared/constants.js';

const itemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true }, // snapshot: the receipt stays correct if the product changes later
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const actorSchema = new mongoose.Schema({ id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, name: String }, { _id: false });

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true },
    idempotencyKey: { type: String, select: false },
    items: { type: [itemSchema], validate: { validator: (v) => v.length > 0, message: 'Order needs at least one item' } },
    subtotal: { type: Number, required: true, min: 0 },
    discountType: { type: String, enum: ['amount', 'percent'], default: 'amount' },
    discountValue: { type: Number, default: 0, min: 0 },
    discount: { type: Number, required: true, min: 0 },
    taxPercentage: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, required: true, enum: PAYMENT_METHODS },
    paymentStatus: { type: String, required: true, enum: PAYMENT_STATUSES, default: 'Paid' },
    paymentReference: { type: String, trim: true, maxlength: 40 },
    amountReceived: { type: Number, min: 0 },
    changeDue: { type: Number, min: 0, default: 0 },
    paidAt: { type: Date },
    orderStatus: { type: String, required: true, enum: ORDER_STATUSES, default: 'Pending' },
    orderType: { type: String, enum: ORDER_TYPES, default: 'Dine In' },
    createdBy: actorSchema,
    statusHistory: [{ _id: false, status: String, at: Date, by: actorSchema }],
  },
  { timestamps: true, versionKey: false },
);

orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
