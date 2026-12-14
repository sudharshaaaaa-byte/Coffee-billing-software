import mongoose from 'mongoose';

// A single settings document (key: 'shop').
const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'shop', immutable: true },
    shopName: { type: String, required: true, trim: true, maxlength: 80, default: 'CoffeeShop' },
    logo: { type: String, trim: true, maxlength: 1000, default: '' },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    phone: { type: String, trim: true, maxlength: 20, default: '' },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 15, default: '' },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    taxPercentage: { type: Number, min: 0, max: 28, default: 5 },
    receiptFooter: { type: String, trim: true, maxlength: 120, default: 'Thank you! Visit again.' },
    timezone: { type: String, default: 'Asia/Kolkata' },
  },
  { timestamps: { createdAt: false, updatedAt: true }, versionKey: false },
);

settingsSchema.index({ key: 1 }, { unique: true });

export const Settings = mongoose.models.Settings || mongoose.model('Settings', settingsSchema);

export async function getSettings() {
  return Settings.findOneAndUpdate({ key: 'shop' }, { $setOnInsert: { key: 'shop' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }).lean();
}
