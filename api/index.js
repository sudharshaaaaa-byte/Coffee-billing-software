// Single Vercel serverless entry point. vercel.json rewrites every /api/* request here,
// and the shared router dispatches on the original URL.
import { handleRequest } from '../server/app.js';

export default function handler(req, res) {
  return handleRequest(req, res);
}
