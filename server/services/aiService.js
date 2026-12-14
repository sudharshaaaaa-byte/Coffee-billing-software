// CoffeeShop AI: guard -> read-only data -> model -> answer check. Never writes to the database.
import { getSettings } from '../models/Settings.js';
import { HttpError } from '../lib/http.js';
import { CATEGORIES } from '../../shared/constants.js';
import { classify, REJECTION, READ_ONLY, CANNED, MAX_QUESTION_LENGTH } from '../ai/guard.js';
import { buildContext, loadProducts } from '../ai/context.js';
import { chatCompletion } from '../ai/groq.js';
import { buildMessages, verifyAnswer, cleanReply, NO_DATA, UNVERIFIED } from '../ai/prompt.js';

const MAX_HISTORY = 10;
const MAX_EARLIER = 3;
const FOLLOW_UP = /^(and|also|what about|how about|same for|what of|then)\b/;

function parseInput(body) {
  const messages = body?.messages;
  if (!Array.isArray(messages) || !messages.length) throw new HttpError(400, 'messages must be a non-empty array');
  const recent = messages.slice(-MAX_HISTORY);
  for (const m of recent) {
    if (!m || typeof m !== 'object' || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string') {
      throw new HttpError(400, 'Each message needs a role (user or assistant) and text content');
    }
  }
  const last = recent.at(-1);
  if (last.role !== 'user') throw new HttpError(400, 'The last message must be the question');
  const question = last.content.trim();
  if (!question) throw new HttpError(400, 'Type a question');
  if (question.length > MAX_QUESTION_LENGTH) throw new HttpError(400, `Keep questions under ${MAX_QUESTION_LENGTH} characters`);
  // Only earlier user questions are reused, and only ones that pass the guard themselves.
  // Assistant turns from the client are never forwarded to the model, so they cannot be forged.
  const earlier = recent.slice(0, -1).filter((m) => m.role === 'user').map((m) => m.content.trim()).filter(Boolean);
  return { question, earlier };
}

export async function answer(body) {
  const { question, earlier } = parseInput(body);
  const [settings, products] = await Promise.all([getSettings(), loadProducts()]);
  const vocab = { productNames: products.map((p) => p.name), categories: CATEGORIES };

  const verdict = classify(question, vocab);
  if (verdict.canned) return { reply: CANNED[verdict.canned], type: 'canned' };
  if (!verdict.allowed) return { reply: verdict.reason === 'write_action' ? READ_ONLY : REJECTION, type: 'rejected' };

  const earlierAllowed = earlier.map((q) => ({ q, v: classify(q, vocab) })).filter((x) => x.v.allowed && !x.v.canned).slice(-MAX_EARLIER);
  // A follow-up ("and yesterday?", "what about lattes?") also gets the data of the question before it.
  const prevIntents = earlierAllowed.at(-1)?.v.intents ?? [];
  const followUp = FOLLOW_UP.test(verdict.text) || verdict.text.split(' ').length <= 3;
  const intents = followUp ? [...new Set([...verdict.intents, ...prevIntents])] : verdict.intents;

  const data = await buildContext({ ...verdict, intents, quote: verdict.intents.includes('billing') }, { settings, products });
  const messages = buildMessages({ question, data, earlierQuestions: earlierAllowed.map((x) => x.q) });

  let reply = cleanReply(await chatCompletion(messages));
  if (reply.includes(REJECTION)) return { reply: REJECTION, type: 'rejected' };
  if (reply.includes(NO_DATA)) return { reply: NO_DATA, type: 'answer' };
  let check = verifyAnswer(reply, data);
  if (!check.ok && check.problem === 'amounts') {
    const retry = [
      ...messages,
      { role: 'assistant', content: reply },
      { role: 'user', content: `Some amounts in your answer (${check.unknownAmounts.join(', ')}) do not appear in SHOP DATA. Answer the original question again using only amounts copied exactly from SHOP DATA. If it cannot be answered from SHOP DATA, reply exactly: "${NO_DATA}"` },
    ];
    reply = cleanReply(await chatCompletion(retry));
    if (reply.includes(REJECTION)) return { reply: REJECTION, type: 'rejected' };
    if (reply.includes(NO_DATA)) return { reply: NO_DATA, type: 'answer' };
    check = verifyAnswer(reply, data);
  }
  if (!check.ok) {
    console.warn('[ai] answer withheld:', check.problem, check.unknownAmounts ?? '');
    return { reply: UNVERIFIED, type: 'unverified' };
  }
  return { reply, type: 'answer' };
}
