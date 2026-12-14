import { createRouter } from './lib/router.js';
import { HttpError, fail } from './lib/http.js';
import { registerHealthRoutes } from './routes/health.js';

const router = createRouter();
registerHealthRoutes(router);

export async function handleRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname.replace(/^\/api/, '') || '/';
  const { handlers, params, methodNotAllowed } = router.match(req.method, pathname);

  if (!handlers) {
    return methodNotAllowed ? fail(res, 405, 'Method not allowed') : fail(res, 404, 'Endpoint not found');
  }

  req.params = params;
  req.query = Object.fromEntries(url.searchParams);

  try {
    for (const handler of handlers) {
      // A handler that has sent a response ends the chain (e.g. auth middleware rejecting).
      await handler(req, res);
      if (res.writableEnded) return;
    }
  } catch (err) {
    if (err instanceof HttpError) return fail(res, err.status, err.message, err.details);
    if (err?.name === 'ValidationError') return fail(res, 400, 'Validation failed', Object.values(err.errors).map((e) => e.message));
    if (err?.name === 'CastError') return fail(res, 400, 'Invalid identifier');
    console.error('[api] unhandled error:', err);
    return fail(res, 500, 'Internal server error');
  }
}
