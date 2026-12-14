import { ok, readJsonBody } from '../lib/http.js';
import { requireAuth } from '../lib/auth.js';
import { takeToken } from '../lib/rateLimit.js';
import { answer } from '../services/aiService.js';

export function registerAiRoutes(router) {
  router.post('/ai/chat', requireAuth(), async (req, res) => {
    // Per-user limits protect the Gemini quota from runaway or abusive clients.
    takeToken(`ai:min:${req.user.id}`, { limit: 12, windowMs: 60_000, message: 'You are asking questions too quickly' });
    takeToken(`ai:day:${req.user.id}`, { limit: 300, windowMs: 24 * 60 * 60_000, message: 'Daily AI question limit reached' });
    const body = await readJsonBody(req);
    ok(res, await answer(body));
  });
}
