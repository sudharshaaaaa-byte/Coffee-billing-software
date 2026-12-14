// Minimal Groq client (OpenAI-compatible chat completions). The key stays on the server.
import { HttpError } from '../lib/http.js';

const DEFAULT_BASE = 'https://api.groq.com/openai/v1';
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';
const TIMEOUT_MS = 20_000;

export const isAiConfigured = () => Boolean(process.env.GROQ_API_KEY);

export async function chatCompletion(messages, { maxTokens = 450, temperature = 0.2 } = {}) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new HttpError(503, 'The AI assistant is not configured. An admin needs to set GROQ_API_KEY on the server');
  const base = (process.env.GROQ_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '');
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;

  let res;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, stream: false }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') throw new HttpError(504, 'The AI service took too long to respond. Please try again');
    console.error('[ai] network error:', err?.cause?.code || err?.message);
    throw new HttpError(502, 'Could not reach the AI service. Please try again shortly');
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error(`[ai] groq ${res.status}:`, detail.slice(0, 300)); // logged server-side only
    if (res.status === 401 || res.status === 403) throw new HttpError(503, 'The AI service rejected the server credentials. An admin needs to check GROQ_API_KEY');
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after'));
      throw new HttpError(429, `The AI service is busy. Please try again${wait > 0 && wait < 3600 ? ` in ${Math.ceil(wait)} seconds` : ' shortly'}`);
    }
    if (res.status === 404 || (res.status === 400 && /model/i.test(detail))) throw new HttpError(503, 'The configured AI model is unavailable. An admin needs to check GROQ_MODEL');
    if (res.status === 413 || res.status === 400) throw new HttpError(502, 'The AI service could not process this question. Try asking it more simply');
    throw new HttpError(502, 'The AI service had a problem. Please try again shortly');
  }

  const body = await res.json().catch(() => null);
  const text = body?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(502, 'The AI service returned an empty answer. Please try again');
  return text.trim();
}
