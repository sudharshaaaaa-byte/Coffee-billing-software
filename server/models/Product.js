import mongoose from 'mongoose';
import { CATEGORIES } from '../../shared/constants.js';

const twoDecimals = (v) => Math.round(v * 100) === v * 100;

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    nameKey: { type: String, required: true, select: false }, // lowercase name for case-insensitive uniqueness
    description: { type: String, trim: true, maxlength: 500, default: '' },
    price: { type: Number, required: true, min: 0.01, max: 100000, validate: { validator: twoDecimals, message: 'Price can have at most 2 decimals' } },
    category: { type: String, required: true, enum: CATEGORIES },
    image: { type: String, trim: true, maxlength: 1000, default: '' },
    stockQuantity: { type: Number, required: true, min: 0, max: 1_000_000, validate: { validator: Number.isInteger, message: 'Stock must be a whole number' } },
    availability: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

productSchema.index({ nameKey: 1 }, { unique: true });
productSchema.index({ category: 1, name: 1 });

productSchema.pre('validate', function setNameKey() {
  if (this.name) this.nameKey = this.name.trim().toLowerCase();
});

export const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
