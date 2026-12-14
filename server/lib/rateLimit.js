// Fixed-window request limiter, in memory per serverless instance. It caps bursts and runaway
// clients rather than enforcing a global quota.
import { HttpError } from './http.js';

const windows = new Map();

export function takeToken(key, { limit, windowMs, message = 'Too many requests' }) {
  const now = Date.now();
  let w = windows.get(key);
  if (!w || now >= w.reset) {
    w = { count: 0, reset: now + windowMs };
    windows.set(key, w);
  }
  if (w.count >= limit) {
    const seconds = Math.ceil((w.reset - now) / 1000);
    throw new HttpError(429, `${message}. Try again in ${seconds < 120 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`}`);
  }
  w.count += 1;
  if (windows.size > 5000) for (const [k, v] of windows) if (now >= v.reset) windows.delete(k);
}
