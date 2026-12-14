import jwt from 'jsonwebtoken';
import { HttpError } from './http.js';
import { User } from '../models/User.js';

const TOKEN_TTL = '12h';

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new HttpError(500, 'Authentication is not configured (JWT_SECRET missing or shorter than 32 characters)');
  return s;
}

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role, name: user.name }, secret(), { expiresIn: TOKEN_TTL, algorithm: 'HS256' });
}

function readToken(req) {
  const h = req.headers.authorization || '';
  const [scheme, token] = h.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

// Middleware: requireAuth() for any signed-in user, requireAuth('admin') to restrict by role.
export function requireAuth(...roles) {
  return async (req) => {
    const token = readToken(req);
    if (!token) throw new HttpError(401, 'Please sign in');
    let payload;
    try {
      payload = jwt.verify(token, secret(), { algorithms: ['HS256'] });
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw new HttpError(401, 'Your session has expired. Please sign in again');
    }
    // Confirm the account still exists and is active (role changes take effect immediately).
    const user = await User.findById(payload.sub).lean();
    if (!user || !user.active) throw new HttpError(401, 'Your session is no longer valid. Please sign in again');
    if (roles.length && !roles.includes(user.role)) throw new HttpError(403, 'You do not have permission to do this');
    req.user = { id: user._id, name: user.name, role: user.role, email: user.email };
  };
}

// In-memory failed-attempt limiter. Per serverless instance, so it slows brute force rather than
// guaranteeing a global limit; good enough for this MVP. Only failures count, so staff sharing
// one shop IP are not locked out by normal sign-ins.
const buckets = new Map();

export function assertNotLimited(key, { limit }) {
  const b = buckets.get(key);
  if (b && Date.now() < b.reset && b.count >= limit) {
    const minutes = Math.ceil((b.reset - Date.now()) / 60_000);
    throw new HttpError(429, `Too many failed attempts. Try again in ${minutes} minute(s)`);
  }
}

export function recordFailure(key, { windowMs }) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.reset) buckets.set(key, { count: 1, reset: now + windowMs });
  else b.count += 1;
  if (buckets.size > 5000) for (const [k, v] of buckets) if (now > v.reset) buckets.delete(k);
}

export const clearFailures = (key) => buckets.delete(key);

export function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  return (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req.socket?.remoteAddress || 'unknown';
}
