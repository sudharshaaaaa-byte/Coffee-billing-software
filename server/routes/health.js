import { ok } from '../lib/http.js';

export function registerHealthRoutes(router) {
  router.get('/health', async (req, res) => {
    ok(res, {
      status: 'ok',
      time: new Date().toISOString(),
      config: {
        database: Boolean(process.env.MONGODB_URI),
        ai: Boolean(process.env.GROQ_API_KEY),
        auth: Boolean(process.env.JWT_SECRET),
      },
    });
  });
}
