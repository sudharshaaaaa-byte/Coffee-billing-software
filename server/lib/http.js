// Minimal HTTP helpers that work on raw Node req/res (Vercel functions and the Vite dev server).

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export const ok = (res, data, status = 200) => sendJson(res, status, { success: true, data });

export function fail(res, status, message, details) {
  const body = { success: false, error: { message } };
  if (details) body.error.details = details;
  sendJson(res, status, body);
}

const MAX_BODY_BYTES = 1_000_000;

// Vercel pre-parses JSON into req.body; the dev server does not, so read the stream when needed.
export async function readJsonBody(req) {
  let pre;
  try {
    pre = req.body; // on Vercel this getter parses lazily and throws on malformed JSON
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
  if (pre !== undefined && pre !== null && typeof pre === 'object' && !Buffer.isBuffer(pre)) return pre;
  if (typeof pre === 'string') return parseJson(pre);
  if (Buffer.isBuffer(pre)) return parseJson(pre.toString('utf8'));
  const chunks = [];
  let size = 0;
  for await (const raw of req) {
    const chunk = typeof raw === 'string' ? Buffer.from(raw) : raw;
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large');
    chunks.push(chunk);
  }
  return parseJson(Buffer.concat(chunks).toString('utf8'));
}

function parseJson(text) {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}
