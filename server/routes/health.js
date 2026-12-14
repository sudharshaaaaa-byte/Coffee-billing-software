import { ok } from '../lib/http.js';

// Public: reports only whether each setting is present, never its value.
export function registerHealthRoutes(router) {
  router.get('/health', async (req, res) => {
    ok(res, {
      status: 'ok',
      time: new Date().toISOString(),
      config: {
        database: Boolean(process.env.MONGODB_URI),
        ai: Boolean(process.env.GEMINI_API_KEY),
        auth: Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32),
      },
    });
  });
}
