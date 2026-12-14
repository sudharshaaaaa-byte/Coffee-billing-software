import { createRouter } from './lib/router.js';
import { HttpError, fail } from './lib/http.js';
import { connectDB } from './lib/db.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerProductRoutes } from './routes/products.js';
import { registerOrderRoutes } from './routes/orders.js';
import { registerSettingsRoutes } from './routes/settings.js';
import { registerReportRoutes } from './routes/reports.js';
import { registerAiRoutes } from './routes/ai.js';

const router = createRouter();
registerHealthRoutes(router);
registerAuthRoutes(router);
registerProductRoutes(router);
registerOrderRoutes(router);
registerSettingsRoutes(router);
registerReportRoutes(router);
registerAiRoutes(router);

const NO_DB = new Set(['/health']);

export async function handleRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
  const { handlers, params, methodNotAllowed } = router.match(req.method, pathname);

  if (!handlers) {
    return methodNotAllowed ? fail(res, 405, 'Method not allowed') : fail(res, 404, 'Endpoint not found');
  }

  req.params = params;
  req.query = Object.fromEntries(url.searchParams);

  try {
    if (!NO_DB.has(pathname)) await connectDB();
    for (const handler of handlers) {
      await handler(req, res);
      if (res.writableEnded) return;
    }
  } catch (err) {
    if (err instanceof HttpError) return fail(res, err.status, err.message, err.details);
    if (err?.name === 'ValidationError') return fail(res, 400, 'Validation failed', Object.values(err.errors).map((e) => e.message));
    if (err?.name === 'CastError') return fail(res, 400, 'Invalid identifier');
    if (err?.name === 'MongooseServerSelectionError' || err?.name === 'MongoNetworkError') {
      console.error('[api] database unreachable:', err.message);
      return fail(res, 503, 'Database is unreachable. Please try again shortly');
    }
    console.error('[api] unhandled error:', err);
    return fail(res, 500, 'Internal server error');
  }
}
