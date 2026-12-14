// Small input validators. Each returns a clean value or throws a 400 HttpError.
import mongoose from 'mongoose';
import { HttpError } from './http.js';

const bad = (message) => new HttpError(400, message);

export function requireObject(body, what = 'Request body') {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad(`${what} must be a JSON object`);
  return body;
}

export function str(value, field, { required = false, min = 0, max = 200, pattern, patternMessage } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw bad(`${field} is required`);
    return value === '' ? '' : undefined;
  }
  if (typeof value !== 'string') throw bad(`${field} must be text`);
  const v = value.trim();
  if (required && !v) throw bad(`${field} is required`);
  if (v.length < min) throw bad(`${field} must be at least ${min} characters`);
  if (v.length > max) throw bad(`${field} must be at most ${max} characters`);
  if (pattern && v && !pattern.test(v)) throw bad(patternMessage || `${field} is invalid`);
  return v;
}

export function num(value, field, { required = false, min = -Infinity, max = Infinity, integer = false, decimals } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw bad(`${field} is required`);
    return undefined;
  }
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw bad(`${field} must be a number`);
  if (integer && !Number.isInteger(n)) throw bad(`${field} must be a whole number`);
  if (decimals !== undefined && Math.round(n * 10 ** decimals) !== n * 10 ** decimals) throw bad(`${field} can have at most ${decimals} decimals`);
  if (n < min) throw bad(`${field} must be at least ${min}`);
  if (n > max) throw bad(`${field} must be at most ${max}`);
  return n;
}

export function bool(value, field) {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw bad(`${field} must be true or false`);
  return value;
}

export function oneOf(value, field, allowed, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw bad(`${field} is required`);
    return undefined;
  }
  if (!allowed.includes(value)) throw bad(`${field} must be one of: ${allowed.join(', ')}`);
  return value;
}

export function objectId(value, field = 'id') {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value) || !/^[a-f\d]{24}$/i.test(value)) throw bad(`Invalid ${field}`);
  return value;
}

export const httpUrl = (value, field) =>
  str(value, field, { max: 1000, pattern: /^https?:\/\/[^\s]+$/i, patternMessage: `${field} must be a full http(s) URL` });

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const ymd = (value, field) => str(value, field, { pattern: /^\d{4}-\d{2}-\d{2}$/, patternMessage: `${field} must be YYYY-MM-DD` });
