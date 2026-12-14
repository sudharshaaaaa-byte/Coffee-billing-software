// Gemini client via the official Google Gen AI SDK. The API key is read on the server only
// and never leaves it; the browser talks to /api/ai/chat, never to Google.
import { GoogleGenAI, ApiError } from '@google/genai';
import { HttpError } from '../lib/http.js';

// gemini-2.5-flash is closed to new Google AI Studio users, so default to a current Flash model.
export const DEFAULT_MODEL = 'gemini-3.5-flash';
// A first (cold) request measured ~13 s in live testing; later ones 1-2 s.
const TIMEOUT_MS = 25_000; // whole call, retries included
const ATTEMPT_TIMEOUT_MS = 20_000;

export const isAiConfigured = () => Boolean(process.env.GEMINI_API_KEY);
export const geminiModel = () => (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();

let cached; // reuse the client across warm serverless invocations
function client(baseUrl) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new HttpError(503, 'The AI assistant is not configured. An admin needs to set GEMINI_API_KEY on the server');
  if (baseUrl) return new GoogleGenAI({ apiKey, httpOptions: { baseUrl } }); // tests only
  if (!cached || cached.key !== apiKey) cached = { key: apiKey, ai: new GoogleGenAI({ apiKey }) };
  return cached.ai;
}

// Keep "thinking" small so answers are fast and the output budget goes to the answer.
function thinkingFor(model) {
  if (/gemini-2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  if (/gemini-[3-9]/.test(model)) return { thinkingLevel: 'LOW' };
  return undefined;
}

// messages: [{ role: 'system' | 'user' | 'assistant', content }] as built by prompt.js.
export async function generateReply(messages, { maxTokens = 600, temperature = 0.2, baseUrl, timeoutMs = TIMEOUT_MS } = {}) {
  const ai = client(baseUrl);
  const model = geminiModel();
  const systemInstruction = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));

  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        temperature,
        maxOutputTokens: maxTokens,
        thinkingConfig: thinkingFor(model),
        abortSignal: AbortSignal.timeout(timeoutMs),
        httpOptions: {
          timeout: Math.min(ATTEMPT_TIMEOUT_MS, timeoutMs),
          retryOptions: { attempts: 2, initialDelay: 1, maxDelay: 2, httpStatusCodes: [500, 502, 503, 504] },
        },
      },
    });
  } catch (err) {
    throw mapError(err);
  }

  const blocked = response?.promptFeedback?.blockReason;
  const finish = response?.candidates?.[0]?.finishReason;
  let text;
  try {
    text = response?.text;
  } catch {
    text = undefined;
  }
  if (blocked || finish === 'SAFETY' || finish === 'PROHIBITED_CONTENT' || finish === 'BLOCKLIST') {
    console.warn('[ai] gemini blocked:', blocked || finish);
    throw new HttpError(502, 'The AI could not answer that question. Try rephrasing it');
  }
  if (typeof text !== 'string' || !text.trim()) {
    console.warn('[ai] gemini empty reply, finishReason:', finish);
    throw new HttpError(502, 'The AI service returned an empty answer. Please try again');
  }
  return text.trim();
}

// Maps SDK and network errors to safe messages; details are logged on the server only.
export function mapError(err) {
  if (err instanceof HttpError) return err;
  const name = err?.name;
  if (name === 'TimeoutError' || name === 'AbortError' || /aborted|timed? ?out/i.test(err?.message || '')) {
    return new HttpError(504, 'The AI service took too long to respond. Please try again');
  }
  if (err instanceof ApiError || typeof err?.status === 'number') {
    const status = err.status;
    const msg = String(err.message || '');
    console.error(`[ai] gemini ${status}:`, msg.slice(0, 300));
    if (/api key not valid|api_key_invalid|invalid api key/i.test(msg) || status === 401 || status === 403) {
      return new HttpError(503, 'The AI service rejected the server credentials. An admin needs to check GEMINI_API_KEY');
    }
    if (status === 429) return new HttpError(429, 'The AI service is busy or its quota is used up. Please try again shortly');
    if (status === 404 || (status === 400 && /model/i.test(msg))) {
      return new HttpError(503, 'The configured AI model is unavailable. An admin needs to check GEMINI_MODEL');
    }
    if (status === 400) return new HttpError(502, 'The AI service could not process this question. Try asking it more simply');
    return new HttpError(502, 'The AI service had a problem. Please try again shortly');
  }
  console.error('[ai] gemini network error:', err?.cause?.code || err?.message);
  return new HttpError(502, 'Could not reach the AI service. Please try again shortly');
}
