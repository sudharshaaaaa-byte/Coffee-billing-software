import mongoose from 'mongoose';
import { ROLES } from '../../shared/constants.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120, match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email'] },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'cashier' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ email: 1 }, { unique: true });

userSchema.methods.toPublic = function toPublic() {
  return { _id: this._id, name: this.name, email: this.email, role: this.role, createdAt: this.createdAt };
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
